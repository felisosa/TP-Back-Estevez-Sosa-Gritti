export type Resultado = 'ganado' | 'empatado' | 'perdido'
type Marcador = { golesFavor: number; golesContra: number }

export function resultadoDe({ golesFavor, golesContra }: Marcador): Resultado {
  if (golesFavor === golesContra) return 'empatado'
  return golesFavor > golesContra ? 'ganado' : 'perdido'
}

export function calcularCampania(partidos: Marcador[]) {
  const contar = (resultado: Resultado) => partidos.filter((p) => resultadoDe(p) === resultado).length
  return {
    jugados: partidos.length,
    ganados: contar('ganado'),
    empatados: contar('empatado'),
    perdidos: contar('perdido'),
    golesFavor: partidos.reduce((total, p) => total + p.golesFavor, 0),
    golesContra: partidos.reduce((total, p) => total + p.golesContra, 0),
  }
}

// Cuántos partidos seguidos lleva el equipo con el mismo resultado que el último.
// Recibe los partidos ordenados del más viejo al más nuevo.
export function calcularRacha(partidos: Marcador[]): { resultado: Resultado; cantidad: number } | null {
  if (partidos.length === 0) return null
  const resultados = partidos.map(resultadoDe).reverse()
  const corte = resultados.findIndex((r) => r !== resultados[0])
  return { resultado: resultados[0], cantidad: corte === -1 ? resultados.length : corte }
}
