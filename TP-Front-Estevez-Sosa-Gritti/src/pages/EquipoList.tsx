import React from 'react'
import Listado from '../components/Listado'
import { useSession } from '../session'

export default function EquipoList(){
  const { puedeEditar } = useSession()

  return (
    <Listado
      titulo="Equipos"
      api="/api/equipos"
      columnas={[
        { titulo: 'Nombre', valor: it => it.nombre },
        { titulo: 'Categoría', valor: it => it.categoria },
        { titulo: 'Liga', valor: it => it.liga },
        { titulo: 'País', valor: it => it.pais },
      ]}
      vacio="Todavía no hay equipos cargados."
      nombrar={it => `el equipo ${it.nombre}`}
      puedeEditar={puedeEditar}
      nuevo={{ to: '/equipos/nuevo', texto: 'Nuevo equipo' }}
      editar={it => `/equipos/editar/${it.id}`}
      accion={it => ({ to: `/panel/${it.id}`, texto: 'Panel' })}
      filtro={{ parametro: 'categoria', placeholder: 'Filtrar por categoría (ej: Primera)' }}
    />
  )
}
