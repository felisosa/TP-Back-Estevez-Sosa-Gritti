import { orm } from '../shared/db/orm.js'
import { Asistencia, EstadoAsistencia } from './asistencia.entity.js'

// Cuántos entrenamientos hacia atrás se miran, y con cuántas faltas sin justificar se avisa
export const ULTIMOS = 5
export const FALTAS_PARA_AVISO = 2

export type ResumenAsistencia = { total: number; presentes: number; faltas: number; justificadas: number; aviso: boolean }

// Resume los últimos entrenamientos de un jugador. Recibe los estados ordenados del más nuevo al más viejo.
export function resumirAsistencia(estados: EstadoAsistencia[]): ResumenAsistencia {
  const ultimos = estados.slice(0, ULTIMOS)
  const contar = (estado: EstadoAsistencia) => ultimos.filter((e) => e === estado).length
  const faltas = contar(EstadoAsistencia.AUSENTE)
  return {
    total: ultimos.length,
    presentes: contar(EstadoAsistencia.PRESENTE),
    faltas,
    justificadas: contar(EstadoAsistencia.JUSTIFICADO),
    aviso: faltas >= FALTAS_PARA_AVISO,
  }
}

// Cómo viene cada jugador en los entrenamientos del equipo hasta una fecha.
// Si no está en el resultado, es que todavía no se le tomó asistencia.
export async function asistenciaPorJugador(equipoId: number, fecha: string, jugadorIds: number[]): Promise<Map<number, ResumenAsistencia>> {
  const asistencias = await orm.em.find(
    Asistencia,
    { jugador: { $in: jugadorIds }, entrenamiento: { equipo: equipoId, fecha: { $lte: fecha } } },
    { orderBy: { entrenamiento: { fecha: 'desc', horario: 'desc' } } },
  )
  const estados = new Map<number, EstadoAsistencia[]>()
  asistencias.forEach((a) => estados.set(a.jugador.id!, [...(estados.get(a.jugador.id!) ?? []), a.estado]))
  return new Map([...estados].map(([id, lista]) => [id, resumirAsistencia(lista)]))
}
