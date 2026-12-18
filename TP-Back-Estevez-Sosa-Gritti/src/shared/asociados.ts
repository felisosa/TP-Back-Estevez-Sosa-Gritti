// Arma el texto de lo que impide borrar un registro, por ejemplo "2 contratos y 1 lesión".
// Devuelve '' si no hay nada asociado.
export function describirAsociados(items: { cantidad: number; singular: string; plural: string }[]): string {
  const partes = items
    .filter((i) => i.cantidad > 0)
    .map((i) => `${i.cantidad} ${i.cantidad === 1 ? i.singular : i.plural}`)
  if (partes.length < 2) return partes.join('')
  return `${partes.slice(0, -1).join(', ')} y ${partes[partes.length - 1]}`
}
