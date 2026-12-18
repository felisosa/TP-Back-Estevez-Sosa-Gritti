import React from 'react'
import Listado from '../components/Listado'
import { useSession } from '../session'

export default function EstadisticaJugadorList(){
  const { puedeEditar } = useSession()

  return (
    <Listado
      titulo="Estadísticas"
      api="/api/estadisticasJugador"
      columnas={[
        { titulo: 'Jugador', valor: it => it.jugador ? `${it.jugador.nombre} ${it.jugador.apellido}` : '' },
        { titulo: 'Temporada', valor: it => it.temporada },
        { titulo: 'Goles', valor: it => it.goles },
        { titulo: 'Asistencias', valor: it => it.asistencias },
        { titulo: 'Amarillas', valor: it => it.amarillas },
        { titulo: 'Rojas', valor: it => it.rojas },
      ]}
      vacio="Todavía no hay estadísticas cargadas."
      nombrar={it => `la estadística ${it.temporada} de ${it.jugador?.nombre} ${it.jugador?.apellido}`}
      puedeEditar={puedeEditar}
      nuevo={{ to: '/estadisticas-jugador/nuevo', texto: 'Nueva estadística' }}
      editar={it => `/estadisticas-jugador/editar/${it.id}`}
      filtro={{ parametro: 'jugadorNombre', placeholder: 'Buscar por nombre de jugador' }}
    />
  )
}
