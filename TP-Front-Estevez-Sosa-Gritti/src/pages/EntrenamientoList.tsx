import React from 'react'
import { fechaCorta, hoy } from '../fechas'
import Listado from '../components/Listado'
import { useSession } from '../session'

const MI_ASISTENCIA: Record<string, string> = { presente: 'Fuiste', ausente: 'Faltaste', justificado: 'Falta justificada' }

function verAsistencia(it: any){
  if(it.asistencia) return `${it.asistencia.presentes} de ${it.asistencia.total}`
  return it.fecha <= hoy() ? <span className="chip chip--acento">Sin tomar</span> : '—'
}

export default function EntrenamientoList(){
  const { puedeEditar } = useSession()

  return (
    <Listado
      titulo="Entrenamientos"
      api="/api/entrenamientos"
      columnas={[
        { titulo: 'Entrenamiento', valor: it => `${it.equipo?.nombre || ''} · ${fechaCorta(it.fecha)}` },
        { titulo: 'Horario', valor: it => it.horario },
        { titulo: 'Lugar', valor: it => it.lugar },
        { titulo: 'Trabajo', valor: it => it.descripcion || '—' },
        puedeEditar
          ? { titulo: 'Asistencia', valor: verAsistencia }
          : { titulo: 'Tu asistencia', valor: it => MI_ASISTENCIA[it.miAsistencia] ?? '—' },
      ]}
      vacio={puedeEditar ? 'Todavía no hay entrenamientos programados.' : 'No hay entrenamientos de un equipo con el que tengas contrato.'}
      nombrar={it => `el entrenamiento de ${it.equipo?.nombre} del ${fechaCorta(it.fecha)}`}
      puedeEditar={puedeEditar}
      nuevo={{ to: '/entrenamientos/nuevo', texto: 'Nuevo entrenamiento' }}
      editar={it => `/entrenamientos/editar/${it.id}`}
      accion={it => it.fecha <= hoy() ? { to: `/entrenamientos/asistencia/${it.id}`, texto: 'Asistencia' } : null}
      filtro={{ parametro: 'equipo', placeholder: 'Filtrar por equipo' }}
    />
  )
}
