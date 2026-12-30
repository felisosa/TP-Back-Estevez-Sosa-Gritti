import React, { useState } from 'react'
import { cambiarTema, temaActual, type Tema } from '../tema'
import Icono from './Icono'

export default function BotonTema() {
  const [tema, setTema] = useState<Tema>(temaActual)
  const otro: Tema = tema === 'oscuro' ? 'claro' : 'oscuro'
  const texto = `Cambiar a modo ${otro}`

  function alternar() {
    cambiarTema(otro)
    setTema(otro)
  }

  return (
    <button type="button" className="btn btn--icono btn--suave" onClick={alternar} aria-label={texto} title={texto}>
      <Icono nombre={otro === 'oscuro' ? 'luna' : 'sol'} />
    </button>
  )
}
