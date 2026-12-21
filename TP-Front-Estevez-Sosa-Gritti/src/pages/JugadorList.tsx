import React from 'react'
import { Link } from 'react-router-dom'
import Listado from '../components/Listado'
import { POSICIONES } from '../posiciones'
import { useSession } from '../session'

export default function JugadorList(){
  const { puedeEditar } = useSession()
  const columnas = [
    { titulo: 'Nombre', valor: (it: any) => <Link to={`/jugadores/ficha/${it.id}`} className="enlace">{it.nombre} {it.apellido}</Link> },
    { titulo: 'Posición', valor: (it: any) => it.posicion },
    { titulo: 'Número', valor: (it: any) => it.numero },
    // el back no les manda el DNI ni la cuenta de otros a los jugadores
    ...(puedeEditar ? [{ titulo: 'DNI', valor: (it: any) => it.dni }, { titulo: 'Cuenta', valor: (it: any) => it.email || 'Sin cuenta' }] : []),
  ]

  return (
    <Listado
      titulo="Jugadores"
      api="/api/jugadores"
      columnas={columnas}
      vacio="Todavía no hay jugadores cargados."
      nombrar={it => `a ${it.nombre} ${it.apellido}`}
      puedeEditar={puedeEditar}
      nuevo={{ to: '/jugadores/nuevo', texto: 'Nuevo jugador' }}
      editar={it => `/jugadores/editar/${it.id}`}
      filtro={{ parametro: 'posicion', placeholder: 'Todas las posiciones', opciones: POSICIONES }}
    />
  )
}
