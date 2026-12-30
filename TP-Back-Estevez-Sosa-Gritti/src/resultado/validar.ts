import { POSICIONES } from '../jugador/posiciones.js'
import { TipoTarjeta } from '../tarjeta/tarjeta.entity.js'

export const DURACIONES = [90, 120]
const TITULARES = 11
const GOLES_MAX = 99
const FECHAS_MAX = 50
const NOTA_MIN = 1
const NOTA_MAX = 10

export type DatosParticipacion = { titular: boolean; puesto: string; entra: number; sale: number | null; goles: number; asistencias: number; nota: number | null }
export type DatosTarjeta = { tipo: TipoTarjeta; fechas: number }
export type DatosJugador = { jugador: number; participacion: DatosParticipacion | null; tarjeta: DatosTarjeta | null }
export type DatosResultado = { golesFavor: number; golesContra: number; duracion: number; jugadores: DatosJugador[] }

// Error por datos mal cargados: el controlador lo responde con un 400
export class DatoInvalido extends Error {}

function entero(valor: unknown, campo: string, min: number, max: number): number {
  if (typeof valor !== 'number' || !Number.isInteger(valor) || valor < min || valor > max) {
    throw new DatoInvalido(`${campo}: tiene que ser un número entero entre ${min} y ${max}`)
  }
  return valor
}

// Revisa el resultado y devuelve solo los campos permitidos.
// 'nombres' tiene a los jugadores que se pueden cargar en este partido.
export function validarResultado(body: any, nombres: Map<number, string>): DatosResultado {
  const golesFavor = entero(body?.golesFavor, 'Goles del equipo', 0, GOLES_MAX)
  const golesContra = entero(body?.golesContra, 'Goles del rival', 0, GOLES_MAX)
  const duracion = body?.duracion
  if (!DURACIONES.includes(duracion)) throw new DatoInvalido(`La duración debe ser de ${DURACIONES.join(' o ')} minutos`)
  if (!Array.isArray(body.jugadores)) throw new DatoInvalido('Falta la lista de jugadores')

  const vistos = new Set<number>()
  const jugadores = body.jugadores.map((j: any): DatosJugador => {
    const nombre = nombres.get(j?.jugador)
    if (!nombre) throw new DatoInvalido('Hay jugadores sin contrato vigente en el equipo el día del partido')
    if (vistos.has(j.jugador)) throw new DatoInvalido(`${nombre} está cargado dos veces`)
    vistos.add(j.jugador)
    return {
      jugador: j.jugador,
      participacion: j.participacion ? validarParticipacion(j.participacion, nombre, duracion) : null,
      tarjeta: j.tarjeta ? validarTarjeta(j.tarjeta, nombre) : null,
    }
  })

  const jugaron: DatosParticipacion[] = jugadores.flatMap((j: DatosJugador) => j.participacion ?? [])
  if (jugaron.filter((p) => p.titular).length > TITULARES) throw new DatoInvalido(`No puede haber más de ${TITULARES} titulares`)
  // cada vez que entra alguien se cuenta cuántos quedan en la cancha
  for (const minuto of new Set(jugaron.map((p) => p.entra))) {
    const enCancha = jugaron.filter((p) => p.entra <= minuto && (p.sale === null || p.sale > minuto)).length
    if (enCancha > TITULARES) throw new DatoInvalido(`En el minuto ${minuto} hay ${enCancha} jugadores en la cancha: falta cargar quién salió`)
  }

  // la suma puede ser menor al resultado, por los goles en contra del rival
  const sumar = (campo: 'goles' | 'asistencias') => jugaron.reduce((total, p) => total + p[campo], 0)
  if (sumar('goles') > golesFavor) throw new DatoInvalido(`Los jugadores suman ${sumar('goles')} goles y el equipo hizo ${golesFavor}`)
  if (sumar('asistencias') > golesFavor) throw new DatoInvalido(`Hay ${sumar('asistencias')} asistencias y el equipo hizo ${golesFavor} goles`)

  return { golesFavor, golesContra, duracion, jugadores }
}

function validarParticipacion(p: any, nombre: string, duracion: number): DatosParticipacion {
  if (typeof p.titular !== 'boolean') throw new DatoInvalido(`${nombre}: falta indicar si fue titular o suplente`)
  if (!POSICIONES.includes(p.puesto)) throw new DatoInvalido(`${nombre}: falta el puesto en el que jugó`)
  const entra = p.titular ? 0 : entero(p.entra, `${nombre}, minuto en que entró`, 1, duracion)
  const sale = p.sale === null || p.sale === undefined ? null : entero(p.sale, `${nombre}, minuto en que salió`, 1, duracion)
  if (sale !== null && sale <= entra) throw new DatoInvalido(`${nombre}: tiene que salir después de entrar`)
  return {
    titular: p.titular,
    puesto: p.puesto,
    entra,
    sale,
    goles: entero(p.goles, `${nombre}, goles`, 0, GOLES_MAX),
    asistencias: entero(p.asistencias, `${nombre}, asistencias`, 0, GOLES_MAX),
    nota: validarNota(p.nota, nombre),
  }
}

// La nota es opcional: el DT puede cargar el resultado y puntuar después
function validarNota(nota: unknown, nombre: string): number | null {
  if (nota === null || nota === undefined) return null
  if (typeof nota !== 'number' || !Number.isInteger(nota * 2) || nota < NOTA_MIN || nota > NOTA_MAX) {
    throw new DatoInvalido(`${nombre}: la nota va de ${NOTA_MIN} a ${NOTA_MAX}, con medios puntos`)
  }
  return nota
}

function validarTarjeta(t: any, nombre: string): DatosTarjeta {
  if (t.tipo === TipoTarjeta.AMARILLA) return { tipo: t.tipo, fechas: 0 }
  if (t.tipo === TipoTarjeta.ROJA) return { tipo: t.tipo, fechas: entero(t.fechas, `${nombre}, fechas de suspensión`, 1, FECHAS_MAX) }
  throw new DatoInvalido(`${nombre}: la tarjeta debe ser amarilla o roja`)
}
