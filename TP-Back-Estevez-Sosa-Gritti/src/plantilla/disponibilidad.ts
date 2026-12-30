import { orm } from '../shared/db/orm.js'
import { esFecha } from '../shared/fechas.js'
import { Citacion, Respuesta } from './citacion.entity.js'
import { Lesion } from '../lesion/lesion.entity.js'
import { Partido } from '../partido/partido.entity.js'
import { Tarjeta, TipoTarjeta } from '../tarjeta/tarjeta.entity.js'

// Cada cuántas amarillas en el año corresponde una fecha de suspensión
export const AMARILLAS_PARA_SUSPENSION = 5

// Con una amarilla más, se pierde el partido siguiente
export const estaAUnaAmarilla = (amarillas: number) => (amarillas + 1) % AMARILLAS_PARA_SUSPENSION === 0

export type Motivo = { tipo: 'lesion' | 'suspension' | 'contrato' | 'rechazo'; texto: string }

type TarjetaEnFecha = { tipo: TipoTarjeta; fechas: number; indice: number; anio: string }

// Dice si un jugador está suspendido para un partido.
// Los partidos del equipo se numeran en orden: 'indice' es el del partido que se está armando.
// Una sanción de N fechas recibida en el partido X alcanza a los partidos X+1 hasta X+N.
export function calcularSuspension(tarjetas: TarjetaEnFecha[], indice: number): string | null {
  const anteriores = tarjetas.filter((t) => t.indice < indice).sort((a, b) => a.indice - b.indice)

  for (const roja of anteriores.filter((t) => t.tipo === TipoTarjeta.ROJA)) {
    const restantes = roja.fechas - (indice - roja.indice - 1)
    if (restantes > 0) return `Expulsado: le ${restantes === 1 ? 'queda 1 fecha' : `quedan ${restantes} fechas`} por cumplir`
  }

  const amarillasPorAnio = new Map<string, number>()
  for (const amarilla of anteriores.filter((t) => t.tipo === TipoTarjeta.AMARILLA)) {
    const cantidad = (amarillasPorAnio.get(amarilla.anio) ?? 0) + 1
    amarillasPorAnio.set(amarilla.anio, cantidad)
    if (cantidad % AMARILLAS_PARA_SUSPENSION === 0 && amarilla.indice === indice - 1) {
      return `Suspendido 1 fecha por llegar a ${cantidad} amarillas`
    }
  }
  return null
}

// Lesiones que en esa fecha ya habían empezado y no habían terminado
export function lesionesEn(fecha: string, jugadorIds: number[]): Promise<Lesion[]> {
  return orm.em.find(Lesion, {
    jugador: { $in: jugadorIds },
    fechaInicio: { $lte: fecha },
    $or: [{ fechaFin: null }, { fechaFin: '' }, { fechaFin: { $gt: fecha } }],
  })
}

// Para ordenar partidos del más viejo al más nuevo
export const porFecha = (a: Partido, b: Partido) => (a.fecha + a.horario).localeCompare(b.fecha + b.horario) || a.id! - b.id!

// Partidos de un equipo del más viejo al más nuevo, sin los que tienen mal cargada la fecha
export async function partidosEnOrden(equipoId: number): Promise<Partido[]> {
  return (await orm.em.find(Partido, { equipo: equipoId }))
    .filter((p) => esFecha(p.fecha))
    .sort(porFecha)
}

// Motivos por los que cada jugador no puede jugar el partido. Si no está en el resultado, está disponible.
export async function motivosPorJugador(partido: Partido, jugadorIds: number[]): Promise<Map<number, Motivo[]>> {
  const em = orm.em
  const motivos = new Map<number, Motivo[]>()
  const agregar = (id: number, motivo: Motivo) => motivos.set(id, [...(motivos.get(id) ?? []), motivo])

  const lesiones = await lesionesEn(partido.fecha, jugadorIds)
  lesiones.forEach((l) => agregar(l.jugador.id!, { tipo: 'lesion', texto: `Lesionado: ${l.descLesion}` }))

  // los citados que respondieron que no van
  const rechazos = await em.find(Citacion, { partido: partido.id, jugador: { $in: jugadorIds }, respuesta: Respuesta.RECHAZADO })
  rechazos.forEach((c) => agregar(c.jugador.id!, { tipo: 'rechazo', texto: 'Avisó que no va' }))

  const partidos = await partidosEnOrden(partido.equipo.id!)
  const indicePorPartido = new Map(partidos.map((p, i) => [p.id!, i]))
  const indice = indicePorPartido.get(partido.id!)
  if (indice === undefined) return motivos

  const tarjetas = await em.find(Tarjeta, { jugador: { $in: jugadorIds }, partido: { equipo: partido.equipo.id } })
  for (const id of jugadorIds) {
    const propias = tarjetas
      .filter((t) => t.jugador.id === id && indicePorPartido.has(t.partido.id!))
      .map((t) => {
        const i = indicePorPartido.get(t.partido.id!)!
        return { tipo: t.tipo, fechas: t.fechas, indice: i, anio: partidos[i].fecha.slice(0, 4) }
      })
    const suspension = calcularSuspension(propias, indice)
    if (suspension) agregar(id, { tipo: 'suspension', texto: suspension })
  }
  return motivos
}
