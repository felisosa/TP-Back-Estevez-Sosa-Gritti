import React from 'react'
import Listado from '../components/Listado'
import { useSession } from '../session'

export default function TipoLesionList(){
  const { puedeEditar } = useSession()

  return (
    <Listado
      titulo="Tipos de lesión"
      api="/api/tipoLesiones"
      columnas={[
        { titulo: 'Descripción', valor: it => it.descTipoLesion },
        { titulo: 'Código', valor: it => it.cdTipoLesion },
        { titulo: 'Días de recuperación', valor: it => it.diasRecuperacion },
        { titulo: 'Tratamiento', valor: it => it.tratamiento },
      ]}
      vacio="Todavía no hay tipos de lesión cargados."
      nombrar={it => `el tipo de lesión ${it.descTipoLesion}`}
      puedeEditar={puedeEditar}
      nuevo={{ to: '/tipos-lesion/nuevo', texto: 'Nuevo tipo' }}
      editar={it => `/tipos-lesion/editar/${it.id}`}
    />
  )
}
