import React from 'react'
import { Link } from 'react-router-dom'
import Icono from './Icono'

type Props = {
  editUrl: string
  onDelete: () => void
  nombre: string
  accion?: { to: string; texto: string } | null
}

export default function RowActions({ editUrl, onDelete, nombre, accion }: Props){
  return (
    <div className="row-actions">
      {accion && <Link to={accion.to} className="btn btn--suave" aria-label={`${accion.texto}: ${nombre}`}>{accion.texto}</Link>}
      <Link to={editUrl} className="btn btn--suave" aria-label={`Editar ${nombre}`}><Icono nombre="editar" /> Editar</Link>
      <button className="btn btn--icono btn--danger" onClick={onDelete} aria-label={`Eliminar ${nombre}`} title="Eliminar"><Icono nombre="borrar" /></button>
    </div>
  )
}
