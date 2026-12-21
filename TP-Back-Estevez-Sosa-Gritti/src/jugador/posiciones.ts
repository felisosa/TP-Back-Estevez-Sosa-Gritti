// Posiciones permitidas. La misma lista está en el front (src/posiciones.ts): si cambia una, cambiar la otra.
export const POSICIONES = ['ARQUERO', 'DEFENSOR', 'MEDIOCAMPISTA', 'DELANTERO']

export const MENSAJE_POSICION = `La posición debe ser una de estas: ${POSICIONES.join(', ')}`

// Devuelve la posición en mayúsculas, o undefined si no está en la lista.
export function normalizarPosicion(valor: unknown): string | undefined {
  const posicion = String(valor ?? '').trim().toUpperCase()
  return POSICIONES.includes(posicion) ? posicion : undefined
}
