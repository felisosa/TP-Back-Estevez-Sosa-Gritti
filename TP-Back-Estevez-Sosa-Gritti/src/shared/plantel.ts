import { orm } from './db/orm.js'
import { Contrato } from '../contrato/contrato.entity.js'
import { Jugador } from '../jugador/jugador.entity.js'

// Condición para buscar los contratos vigentes en una fecha: ya empezaron, no vencieron
// y no se cortaron antes (fechaRealFin).
export function vigenteEn(fecha: string) {
  return {
    fechaIni: { $lte: fecha },
    fechaFin: { $gte: fecha },
    $or: [{ fechaRealFin: null }, { fechaRealFin: '' }, { fechaRealFin: { $gte: fecha } }],
  }
}

// Jugadores con contrato vigente en el equipo en esa fecha.
export async function plantelEn(equipoId: number, fecha: string): Promise<Jugador[]> {
  const contratos = await orm.em.find(Contrato, { equipo: equipoId, ...vigenteEn(fecha) }, { populate: ['jugador'] })
  return [...new Set(contratos.map((c) => c.jugador))]
}
