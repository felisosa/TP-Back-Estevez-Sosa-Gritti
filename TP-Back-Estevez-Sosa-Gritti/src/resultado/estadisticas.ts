import type { EntityManager } from '@mikro-orm/core'
import { EstadisticaJugador } from '../jugador/estadisticaJugador.entity.js'
import { Jugador } from '../jugador/jugador.entity.js'
import { TipoTarjeta } from '../tarjeta/tarjeta.entity.js'

const CAMPOS = ['goles', 'asistencias', 'amarillas', 'rojas'] as const
type Totales = Record<(typeof CAMPOS)[number], number>
type Fila = { jugador: number; participacion: { goles: number; asistencias: number } | null; tarjeta: { tipo: TipoTarjeta } | null }

const totalesDe = (fila?: Fila): Totales => ({
  goles: fila?.participacion?.goles ?? 0,
  asistencias: fila?.participacion?.asistencias ?? 0,
  amarillas: fila?.tarjeta?.tipo === TipoTarjeta.AMARILLA ? 1 : 0,
  rojas: fila?.tarjeta?.tipo === TipoTarjeta.ROJA ? 1 : 0,
})

// Lleva a las estadísticas de la temporada la diferencia entre lo que el partido
// aportaba antes y lo que aporta ahora. Así, corregir un partido no suma dos veces.
export async function ajustarEstadisticas(em: EntityManager, temporada: number, antes: Fila[], ahora: Fila[]): Promise<void> {
  for (const jugador of new Set([...antes, ...ahora].map((f) => f.jugador))) {
    const previo = totalesDe(antes.find((f) => f.jugador === jugador))
    const nuevo = totalesDe(ahora.find((f) => f.jugador === jugador))
    if (CAMPOS.every((c) => previo[c] === nuevo[c])) continue

    let estadistica = await em.findOne(EstadisticaJugador, { jugador, temporada }, { orderBy: { id: 'asc' } })
    if (!estadistica) {
      estadistica = em.create(EstadisticaJugador, {
        temporada, goles: 0, asistencias: 0, amarillas: 0, rojas: 0, jugador: em.getReference(Jugador, jugador),
      })
    }
    // el DT también puede editar los totales a mano: nunca se baja de 0
    for (const c of CAMPOS) estadistica[c] = Math.max(0, estadistica[c] + nuevo[c] - previo[c])
  }
}
