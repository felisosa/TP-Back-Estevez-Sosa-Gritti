import React from 'react'
import { fechaCorta } from '../fechas'
import Listado from '../components/Listado'
import { useSession } from '../session'

export default function LesionList(){
  const { puedeEditar } = useSession()

  return (
    <Listado
      titulo="Lesiones"
      api="/api/lesiones"
      columnas={[
        { titulo: 'Lesión', valor: it => it.descLesion },
        { titulo: 'Código', valor: it => it.cdLesion },
        { titulo: 'Tipo', valor: it => it.tipoLesion?.descTipoLesion },
        { titulo: 'Inicio', valor: it => fechaCorta(it.fechaInicio) },
        { titulo: 'Fin', valor: it => it.fechaFin ? fechaCorta(it.fechaFin) : <span className="chip chip--acento">En curso</span> },
      ]}
      vacio="No hay lesiones registradas."
      nombrar={it => `la lesión ${it.cdLesion}`}
      puedeEditar={puedeEditar}
      nuevo={{ to: '/lesiones/nueva', texto: 'Nueva lesión' }}
      editar={it => `/lesiones/editar/${it.id}`}
    />
  )
}
