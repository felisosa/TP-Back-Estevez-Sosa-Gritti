export type Tema = 'claro' | 'oscuro'

// El tema inicial lo pone el script de index.html, antes de que se dibuje la página
export function temaActual(): Tema {
  return document.documentElement.dataset.tema === 'oscuro' ? 'oscuro' : 'claro'
}

// En el celular, la barra del navegador toma el color del cielo de cada tema
export function pintarNavegador(): void {
  const cielo = getComputedStyle(document.documentElement).getPropertyValue('--cielo').trim()
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', cielo)
}

export function cambiarTema(tema: Tema): void {
  document.documentElement.dataset.tema = tema
  pintarNavegador()
  try {
    localStorage.setItem('tema', tema)
  } catch {
    // sin almacenamiento disponible, el tema dura hasta recargar la página
  }
}
