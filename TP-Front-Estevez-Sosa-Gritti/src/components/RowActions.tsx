import React from 'react'
import { Link } from 'react-router-dom'
import Icono from './Icono'

type Props = {
  editUrl: string
  onDelete: () => void
  nombre: string
}

export default function RowActions({ editUrl, onDelete, nombre }: Props){
  return (
    <div className="row-actions">
      <Link to={editUrl} className="btn btn--suave" aria-label={`Editar ${nombre}`}><Icono nombre="editar" /> Editar</Link>
      <button className="btn btn--icono btn--danger" onClick={onDelete} aria-label={`Eliminar ${nombre}`} title="Eliminar"><Icono nombre="borrar" /></button>
    </div>
  )
}
