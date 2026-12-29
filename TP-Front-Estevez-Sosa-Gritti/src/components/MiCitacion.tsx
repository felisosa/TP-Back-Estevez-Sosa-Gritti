import React, { useState } from 'react'
import '../styles/citacion.scss'
import { guardarEn } from '../api'

export type Citacion = { rol: 'titular' | 'suplente'; respuesta: 'pendiente' | 'confirmado' | 'rechazado' }

type Props = {
  partidoId: number
  citacion: Citacion
  onCambio: (citacion: Citacion) => void
  // para la lista de partidos: solo el rol y los botones
  compacta?: boolean
}

const TEXTOS = {
  pendiente: '¿Vas a ir?',
  confirmado: 'Confirmaste que vas.',
  rechazado: 'Avisaste que no vas.',
}

// Citación del jugador que inició sesión, con los botones para responder
export default function MiCitacion({ partidoId, citacion, onCambio, compacta }: Props){
  const [enviando, setEnviando] = useState(false)
  const [msg, setMsg] = useState('')

  async function responder(respuesta: Citacion['respuesta']){
    setMsg(''); setEnviando(true)
    try{ onCambio(await guardarEn(`/api/plantillas/${partidoId}/respuesta`, { respuesta })) }
    catch(err:any){ setMsg(err.message || String(err)) }
    setEnviando(false)
  }

  const boton = (respuesta: Citacion['respuesta'], texto: string) => (
    <button type="button" className={`opcion ${respuesta === 'rechazado' ? 'opcion--no' : ''}`} aria-pressed={citacion.respuesta === respuesta} disabled={enviando} onClick={()=>responder(respuesta)}>{texto}</button>
  )

  return (
    <div className={`mi-citacion ${compacta ? 'mi-citacion--compacta' : ''}`}>
      {compacta
        ? <span className="chip">{citacion.rol === 'titular' ? 'Titular' : 'Suplente'}</span>
        : <p role="status">Estás citado como <strong>{citacion.rol}</strong>. {TEXTOS[citacion.respuesta]}</p>}
      <div className="opciones" role="group" aria-label="Tu respuesta">
        {boton('confirmado', 'Voy')}
        {boton('rechazado', 'No voy')}
      </div>
      {msg && <p className="form__error" role="alert">{msg}</p>}
    </div>
  )
}
