import { Request, Response } from 'express'
import { LockMode, type EntityManager } from '@mikro-orm/core'
import { orm } from '../shared/db/orm.js'
import { esFecha, hoy } from '../shared/fechas.js'
import { plantelEn } from '../shared/plantel.js'
import { Jugador } from '../jugador/jugador.entity.js'
import { Partido } from '../partido/partido.entity.js'
import { Plantilla } from '../plantilla/plantilla.entity.js'
import { PlantillaPuesto } from '../plantilla/plantillaPuesto.entity.js'
import { Tarjeta } from '../tarjeta/tarjeta.entity.js'
import { Participacion } from './participacion.entity.js'
import { ajustarEstadisticas } from './estadisticas.js'
import { DatoInvalido, validarResultado, type DatosJugador } from './validar.js'

const em = orm.em

function responderError(res: Response, error: any): void {
  if (error instanceof DatoInvalido) res.status(400).json({ message: error.message })
  else res.status(500).json({ message: 'Error interno del servidor', error: error.message })
}

// Lo que ya está cargado de cada jugador en el partido
async function cargados(tx: EntityManager, partidoId: number): Promise<DatosJugador[]> {
  const participaciones = await tx.find(Participacion, { partido: partidoId })
  const tarjetas = await tx.find(Tarjeta, { partido: partidoId })
  const ids = new Set([...participaciones, ...tarjetas].map((x) => x.jugador.id!))
  return [...ids].map((id) => {
    const p = participaciones.find((x) => x.jugador.id === id)
    const t = tarjetas.find((x) => x.jugador.id === id)
    return {
      jugador: id,
      participacion: p ? { titular: p.titular, puesto: p.puesto, entra: p.entra, sale: p.sale, goles: p.goles, asistencias: p.asistencias, nota: p.nota } : null,
      tarjeta: t ? { tipo: t.tipo, fechas: t.fechas } : null,
    }
  })
}

// Los que tenían contrato el día del partido, más los que ya están cargados en él
async function jugadoresDelPartido(partido: Partido, actuales: DatosJugador[]): Promise<Jugador[]> {
  const plantel = await plantelEn(partido.equipo.id!, partido.fecha)
  const otros = actuales.map((a) => a.jugador).filter((id) => !plantel.some((j) => j.id === id))
  return [...plantel, ...(await em.find(Jugador, { id: { $in: otros } }))]
}

async function findOne(req: Request, res: Response): Promise<void> {
  try {
    const partido = await em.findOne(Partido, { id: Number(req.params.partidoId) || 0 }, { populate: ['equipo'] })
    if (!partido) {
      res.status(404).json({ message: 'Partido no encontrado' })
      return
    }
    const actuales = await cargados(em, partido.id!)
    const jugadores = await jugadoresDelPartido(partido, actuales)

    // si el DT había armado la plantilla, sirve para empezar con los titulares puestos
    const plantilla = await em.findOne(Plantilla, { partido: partido.id })
    const puestos = plantilla ? await em.find(PlantillaPuesto, { plantilla: plantilla.id }) : []

    res.status(200).json({
      message: 'Resultado del partido',
      data: {
        partido,
        jugadores: jugadores.map(({ id, nombre, apellido, numero, posicion }) => ({ id, nombre, apellido, numero, posicion })),
        cargados: actuales,
        plantilla: plantilla && { formacion: plantilla.formacion, puestos: puestos.map((p) => ({ puesto: p.puesto, jugador: p.jugador.id })) },
      },
    })
  } catch (error: any) {
    responderError(res, error)
  }
}

// Reemplaza lo que hay cargado del partido y ajusta las estadísticas de la temporada.
// Con datos en null, borra el resultado.
async function reemplazar(partidoId: number, preparar: (partido: Partido, actuales: DatosJugador[]) => Promise<ReturnType<typeof validarResultado> | null>) {
  // todo o nada, y con el partido bloqueado para que dos guardados a la vez no sumen dos veces
  await em.transactional(async (tx) => {
    const partido = await tx.findOneOrFail(Partido, { id: partidoId }, { lockMode: LockMode.PESSIMISTIC_WRITE })
    const actuales = await cargados(tx, partidoId)
    const datos = await preparar(partido, actuales)

    // sin resultado, las tarjetas que haya todavía no se sumaron a las estadísticas
    const sumados = partido.golesFavor === null || partido.golesFavor === undefined ? [] : actuales
    await ajustarEstadisticas(tx, Number(partido.fecha.slice(0, 4)), sumados, datos?.jugadores ?? [])

    await tx.nativeDelete(Participacion, { partido: partidoId })
    await tx.nativeDelete(Tarjeta, { partido: partidoId })
    partido.golesFavor = datos?.golesFavor ?? null
    partido.golesContra = datos?.golesContra ?? null
    partido.duracion = datos?.duracion ?? null
    for (const j of datos?.jugadores ?? []) {
      const jugador = tx.getReference(Jugador, j.jugador)
      if (j.participacion) tx.create(Participacion, { ...j.participacion, partido, jugador })
      if (j.tarjeta) tx.create(Tarjeta, { ...j.tarjeta, partido, jugador })
    }
  }, { clear: true })
}

async function save(req: Request, res: Response): Promise<void> {
  try {
    const partido = await em.findOne(Partido, { id: Number(req.params.partidoId) || 0 })
    if (!partido) {
      res.status(404).json({ message: 'Partido no encontrado' })
      return
    }
    await reemplazar(partido.id!, async (actual, actuales) => {
      if (!esFecha(actual.fecha)) throw new DatoInvalido('El partido tiene mal cargada la fecha: corregila desde "Editar"')
      if (actual.fecha > hoy()) throw new DatoInvalido('El resultado se carga cuando el partido ya se jugó')
      const jugadores = await jugadoresDelPartido(actual, actuales)
      return validarResultado(req.body, new Map(jugadores.map((j) => [j.id!, `${j.nombre} ${j.apellido}`])))
    })
    res.status(200).json({ message: 'Resultado guardado' })
  } catch (error: any) {
    responderError(res, error)
  }
}

async function remove(req: Request, res: Response): Promise<void> {
  try {
    const partido = await em.findOne(Partido, { id: Number(req.params.partidoId) || 0 })
    if (!partido) {
      res.status(404).json({ message: 'Partido no encontrado' })
      return
    }
    await reemplazar(partido.id!, async () => null)
    res.status(200).json({ message: 'Resultado borrado' })
  } catch (error: any) {
    responderError(res, error)
  }
}

export { findOne, save, remove }
