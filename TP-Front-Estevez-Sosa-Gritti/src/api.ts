// Pedido a la API: devuelve los datos, o falla con el mensaje que manda el back.
export async function pedir(url: string, opciones?: RequestInit) {
  const res = await fetch(url, opciones)
  const data = await res.json()
  if (!res.ok) throw new Error(data.message || 'Error en el servidor')
  return data.data
}

export function guardarEn(url: string, datos: unknown) {
  return pedir(url, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(datos) })
}
