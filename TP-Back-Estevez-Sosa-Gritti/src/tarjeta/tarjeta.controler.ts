import { Request, Response } from 'express'
import { orm } from '../shared/db/orm.js'
import { hoy } from '../shared/fechas.js'
import { plantelEn } from '../shared/plantel.js'
import { Jugador } from '../jugador/jugador.entity.js'
import { Partido } from '../partido/partido.entity.js'
import { Tarjeta, TipoTarjeta } from './tarjeta.entity.js'

const em = orm.em

const FECHAS_MAX = 50

// Los que tenían contrato el día del partido, más los que ya tienen una tarjeta cargada
async function jugadoresDelPartido(partido: Partido, tarjetas: Tarjeta[]): Promise<Jugador[]> {
  const plantel = await plantelEn(partido.equipo.id!, partido.fecha)
  return [...new Set([...plantel, ...tarjetas.map((t) => t.jugador)])]
}

async function findOne(req: Request, res: Response): Promise<void> {
  try {
    const partido = await em.findOne(Partido, { id: Number(req.params.partidoId) || 0 }, { populate: ['equipo'] })
    if (!partido) {
      res.status(404).json({ message: 'Partido no encontrado' })
      return
    }
    const tarjetas = await em.find(Tarjeta, { partido: partido.id }, { populate: ['jugador'] })
    const jugadores = await jugadoresDelPartido(partido, tarjetas)
    res.status(200).json({
      message: 'Tarjetas del partido',
      data: {
        partido,
        jugadores: jugadores.map(({ id, nombre, apellido, numero }) => ({ id, nombre, apellido, numero })),
        tarjetas: tarjetas.map((t) => ({ jugador: t.jugador.id, tipo: t.tipo, fechas: t.fechas })),
      },
    })
  } catch (error: any) {
    res.status(500).json({ message: 'Error interno del servidor', error: error.message })
  }
}

// Reemplaza todas las tarjetas del partido por las que se mandan.
async function save(req: Request, res: Response): Promise<void> {
  try {
    const partido = await em.findOne(Partido, { id: Number(req.params.partidoId) || 0 })
    if (!partido) {
      res.status(404).json({ message: 'Partido no encontrado' })
      return
    }
    if (partido.fecha > hoy()) {
      res.status(400).json({ message: 'Las tarjetas se cargan cuando el partido ya se jugó' })
      return
    }

    const actuales = await em.find(Tarjeta, { partido: partido.id }, { populate: ['jugador'] })
    const permitidos = new Set((await jugadoresDelPartido(partido, actuales)).map((j) => j.id))
    const nuevas: { jugador: number; tipo: TipoTarjeta; fechas: number }[] = []
    if (!Array.isArray(req.body.tarjetas)) {
      res.status(400).json({ message: 'Falta la lista de tarjetas' })
      return
    }
    for (const t of req.body.tarjetas) {
      const fechas = t?.tipo === TipoTarjeta.ROJA ? Number(t.fechas) : 0
      if (!Object.values(TipoTarjeta).includes(t?.tipo)) {
        res.status(400).json({ message: 'La tarjeta debe ser amarilla o roja' })
        return
      }
      if (!permitidos.has(t.jugador) || nuevas.some((n) => n.jugador === t.jugador)) {
        res.status(400).json({ message: 'Cada tarjeta debe ser de un jugador distinto, con contrato vigente el día del partido' })
        return
      }
      if (t.tipo === TipoTarjeta.ROJA && (!Number.isInteger(fechas) || fechas < 1 || fechas > FECHAS_MAX)) {
        res.status(400).json({ message: `Una roja lleva entre 1 y ${FECHAS_MAX} fechas de suspensión` })
        return
      }
      nuevas.push({ jugador: t.jugador, tipo: t.tipo, fechas })
    }

    await em.transactional(async (tx) => {
      await tx.nativeDelete(Tarjeta, { partido: partido.id })
      for (const { jugador, tipo, fechas } of nuevas) {
        tx.create(Tarjeta, { tipo, fechas, partido: tx.getReference(Partido, partido.id!), jugador: tx.getReference(Jugador, jugador) })
      }
    }, { clear: true })
    res.status(200).json({ message: 'Tarjetas guardadas', data: nuevas })
  } catch (error: any) {
    res.status(500).json({ message: 'Error interno del servidor', error: error.message })
  }
}

export { findOne, save }
