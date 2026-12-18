import React from 'react'
import { fechaCorta } from '../fechas'
import Listado from '../components/Listado'
import { useSession } from '../session'

export default function ContratoList(){
  const { puedeEditar } = useSession()

  return (
    <Listado
      titulo="Contratos"
      api="/api/contrato"
      columnas={[
        { titulo: 'Jugador', valor: it => it.jugador ? `${it.jugador.nombre} ${it.jugador.apellido}` : '' },
        { titulo: 'Equipo', valor: it => it.equipo?.nombre },
        { titulo: 'DT', valor: it => it.dt ? `${it.dt.nombre} ${it.dt.apellido}` : '' },
        { titulo: 'Código', valor: it => it.cdContrato },
        { titulo: 'Inicio', valor: it => fechaCorta(it.fechaIni) },
        { titulo: 'Fin', valor: it => fechaCorta(it.fechaFin) },
        { titulo: 'Fin real', valor: it => fechaCorta(it.fechaRealFin) },
      ]}
      vacio="Todavía no hay contratos cargados."
      nombrar={it => `el contrato ${it.cdContrato}`}
      puedeEditar={puedeEditar}
      nuevo={{ to: '/contratos/nuevo', texto: 'Nuevo contrato' }}
      editar={it => `/contratos/editar/${it.id}`}
    />
  )
}
