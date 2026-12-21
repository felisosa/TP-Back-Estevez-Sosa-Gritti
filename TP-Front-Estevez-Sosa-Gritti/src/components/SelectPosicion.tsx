import React from 'react'
import { POSICIONES } from '../posiciones'

type Props = {
  value: string
  onChange: (posicion: string) => void
}

export default function SelectPosicion({ value, onChange }: Props){
  return (
    <select className="input" name="posicion" required value={value} onChange={e=>onChange(e.target.value)}>
      <option value="" disabled>Seleccione una posición...</option>
      {POSICIONES.map(p => <option key={p} value={p}>{p}</option>)}
    </select>
  )
}
