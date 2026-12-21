// Formaciones permitidas. La misma lista está en el back (src/plantilla/formaciones.ts): si cambia una, cambiar la otra.
export const FORMACIONES = ['4-4-2', '4-3-3', '4-2-3-1', '4-3-2-1', '4-1-2-1-2', '4-5-1', '3-5-2', '3-4-3', '5-3-2']

export type Lugar = { x: number; y: number; nombre: string }

// Separación horizontal según cuántos jugadores hay en la línea
const REPARTO: Record<number, number[]> = {
  1: [0.5],
  2: [0.34, 0.66],
  3: [0.2, 0.5, 0.8],
  4: [0.11, 0.37, 0.63, 0.89],
  5: [0.08, 0.29, 0.5, 0.71, 0.92],
}

// Ubicación de los 11 puestos: el 0 es el arquero y el resto va desde la defensa hacia el ataque.
// x e y van de 0 a 1, con y = 0 en el arco rival.
export function lugares(formacion: string): Lugar[] {
  const lineas = formacion.split('-').map(Number)
  const resultado: Lugar[] = [{ x: 0.5, y: 0.93, nombre: 'Arquero' }]
  lineas.forEach((cantidad, i) => {
    const y = 0.71 - (i * 0.6) / (lineas.length - 1)
    const nombre = i === 0 ? 'Defensor' : i === lineas.length - 1 ? 'Delantero' : 'Mediocampista'
    REPARTO[cantidad].forEach(x => {
      // los de los costados van un poco más adelantados
      const adelanto = cantidad >= 4 && Math.abs(x - 0.5) > 0.35 ? 0.04 : 0
      resultado.push({ x, y: y - adelanto, nombre })
    })
  })
  return resultado
}
