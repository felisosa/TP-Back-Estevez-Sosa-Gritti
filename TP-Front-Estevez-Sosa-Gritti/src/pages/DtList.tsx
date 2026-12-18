import React from 'react'
import Listado from '../components/Listado'
import { useSession } from '../session'

export default function DtList(){
  const { esAdmin, puedeEditar } = useSession()
  const columnas = [
    { titulo: 'Nombre', valor: (it: any) => `${it.nombre} ${it.apellido}` },
    ...(puedeEditar ? [{ titulo: 'DNI', valor: (it: any) => it.dni }] : []),
    { titulo: 'Edad', valor: (it: any) => it.edad },
    ...(esAdmin ? [{ titulo: 'Cuenta', valor: (it: any) => it.email || 'Sin cuenta' }] : []),
  ]

  return (
    <Listado
      titulo="Directores técnicos"
      api="/api/dts"
      columnas={columnas}
      vacio="Todavía no hay directores técnicos cargados."
      nombrar={it => `a ${it.nombre} ${it.apellido}`}
      puedeEditar={esAdmin}
      nuevo={{ to: '/dts/nuevo', texto: 'Nuevo DT' }}
      editar={it => `/dts/editar/${it.id}`}
    />
  )
}
