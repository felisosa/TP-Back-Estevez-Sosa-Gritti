// Las fechas viajan como texto 'aaaa-mm-dd'. Se arma la fecha en hora local para que no se corra un día.
export function aFecha(texto: string): Date {
  return new Date(texto + 'T00:00')
}

export function fechaCorta(texto?: string | null): string {
  if (!texto) return '—'
  const fecha = aFecha(texto)
  return isNaN(fecha.getTime()) ? texto : fecha.toLocaleDateString('es-AR')
}

export function hoy(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
