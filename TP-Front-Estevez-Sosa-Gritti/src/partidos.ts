import { aFecha, hoy } from './fechas'

export type Partido = { id: number; rival: string; fecha: string; horario: string; lugar: string; equipo: { nombre: string } }

// todavía no se jugó: es de hoy en adelante y no tiene resultado
export const porJugarse = (p: { fecha: string; golesFavor?: number | null }) => p.fecha >= hoy() && p.golesFavor == null

export const describirPartido = (p: Partido) =>
  `${p.equipo.nombre} vs. ${p.rival || 'a definir'} · ${aFecha(p.fecha).toLocaleDateString('es-AR', { weekday: 'short', day: 'numeric', month: 'short' })}`
