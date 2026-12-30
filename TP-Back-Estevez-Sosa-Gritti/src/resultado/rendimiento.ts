// Cómo viene rindiendo un jugador, según las notas que le puso el DT.
// Son cuentas sin base de datos: reciben los partidos con nota, del más viejo al más nuevo.

// Cuántos partidos se miran para saber cómo viene
export const ULTIMOS = 5
// Con cuántos partidos anteriores a esos ya se puede comparar
const MINIMO_PARA_COMPARAR = 3
// Cuánto tiene que cambiar el promedio para decir que sube o baja
const CAMBIO = 0.5

export type Tendencia = 'sube' | 'baja' | 'parejo'
type Puntuado = { fecha: string; nota: number }

// Con un decimal, que es como se muestra
export function promediar(notas: number[]): number | null {
  if (notas.length === 0) return null
  return Math.round((notas.reduce((total, n) => total + n, 0) / notas.length) * 10) / 10
}

// Compara el promedio de los últimos partidos con el de los que jugó justo antes
export function calcularTendencia(notas: number[]): Tendencia | null {
  const antes = notas.slice(0, -ULTIMOS).slice(-ULTIMOS)
  if (antes.length < MINIMO_PARA_COMPARAR) return null
  // se redondea porque 6.6 - 6.1 da 0.4999…
  const cambio = Math.round((promediar(notas.slice(-ULTIMOS))! - promediar(antes)!) * 10) / 10
  if (cambio >= CAMBIO) return 'sube'
  return cambio <= -CAMBIO ? 'baja' : 'parejo'
}

export function resumirRendimiento(partidos: Puntuado[]) {
  const ultimo = partidos[partidos.length - 1]
  if (!ultimo) return null
  const anio = ultimo.fecha.slice(0, 4)
  const delAnio = partidos.filter((p) => p.fecha.startsWith(anio))
  const notas = partidos.map((p) => p.nota)
  return {
    anio: Number(anio),
    promedioAnio: promediar(delAnio.map((p) => p.nota)),
    partidosAnio: delAnio.length,
    promedioUltimos: promediar(notas.slice(-ULTIMOS)),
    ultimos: Math.min(ULTIMOS, notas.length),
    tendencia: calcularTendencia(notas),
  }
}
