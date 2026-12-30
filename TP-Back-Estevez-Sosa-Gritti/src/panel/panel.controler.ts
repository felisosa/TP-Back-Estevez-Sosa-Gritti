import { Request, Response } from 'express'
import { orm } from '../shared/db/orm.js'
import { hoy } from '../shared/fechas.js'
import { plantelEn, vigenteEn } from '../shared/plantel.js'
import { Contrato } from '../contrato/contrato.entity.js'
import { Equipo } from '../equipo/equipo.entity.js'
import { Jugador } from '../jugador/jugador.entity.js'
import { Partido } from '../partido/partido.entity.js'
import { AMARILLAS_PARA_SUSPENSION, estaAUnaAmarilla, partidosEnOrden } from '../plantilla/disponibilidad.js'
import { Participacion } from '../resultado/participacion.entity.js'
import { Tarjeta, TipoTarjeta } from '../tarjeta/tarjeta.entity.js'
import { calcularCampania, calcularRacha, resultadoDe } from './resumen.js'

const em = orm.em
const ULTIMOS_PARTIDOS = 5
const MAX_GOLEADORES = 10

type PartidoJugado = Partido & { golesFavor: number; golesContra: number }
const seJugo = (p: Partido): p is PartidoJugado => typeof p.golesFavor === 'number' && typeof p.golesContra === 'number'
const anioDe = (fecha: string) => Number(fecha.slice(0, 4))

function resumir({ id, nombre, apellido, numero }: Jugador) {
  return { id, nombre, apellido, numero }
}

function errorInterno(res: Response, error: any): void {
  res.status(500).json({ message: 'Error interno del servidor', error: error.message })
}

// Equipos con panel para el que lo pide: el DT y el admin ven todos; un jugador, los de sus contratos activos.
async function equiposVisibles(req: Request): Promise<Equipo[]> {
  const where: any = {}
  if (req.user?.rol === 'jugador') {
    const contratos = await em.find(Contrato, { jugador: req.user.jugadorId ?? 0, ...vigenteEn(hoy()) })
    where.id = { $in: contratos.map((c) => c.equipo.id) }
  }
  return em.find(Equipo, where, { orderBy: { nombre: 'asc' } })
}

// Los que más goles hicieron con este equipo en esos partidos. A igual cantidad, primero el que jugó menos.
async function goleadoresDe(partidos: Partido[]) {
  const participaciones = await em.find(Participacion, { partido: { $in: partidos.map((p) => p.id!) } }, { populate: ['jugador'] })
  const totales = new Map<number, ReturnType<typeof resumir> & { goles: number; partidos: number }>()
  for (const p of participaciones) {
    const total = totales.get(p.jugador.id!) ?? { ...resumir(p.jugador), goles: 0, partidos: 0 }
    total.goles += p.goles
    total.partidos += 1
    totales.set(p.jugador.id!, total)
  }
  return [...totales.values()]
    .filter((j) => j.goles > 0)
    .sort((a, b) => b.goles - a.goles || a.partidos - b.partidos || a.apellido.localeCompare(b.apellido))
    .slice(0, MAX_GOLEADORES)
}

// Los del plantel que con una amarilla más se pierden una fecha. Las amarillas se cuentan por año,
// así que vale el año del próximo partido, que es donde pueden recibir la siguiente.
async function enRiesgo(equipoId: number, partidos: Partido[]) {
  const proximo = partidos.find((p) => p.fecha >= hoy() && !seJugo(p))
  const fecha = proximo?.fecha ?? hoy()
  const delAnio = partidos.filter((p) => anioDe(p.fecha) === anioDe(fecha)).map((p) => p.id!)
  const plantel = await plantelEn(equipoId, fecha)
  const amarillas = await em.find(Tarjeta, {
    tipo: TipoTarjeta.AMARILLA, partido: { $in: delAnio }, jugador: { $in: plantel.map((j) => j.id!) },
  })
  const jugadores = plantel
    .map((j) => ({ ...resumir(j), amarillas: amarillas.filter((t) => t.jugador.id === j.id).length }))
    .filter((j) => estaAUnaAmarilla(j.amarillas))
    .sort((a, b) => a.apellido.localeCompare(b.apellido))
  return { anio: anioDe(fecha), limite: AMARILLAS_PARA_SUSPENSION, jugadores }
}

async function findAll(req: Request, res: Response): Promise<void> {
  try {
    const equipos = await equiposVisibles(req)
    res.status(200).json({ message: 'Equipos con panel', data: equipos.map(({ id, nombre, categoria }) => ({ id, nombre, categoria })) })
  } catch (error: any) {
    errorInterno(res, error)
  }
}

// Panel de un equipo en un año (?anio=2026). Sin año, el último con partidos jugados.
async function findOne(req: Request, res: Response): Promise<void> {
  try {
    const { anio: pedido } = req.query
    if (pedido !== undefined && !/^\d{4}$/.test(String(pedido))) {
      res.status(400).json({ message: 'El año debe tener cuatro números' })
      return
    }
    const equipo = await em.findOne(Equipo, { id: Number(req.params.equipoId) || 0 })
    if (!equipo) {
      res.status(404).json({ message: 'Equipo no encontrado' })
      return
    }
    if (!(await equiposVisibles(req)).includes(equipo)) {
      res.status(403).json({ message: 'Solo pueden ver el panel los jugadores con contrato activo en el equipo' })
      return
    }

    const partidos = await partidosEnOrden(equipo.id!)
    const jugados = partidos.filter(seJugo)
    const anios = [...new Set(jugados.map((p) => anioDe(p.fecha)))].sort((a, b) => b - a)
    const anio = pedido === undefined ? anios[0] ?? anioDe(hoy()) : Number(pedido)
    const delAnio = jugados.filter((p) => anioDe(p.fecha) === anio)

    res.status(200).json({
      message: 'Panel del equipo',
      data: {
        equipo: { id: equipo.id, nombre: equipo.nombre, categoria: equipo.categoria, liga: equipo.liga },
        anio,
        anios,
        campania: calcularCampania(delAnio),
        racha: calcularRacha(delAnio),
        ultimos: delAnio.slice(-ULTIMOS_PARTIDOS).map((p) => ({
          id: p.id, rival: p.rival, fecha: p.fecha, golesFavor: p.golesFavor, golesContra: p.golesContra, resultado: resultadoDe(p),
        })),
        // un jugador no ve los goles ni las tarjetas de los demás, igual que en las fichas
        ...(req.user?.rol === 'jugador' ? {} : { goleadores: await goleadoresDe(delAnio), amarillas: await enRiesgo(equipo.id!, partidos) }),
      },
    })
  } catch (error: any) {
    errorInterno(res, error)
  }
}

export { findAll, findOne }
