import React from 'react'

// Franjas del pasto en perspectiva: se abren desde el arco hacia abajo
const FRANJAS = Array.from({ length: 20 }, (_, i) => {
  const arriba = (i - 10) * 76
  const abajo = arriba * 2.2
  return `M${720 + arriba} 116H${720 + arriba + 38}L${720 + abajo + 84} 220H${720 + abajo}z`
}).join('')

// Estadio del pie de página: tribuna, luces, arco y área. Es decorativo.
export function Paisaje() {
  return (
    <svg className="paisaje" viewBox="0 0 1440 220" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <defs>
        <pattern id="publico" width="28" height="20" patternUnits="userSpaceOnUse">
          <circle cx="5" cy="5" r="2.6" fill="#f6f7ee" /><circle cx="14" cy="5" r="2.6" fill="#a9cfcb" /><circle cx="23" cy="5" r="2.6" fill="#f6f7ee" />
          <circle cx="9" cy="15" r="2.6" fill="#a9cfcb" /><circle cx="18" cy="15" r="2.6" fill="#d9441a" /><circle cx="27" cy="15" r="2.6" fill="#a9cfcb" />
        </pattern>
        <pattern id="red" width="9" height="9" patternUnits="userSpaceOnUse">
          <path d="M0 0H9M0 0V9" stroke="#fff" strokeWidth="1" opacity="0.7" />
        </pattern>
        <linearGradient id="pasto" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#6f9c45" /><stop offset="1" stopColor="#3f7332" />
        </linearGradient>
      </defs>

      {/* torres de luz */}
      {[190, 540, 900, 1250].map(x => (
        <g key={x}>
          <path d={`M${x} 80V22`} stroke="#4c6a66" strokeWidth="4" />
          <rect x={x - 25} y="4" width="50" height="22" rx="4" fill="#4c6a66" />
          {[-16, 0, 16].map(d => <circle key={d} cx={x + d} cy="15" r="5.5" fill="#fffbe0" />)}
        </g>
      ))}

      {/* tribuna y carteles */}
      <path fill="#5f8581" d="M0 44L300 60H1140L1440 44V110H0z" />
      <path fill="url(#publico)" d="M0 50L300 66H1140L1440 50V102H0z" />
      <path fill="#f6f7ee" d="M0 102H1440V117H0z" />

      {/* cancha */}
      <path fill="url(#pasto)" d="M0 116H1440V220H0z" />
      <path fill="#fff" opacity="0.1" d={FRANJAS} />
      <g fill="none" stroke="#f6f7ee" strokeWidth="2.5" strokeLinejoin="round">
        <path d="M0 127H1440M545 127L480 168H960L895 127M620 127L596 142H844L820 127M655 168C670 184 770 184 785 168" />
      </g>

      {/* arco */}
      <path fill="url(#red)" d="M652 72H788V127H652z" />
      <path d="M652 128V72H788V128" fill="none" stroke="#fff" strokeWidth="5" strokeLinejoin="round" />

      {/* pelota en el punto del penal */}
      <ellipse cx="720" cy="159" rx="8" ry="2.5" fill="#24492a" opacity="0.5" />
      <circle cx="720" cy="152" r="7" fill="#fff" stroke="#171c10" strokeWidth="1.2" />
      <path d="M720 148.5l3.4 2.5-1.3 4h-4.2l-1.3-4z" fill="#171c10" />
    </svg>
  )
}

// Cancha vista desde arriba, para la tarjeta del inicio
export function Cancha() {
  return (
    <svg className="cancha" viewBox="0 0 200 290" aria-hidden="true">
      <defs>
        <clipPath id="cancha-borde"><rect width="200" height="290" rx="26" /></clipPath>
      </defs>
      <g clipPath="url(#cancha-borde)">
        <rect width="200" height="290" fill="#6f9440" />
        {[0, 2, 4, 6, 8].map(i => <rect key={i} y={i * 29} width="200" height="29" fill="#7fa34a" />)}
      </g>
      <g fill="none" stroke="#f6f7ee" strokeWidth="2" opacity="0.9">
        <rect x="16" y="16" width="168" height="258" rx="2" />
        <path d="M16 145h168M52 16v42h96V16M78 16v16h44V16M52 274v-42h96v42M78 274v-16h44v16M82 58a20 20 0 0 0 36 0M82 232a20 20 0 0 1 36 0" />
        <circle cx="100" cy="145" r="26" />
      </g>
      <circle cx="100" cy="145" r="5" fill="#d9441a" stroke="#fff" strokeWidth="2" />
    </svg>
  )
}
