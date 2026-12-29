import { Request, Response } from 'express'
import { LockMode, wrap } from '@mikro-orm/core'
import { orm } from '../shared/db/orm.js'
import { hoy } from '../shared/fechas.js'
import { plantelEn, vigenteEn } from '../shared/plantel.js'
import { Contrato } from '../contrato/contrato.entity.js'
import { Jugador } from '../jugador/jugador.entity.js'
import { Partido } from '../partido/partido.entity.js'
import { Usuario } from '../usuario/usuario.entity.js'
import { Citacion, Respuesta, RolCitacion } from './citacion.entity.js'
import { Plantilla } from './plantilla.entity.js'
import { PlantillaPuesto } from './plantillaPuesto.entity.js'
import { FORMACIONES, PUESTOS } from './formaciones.js'
import { asistenciaPorJugador } from '../entrenamiento/resumen.js'
import { motivosPorJugador, type Motivo } from './disponibilidad.js'

const em = orm.em

// Lo que se muestra de cada jugador: sin DNI ni otros datos personales.
function resumir(jugador: Jugador, motivos: Motivo[] = []) {
  const { id, nombre, apellido, numero, posicion, foto } = jugador
  return { id, nombre, apellido, numero, posicion, foto: foto ?? null, motivos }
}

const yaSeJugo = (partido: Partido) => partido.fecha < hoy() || typeof partido.golesFavor === 'number'

const citacionPropia = (c?: Citacion | null) => (c ? { rol: c.rol, respuesta: c.respuesta } : null)

function errorInterno(res: Response, error: any): void {
  res.status(500).json({ message: 'Error interno del servidor', error: error.message })
}

// Próximos partidos para los que se puede armar o ver la plantilla.
// Un jugador recibe solo los de los equipos con los que tiene contrato activo y los que lo citaron, con su citación.
async function findAll(req: Request, res: Response): Promise<void> {
  try {
    const where: any = { fecha: { $gte: hoy(), $like: '____-__-__' } }
    const esJugador = req.user?.rol === 'jugador'
    let citaciones: Citacion[] = []
    if (esJugador) {
      const jugador = req.user?.jugadorId ?? 0
      const contratos = await em.find(Contrato, { jugador, ...vigenteEn(hoy()) })
      citaciones = await em.find(Citacion, { jugador })
      where.$or = [
        { equipo: { $in: contratos.map((c) => c.equipo.id) } },
        { id: { $in: citaciones.map((c) => c.partido.id) } },
      ]
    }
    const partidos = await em.find(Partido, where, { populate: ['equipo'], orderBy: { fecha: 'asc', horario: 'asc' } })
    const data = esJugador
      ? partidos.map((p) => ({ ...wrap(p).toObject(), miCitacion: citacionPropia(citaciones.find((c) => c.partido.id === p.id)) }))
      : partidos
    res.status(200).json({ message: 'Próximos partidos', data })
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
    const citaciones = await em.find(Citacion, { partido: partido.id }, { populate: ['jugador'] })
    const esJugador = req.user?.rol === 'jugador'
    const propia = citaciones.find((c) => c.jugador.id === req.user?.jugadorId)
    if (esJugador && !propia) {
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
    const banco = citaciones.filter((c) => c.rol === RolCitacion.SUPLENTE).map((c) => c.jugador)
    const elegidos = [...ocupados.map((o) => o.jugador), ...banco]

    // El jugador ve solo a los citados, sin saber quién está lesionado, suspendido o viene faltando a entrenar ni qué respondió cada uno
    let jugadores
    if (esJugador) {
      jugadores = elegidos.map((j) => resumir(j))
    } else {
      const plantel = await plantelEn(partido.equipo.id!, partido.fecha)
      const sinContrato = elegidos.filter((j) => !plantel.includes(j))
      const todos = [...plantel, ...sinContrato]
      const ids = todos.map((j) => j.id!)
      const motivos = await motivosPorJugador(partido, ids)
      const asistencias = await asistenciaPorJugador(partido.equipo.id!, partido.fecha, ids)
      const respuestas = new Map(citaciones.map((c) => [c.jugador.id, c.respuesta]))
      const conCuenta = new Set((await em.find(Usuario, { jugador: { $in: ids } })).map((u) => u.jugador?.id))
      jugadores = todos.map((j) => ({
        ...resumir(j, [
          ...(sinContrato.includes(j) ? [{ tipo: 'contrato' as const, texto: 'Sin contrato vigente en la fecha del partido' }] : []),
          ...(motivos.get(j.id!) ?? []),
        ]),
        respuesta: respuestas.get(j.id) ?? null,
        tieneCuenta: conCuenta.has(j.id),
        // es un aviso para el DT: no impide citarlo
        asistencia: asistencias.get(j.id!) ?? null,
      }))
    }

    res.status(200).json({
      message: 'Plantilla',
      data: {
        partido,
        abierta: !yaSeJugo(partido),
        formacion: plantilla?.formacion ?? FORMACIONES[0],
        puestos,
        suplentes: banco.map((j) => j.id),
        jugadores,
        ...(esJugador ? { miCitacion: citacionPropia(propia) } : {}),
      },
    })
  } catch (error: any) {
    errorInterno(res, error)
  }
}

// Guarda la plantilla completa: formación, los 11 puestos (con null en los que quedan vacíos) y los suplentes.
// Los que quedan en la cancha o en el banco están citados y pueden responder si van.
async function save(req: Request, res: Response): Promise<void> {
  try {
    const partido = await em.findOne(Partido, { id: Number(req.params.partidoId) || 0 })
    if (!partido) {
      res.status(404).json({ message: 'Partido no encontrado' })
      return
    }
    if (yaSeJugo(partido)) {
      res.status(400).json({ message: 'No se puede cambiar la plantilla de un partido que ya se jugó' })
      return
    }

    const { formacion, puestos, suplentes } = req.body
    if (!FORMACIONES.includes(formacion)) {
      res.status(400).json({ message: `La formación debe ser una de estas: ${FORMACIONES.join(', ')}` })
      return
    }
    const puestosValidos = Array.isArray(puestos) && puestos.length === PUESTOS && puestos.every((p) => p === null || Number.isInteger(p))
    if (!puestosValidos) {
      res.status(400).json({ message: `La plantilla debe tener ${PUESTOS} puestos` })
      return
    }
    if (!Array.isArray(suplentes) || !suplentes.every((id) => Number.isInteger(id))) {
      res.status(400).json({ message: 'Falta la lista de suplentes' })
      return
    }
    const titulares: number[] = puestos.filter((p: number | null) => p !== null)
    const ids: number[] = [...titulares, ...suplentes]
    if (new Set(ids).size !== ids.length) {
      res.status(400).json({ message: 'Un jugador no puede estar dos veces en la plantilla' })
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

    // todo o nada: si falla algo, queda la plantilla anterior.
    // El partido queda bloqueado para que dos guardados a la vez no se mezclen.
    await em.transactional(async (tx) => {
      await tx.findOneOrFail(Partido, { id: partido.id }, { lockMode: LockMode.PESSIMISTIC_WRITE })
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

      // de las citaciones se aplica solo la diferencia: los que siguen citados conservan su respuesta
      const anteriores = await tx.find(Citacion, { partido: partido.id })
      anteriores.filter((c) => !ids.includes(c.jugador.id!)).forEach((c) => tx.remove(c))
      for (const id of ids) {
        const rol = titulares.includes(id) ? RolCitacion.TITULAR : RolCitacion.SUPLENTE
        const citacion = anteriores.find((c) => c.jugador.id === id)
        if (citacion) citacion.rol = rol
        else {
          tx.create(Citacion, {
            rol, respuesta: Respuesta.PENDIENTE, partido: tx.getReference(Partido, partido.id!), jugador: tx.getReference(Jugador, id),
          })
        }
      }
    }, { clear: true })
    res.status(200).json({ message: 'Plantilla guardada', data: { formacion, puestos, suplentes } })
  } catch (error: any) {
    errorInterno(res, error)
  }
}

// El jugador confirma si va. Siempre sobre su propia citación: el jugador sale de la sesión, no del pedido.
async function responder(req: Request, res: Response): Promise<void> {
  try {
    const respuesta = req.body?.respuesta
    if (respuesta !== Respuesta.CONFIRMADO && respuesta !== Respuesta.RECHAZADO) {
      res.status(400).json({ message: `La respuesta debe ser "${Respuesta.CONFIRMADO}" o "${Respuesta.RECHAZADO}"` })
      return
    }
    const citacion = await em.findOne(
      Citacion,
      { partido: Number(req.params.partidoId) || 0, jugador: req.user?.jugadorId ?? 0 },
      { populate: ['partido'] },
    )
    if (!citacion) {
      res.status(404).json({ message: 'No estás citado para este partido' })
      return
    }
    if (yaSeJugo(citacion.partido)) {
      res.status(400).json({ message: 'Este partido ya se jugó' })
      return
    }
    citacion.respuesta = respuesta
    await em.flush()
    res.status(200).json({ message: 'Respuesta guardada', data: citacionPropia(citacion) })
  } catch (error: any) {
    errorInterno(res, error)
  }
}

export { findAll, findOne, save, responder }
