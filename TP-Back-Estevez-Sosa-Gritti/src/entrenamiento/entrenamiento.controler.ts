import { Request, Response, NextFunction } from 'express'
import { LockMode, wrap } from '@mikro-orm/core'
import { orm } from '../shared/db/orm.js'
import { esFechaReal, hoy } from '../shared/fechas.js'
import { plantelEn } from '../shared/plantel.js'
import { lesionesEn } from '../plantilla/disponibilidad.js'
import { Contrato } from '../contrato/contrato.entity.js'
import { Equipo } from '../equipo/equipo.entity.js'
import { Jugador } from '../jugador/jugador.entity.js'
import { Asistencia, EstadoAsistencia } from './asistencia.entity.js'
import { Entrenamiento } from './entrenamiento.entity.js'

const em = orm.em
const TEXTO_MAX = 255

// Error que se le muestra al usuario, con el código que corresponde
class ErrorDePedido extends Error {
  constructor(readonly status: number, message: string) { super(message) }
}

function responderError(res: Response, error: any): void {
  if (error instanceof ErrorDePedido) res.status(error.status).json({ message: error.message })
  else if (error?.code === 'ER_DUP_ENTRY') res.status(409).json({ message: 'Ese equipo ya tiene un entrenamiento ese día a esa hora' })
  else res.status(500).json({ message: 'Error interno del servidor', error: error.message })
}

const texto = (valor: unknown) => (typeof valor === 'string' ? valor.trim() : '')

// Al crear son todos obligatorios menos la descripción. Al editar se revisan solo los que vienen.
async function sanitizeEntrenamientoInput(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const body = req.body ?? {}
    const viene = (campo: string) => req.method === 'POST' || body[campo] !== undefined
    const datos: Record<string, unknown> = {}
    if (viene('fecha')) {
      datos.fecha = texto(body.fecha)
      if (!esFechaReal(datos.fecha as string)) throw new ErrorDePedido(400, 'La fecha no es válida')
    }
    if (viene('horario')) {
      datos.horario = texto(body.horario)
      if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(datos.horario as string)) throw new ErrorDePedido(400, 'El horario no es válido')
    }
    if (viene('lugar')) {
      datos.lugar = texto(body.lugar)
      if (!datos.lugar) throw new ErrorDePedido(400, 'Falta el lugar')
    }
    if (viene('descripcion')) datos.descripcion = texto(body.descripcion) || null
    if ([datos.lugar, datos.descripcion].some((t) => typeof t === 'string' && t.length > TEXTO_MAX)) {
      throw new ErrorDePedido(400, `El lugar y la descripción pueden tener hasta ${TEXTO_MAX} caracteres`)
    }
    if (viene('equipo')) {
      if (!Number.isInteger(body.equipo) || !(await em.findOne(Equipo, { id: body.equipo }))) throw new ErrorDePedido(400, 'El equipo no existe')
      datos.equipo = body.equipo
    }
    req.body = { sanitizedInput: datos }
    next()
  } catch (error: any) {
    responderError(res, error)
  }
}

// Entrenamientos que puede ver un jugador: los de cada equipo mientras tuvo contrato con él.
async function visiblesPara(jugador: number) {
  const contratos = await em.find(Contrato, { jugador })
  return contratos.map((c) => ({
    equipo: c.equipo.id,
    fecha: { $gte: c.fechaIni, $lte: c.fechaRealFin && c.fechaRealFin < c.fechaFin ? c.fechaRealFin : c.fechaFin },
  }))
}

// El DT y el admin reciben cuántos fueron; un jugador, solo su propia asistencia.
async function findAll(req: Request, res: Response): Promise<void> {
  try {
    const where: any = {}
    const equipo = texto(req.query.equipo)
    if (equipo) where.equipo = { nombre: { $like: `%${equipo}%` } }
    const esJugador = req.user?.rol === 'jugador'
    const jugador = req.user?.jugadorId ?? 0
    if (esJugador) {
      const visibles = await visiblesPara(jugador)
      if (visibles.length === 0) {
        res.status(200).json({ message: 'Entrenamientos', data: [] })
        return
      }
      where.$or = visibles
    }
    const entrenamientos = await em.find(Entrenamiento, where, { populate: ['equipo'], orderBy: { fecha: 'desc', horario: 'desc' } })
    const asistencias = await em.find(Asistencia, {
      entrenamiento: { $in: entrenamientos.map((e) => e.id!) },
      ...(esJugador ? { jugador } : {}),
    })
    const data = entrenamientos.map((e) => {
      const propias = asistencias.filter((a) => a.entrenamiento.id === e.id)
      const extra = esJugador
        ? { miAsistencia: propias[0]?.estado ?? null }
        : { asistencia: propias.length ? { presentes: propias.filter((a) => a.estado === EstadoAsistencia.PRESENTE).length, total: propias.length } : null }
      return { ...wrap(e).toObject(), ...extra }
    })
    res.status(200).json({ message: 'Entrenamientos', data })
  } catch (error: any) {
    responderError(res, error)
  }
}

async function buscar(req: Request): Promise<Entrenamiento> {
  const entrenamiento = await em.findOne(Entrenamiento, { id: Number(req.params.id) || 0 }, { populate: ['equipo'] })
  if (!entrenamiento) throw new ErrorDePedido(404, 'Entrenamiento no encontrado')
  return entrenamiento
}

// Hace un cambio con el entrenamiento bloqueado, para que dos pedidos a la vez no se mezclen
async function conBloqueo(req: Request, cambiar: (tx: typeof em, entrenamiento: Entrenamiento) => Promise<void>): Promise<void> {
  await em.transactional(async (tx) => {
    const entrenamiento = await tx.findOne(Entrenamiento, { id: Number(req.params.id) || 0 }, { lockMode: LockMode.PESSIMISTIC_WRITE })
    if (!entrenamiento) throw new ErrorDePedido(404, 'Entrenamiento no encontrado')
    await cambiar(tx as typeof em, entrenamiento)
  }, { clear: true })
}

async function findOne(req: Request, res: Response): Promise<void> {
  try {
    res.status(200).json({ message: 'Entrenamiento', data: await buscar(req) })
  } catch (error: any) {
    responderError(res, error)
  }
}

async function add(req: Request, res: Response): Promise<void> {
  try {
    const entrenamiento = em.create(Entrenamiento, req.body.sanitizedInput)
    await em.flush()
    res.status(201).json({ message: 'Entrenamiento creado', data: entrenamiento })
  } catch (error: any) {
    responderError(res, error)
  }
}

async function update(req: Request, res: Response): Promise<void> {
  try {
    const datos = req.body.sanitizedInput
    await conBloqueo(req, async (tx, entrenamiento) => {
      // la asistencia es de los jugadores que tenía ese equipo ese día
      const cambia = (datos.fecha !== undefined && datos.fecha !== entrenamiento.fecha) ||
        (datos.equipo !== undefined && datos.equipo !== entrenamiento.equipo.id)
      if (cambia && await tx.count(Asistencia, { entrenamiento: entrenamiento.id }) > 0) {
        throw new ErrorDePedido(409, 'Este entrenamiento ya tiene la asistencia tomada: para cambiar la fecha o el equipo, primero borrá la asistencia')
      }
      tx.assign(entrenamiento, datos)
    })
    res.status(200).json({ message: 'Entrenamiento actualizado', data: await buscar(req) })
  } catch (error: any) {
    responderError(res, error)
  }
}

async function remove(req: Request, res: Response): Promise<void> {
  try {
    await conBloqueo(req, async (tx, entrenamiento) => {
      if (await tx.count(Asistencia, { entrenamiento: entrenamiento.id }) > 0) {
        throw new ErrorDePedido(409, 'No se puede eliminar este entrenamiento porque tiene la asistencia tomada: primero borrá la asistencia')
      }
      tx.remove(entrenamiento)
    })
    res.status(200).json({ message: 'Entrenamiento eliminado' })
  } catch (error: any) {
    responderError(res, error)
  }
}

// Los que tenían contrato ese día, más los que ya figuran en la asistencia
async function jugadoresDe(entrenamiento: Entrenamiento, cargadas: Asistencia[]): Promise<{ plantel: Jugador[]; todos: Jugador[] }> {
  const plantel = await plantelEn(entrenamiento.equipo.id!, entrenamiento.fecha)
  const otros = cargadas.map((a) => a.jugador.id!).filter((id) => !plantel.some((j) => j.id === id))
  return { plantel, todos: [...plantel, ...(await em.find(Jugador, { id: { $in: otros } }))] }
}

async function findAsistencia(req: Request, res: Response): Promise<void> {
  try {
    const entrenamiento = await buscar(req)
    const cargadas = await em.find(Asistencia, { entrenamiento: entrenamiento.id })
    const { todos } = await jugadoresDe(entrenamiento, cargadas)
    const estados = new Map(cargadas.map((a) => [a.jugador.id, a.estado]))
    const lesionados = new Set((await lesionesEn(entrenamiento.fecha, todos.map((j) => j.id!))).map((l) => l.jugador.id))
    res.status(200).json({
      message: 'Asistencia',
      data: {
        entrenamiento,
        tomada: cargadas.length > 0,
        jugadores: todos.map(({ id, nombre, apellido, numero, posicion }) => ({
          id, nombre, apellido, numero, posicion, lesionado: lesionados.has(id), estado: estados.get(id) ?? null,
        })),
      },
    })
  } catch (error: any) {
    responderError(res, error)
  }
}

// Guarda la asistencia completa: tienen que venir todos los jugadores con contrato ese día.
async function saveAsistencia(req: Request, res: Response): Promise<void> {
  try {
    const lista: unknown = req.body?.asistencias
    if (!Array.isArray(lista)) throw new ErrorDePedido(400, 'Falta la lista de asistencias')
    const estados = new Map<number, EstadoAsistencia>()
    for (const a of lista) {
      if (!Object.values(EstadoAsistencia).includes(a?.estado)) {
        throw new ErrorDePedido(400, `La asistencia debe ser una de estas: ${Object.values(EstadoAsistencia).join(', ')}`)
      }
      if (estados.has(a.jugador)) throw new ErrorDePedido(400, 'Hay un jugador cargado dos veces')
      estados.set(a.jugador, a.estado)
    }

    await conBloqueo(req, async (tx, entrenamiento) => {
      if (entrenamiento.fecha > hoy()) throw new ErrorDePedido(400, 'La asistencia se toma desde el día del entrenamiento')
      const cargadas = await tx.find(Asistencia, { entrenamiento: entrenamiento.id })
      const { plantel, todos } = await jugadoresDe(entrenamiento, cargadas)
      if (todos.length === 0) throw new ErrorDePedido(400, 'El equipo no tenía jugadores con contrato vigente ese día')
      if ([...estados.keys()].some((id) => !todos.some((j) => j.id === id))) {
        throw new ErrorDePedido(400, 'Hay jugadores sin contrato vigente en el equipo el día del entrenamiento')
      }
      const faltan = plantel.filter((j) => !estados.has(j.id!))
      if (faltan.length > 0) throw new ErrorDePedido(400, `Falta marcar a: ${faltan.map((j) => `${j.nombre} ${j.apellido}`).join(', ')}`)

      await tx.nativeDelete(Asistencia, { entrenamiento: entrenamiento.id })
      tx.clear()
      for (const [jugador, estado] of estados) {
        tx.create(Asistencia, { estado, entrenamiento: tx.getReference(Entrenamiento, entrenamiento.id!), jugador: tx.getReference(Jugador, jugador) })
      }
    })
    res.status(200).json({ message: 'Asistencia guardada' })
  } catch (error: any) {
    responderError(res, error)
  }
}

async function removeAsistencia(req: Request, res: Response): Promise<void> {
  try {
    await conBloqueo(req, async (tx, entrenamiento) => {
      await tx.nativeDelete(Asistencia, { entrenamiento: entrenamiento.id })
    })
    res.status(200).json({ message: 'Asistencia borrada' })
  } catch (error: any) {
    responderError(res, error)
  }
}

export { sanitizeEntrenamientoInput, findAll, findOne, add, update, remove, findAsistencia, saveAsistencia, removeAsistencia }
