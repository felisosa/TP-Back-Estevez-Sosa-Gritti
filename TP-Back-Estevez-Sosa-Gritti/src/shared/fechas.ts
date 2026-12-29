// Las fechas se guardan como texto 'aaaa-mm-dd', así que se pueden comparar como texto.
export function hoy(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export function esFecha(texto: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(texto)
}

// Además del formato, revisa que el día exista: 2026-02-30 no es una fecha.
export function esFechaReal(texto: string): boolean {
  const fecha = new Date(texto + 'T00:00:00Z')
  return esFecha(texto) && !isNaN(fecha.getTime()) && fecha.toISOString().startsWith(texto)
}
