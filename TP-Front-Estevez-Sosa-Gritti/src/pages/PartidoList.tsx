import React from 'react'
import { fechaCorta, hoy } from '../fechas'
import Listado from '../components/Listado'
import { useSession } from '../session'

export default function PartidoList(){
  const { puedeEditar } = useSession()

  return (
    <Listado
      titulo="Partidos"
      api="/api/partido"
      columnas={[
        { titulo: 'Partido', valor: it => `${it.equipo?.nombre || ''} vs. ${it.rival || 'a definir'}` },
        { titulo: 'Fecha', valor: it => fechaCorta(it.fecha) },
        { titulo: 'Horario', valor: it => it.horario },
        { titulo: 'Lugar', valor: it => it.lugar },
        { titulo: 'Tipo', valor: it => it.tipo },
        { titulo: 'Nro. de fecha', valor: it => it.nroFecha },
      ]}
      vacio="Todavía no hay partidos cargados."
      nombrar={it => `el partido contra ${it.rival || 'rival a definir'} del ${fechaCorta(it.fecha)}`}
      puedeEditar={puedeEditar}
      nuevo={{ to: '/partidos/nuevo', texto: 'Nuevo partido' }}
      editar={it => `/partidos/editar/${it.id}`}
      accion={it => it.fecha <= hoy() ? { to: `/partidos/tarjetas/${it.id}`, texto: 'Tarjetas' } : null}
      filtro={{ parametro: 'tipo', placeholder: 'Filtrar por tipo (ej: Amistoso)' }}
    />
  )
}
