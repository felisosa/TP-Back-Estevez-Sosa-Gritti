import { Request, Response } from 'express'
import { orm } from '../shared/db/orm.js'
import { hoy } from '../shared/fechas.js'
import { plantelEn, vigenteEn } from '../shared/plantel.js'
import { Contrato } from '../contrato/contrato.entity.js'
import { Jugador } from '../jugador/jugador.entity.js'
import { Partido } from '../partido/partido.entity.js'
import { Plantilla } from './plantilla.entity.js'
import { PlantillaPuesto } from './plantillaPuesto.entity.js'
import { FORMACIONES, PUESTOS } from './formaciones.js'
import { motivosPorJugador, type Motivo } from './disponibilidad.js'

const em = orm.em

// Lo que se muestra de cada jugador: sin DNI ni otros datos personales.
function resumir(jugador: Jugador, motivos: Motivo[] = []) {
  const { id, nombre, apellido, numero, posicion, foto } = jugador
  return { id, nombre, apellido, numero, posicion, foto: foto ?? null, motivos }
}

function errorInterno(res: Response, error: any): void {
  res.status(500).json({ message: 'Error interno del servidor', error: error.message })
}

// Próximos partidos para los que se puede armar o ver la plantilla.
// Un jugador recibe solo los de los equipos con los que tiene contrato activo.
async function findAll(req: Request, res: Response): Promise<void> {
  try {
    const where: any = { fecha: { $gte: hoy(), $like: '____-__-__' } }
    if (req.user?.rol === 'jugador') {
      const contratos = await em.find(Contrato, { jugador: req.user.jugadorId ?? 0, ...vigenteEn(hoy()) })
      where.equipo = { $in: contratos.map((c) => c.equipo.id) }
    }
    const partidos = await em.find(Partido, where, { populate: ['equipo'], orderBy: { fecha: 'asc', horario: 'asc' } })
    res.status(200).json({ message: 'Próximos partidos', data: partidos })
  } catch (error: any) {
    errorInterno(res, error)
  }
}

async function findOne(req: Request, res: Response): Promise<void> {
  try {
    const partido = await em.findOne(Partido, { id: Number(req.params.partidoId) || 0 }, { populate: ['equipo'] })
    if (!partido) {
      res.status(404).json({ message: 'Partido no encontrado' })
      return
    }
    const esJugador = req.user?.rol === 'jugador'
    if (esJugador) {
      const contrato = await em.findOne(Contrato, { jugador: req.user?.jugadorId ?? 0, equipo: partido.equipo.id, ...vigenteEn(hoy()) })
      if (!contrato) {
        res.status(403).json({ message: 'Solo pueden ver la plantilla los jugadores con contrato activo en el equipo' })
        return
      }
    }

    const plantilla = await em.findOne(Plantilla, { partido: partido.id })
    const ocupados = plantilla ? await em.find(PlantillaPuesto, { plantilla: plantilla.id }, { populate: ['jugador'] }) : []
    const puestos: (number | null)[] = Array(PUESTOS).fill(null)
    ocupados.forEach((o) => { puestos[o.puesto] = o.jugador.id! })

    // El jugador ve solo a los titulares, sin saber quién está lesionado o suspendido
    let jugadores
    if (esJugador) {
      jugadores = ocupados.map((o) => resumir(o.jugador))
    } else {
      const plantel = await plantelEn(partido.equipo.id!, partido.fecha)
      const sinContrato = ocupados.map((o) => o.jugador).filter((j) => !plantel.includes(j))
      const todos = [...plantel, ...sinContrato]
      const motivos = await motivosPorJugador(partido, todos.map((j) => j.id!))
      jugadores = todos.map((j) => resumir(j, [
        ...(sinContrato.includes(j) ? [{ tipo: 'contrato' as const, texto: 'Sin contrato vigente en la fecha del partido' }] : []),
        ...(motivos.get(j.id!) ?? []),
      ]))
    }

    res.status(200).json({ message: 'Plantilla', data: { partido, formacion: plantilla?.formacion ?? FORMACIONES[0], puestos, jugadores } })
  } catch (error: any) {
    errorInterno(res, error)
  }
}

// Guarda la plantilla completa: formación y los 11 puestos (con null en los que quedan vacíos).
async function save(req: Request, res: Response): Promise<void> {
  try {
    const partido = await em.findOne(Partido, { id: Number(req.params.partidoId) || 0 })
    if (!partido) {
      res.status(404).json({ message: 'Partido no encontrado' })
      return
    }
    if (partido.fecha < hoy()) {
      res.status(400).json({ message: 'No se puede cambiar la plantilla de un partido que ya se jugó' })
      return
    }

    const { formacion, puestos } = req.body
    if (!FORMACIONES.includes(formacion)) {
      res.status(400).json({ message: `La formación debe ser una de estas: ${FORMACIONES.join(', ')}` })
      return
    }
    const puestosValidos = Array.isArray(puestos) && puestos.length === PUESTOS && puestos.every((p) => p === null || Number.isInteger(p))
    if (!puestosValidos) {
      res.status(400).json({ message: `La plantilla debe tener ${PUESTOS} puestos` })
      return
    }
    const ids: number[] = puestos.filter((p: number | null) => p !== null)
    if (new Set(ids).size !== ids.length) {
      res.status(400).json({ message: 'Un jugador no puede ocupar dos puestos' })
      return
    }

    const plantel = await plantelEn(partido.equipo.id!, partido.fecha)
    if (ids.some((id) => !plantel.some((j) => j.id === id))) {
      res.status(400).json({ message: 'Hay jugadores sin contrato vigente en el equipo para la fecha del partido' })
      return
    }
    const motivos = await motivosPorJugador(partido, ids)
    if (motivos.size > 0) {
      const detalle = plantel
        .filter((j) => motivos.has(j.id!))
        .map((j) => `${j.nombre} ${j.apellido} (${motivos.get(j.id!)!.map((m) => m.texto).join('; ')})`)
      res.status(400).json({ message: `No están disponibles: ${detalle.join(', ')}` })
      return
    }

    // todo o nada: si falla algo, queda la plantilla anterior
    await em.transactional(async (tx) => {
      let plantilla = await tx.findOne(Plantilla, { partido: partido.id })
      if (plantilla) {
        plantilla.formacion = formacion
        await tx.nativeDelete(PlantillaPuesto, { plantilla: plantilla.id })
      } else {
        plantilla = tx.create(Plantilla, { formacion, partido: tx.getReference(Partido, partido.id!) })
      }
      for (const [puesto, id] of (puestos as (number | null)[]).entries()) {
        if (id !== null) tx.create(PlantillaPuesto, { puesto, plantilla, jugador: tx.getReference(Jugador, id) })
      }
    })
    res.status(200).json({ message: 'Plantilla guardada', data: { formacion, puestos } })
  } catch (error: any) {
    errorInterno(res, error)
  }
}

export { findAll, findOne, save }
