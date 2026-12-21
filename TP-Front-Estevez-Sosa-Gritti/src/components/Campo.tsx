import React from 'react'

// Medio ancho de la cancha a cada altura: el fondo se ve más angosto, como en perspectiva.
const medioAncho = (y: number) => 0.36 + 0.14 * y

// Pasa de la cancha (0 a 1) a porcentajes del dibujo. La usan el campo y las fichas de los jugadores.
export function proyectar(x: number, y: number) {
  return { left: (0.5 + (x - 0.5) * 2 * medioAncho(y)) * 100, top: 4 + y * 92 }
}

const punto = (x: number, y: number) => {
  const { left, top } = proyectar(x, y)
  return `${left * 10} ${top * 8}`
}
const linea = (...puntos: [number, number][]) => 'M' + puntos.map(([x, y]) => punto(x, y)).join('L')

const FRANJAS = [0, 2, 4, 6].map(i => linea([0, i / 8], [1, i / 8], [1, (i + 1) / 8], [0, (i + 1) / 8]) + 'z').join('')

// Cancha en perspectiva donde se ubican los jugadores
export default function Campo() {
  return (
    <svg className="campo__dibujo" viewBox="0 0 1000 800" preserveAspectRatio="none" aria-hidden="true">
      <path d="M0 768H1000L992 800H8z" fill="#2f5a2b" />
      <path d={linea([0, 0], [1, 0], [1, 1], [0, 1]) + 'z'} fill="#5f8f3d" />
      <path d={FRANJAS} fill="#6d9d47" />
      <g fill="none" stroke="#f6f7ee" strokeWidth="2" opacity="0.8">
        <path vectorEffect="non-scaling-stroke" d={linea([0.03, 0.02], [0.97, 0.02], [0.97, 0.98], [0.03, 0.98]) + 'z'} />
        <path vectorEffect="non-scaling-stroke" d={linea([0.03, 0.5], [0.97, 0.5])} />
        <path vectorEffect="non-scaling-stroke" d={linea([0.24, 0.02], [0.24, 0.16], [0.76, 0.16], [0.76, 0.02])} />
        <path vectorEffect="non-scaling-stroke" d={linea([0.38, 0.02], [0.38, 0.07], [0.62, 0.07], [0.62, 0.02])} />
        <path vectorEffect="non-scaling-stroke" d={linea([0.24, 0.98], [0.24, 0.82], [0.76, 0.82], [0.76, 0.98])} />
        <path vectorEffect="non-scaling-stroke" d={linea([0.38, 0.98], [0.38, 0.92], [0.62, 0.92], [0.62, 0.98])} />
        <ellipse vectorEffect="non-scaling-stroke" cx="500" cy="400" rx="115" ry="78" />
      </g>
    </svg>
  )
}
