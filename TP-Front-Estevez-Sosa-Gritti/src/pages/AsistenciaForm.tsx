import React, { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import '../styles/citacion.scss'
import '../styles/asistencia.scss'
import { guardarEn, pedir } from '../api'
import Icono from '../components/Icono'
import { fechaCorta, hoy } from '../fechas'

type Estado = 'presente' | 'ausente' | 'justificado'
type Jugador = { id: number; nombre: string; apellido: string; numero: string; posicion: string; lesionado: boolean; estado: Estado | null }
type Datos = {
  entrenamiento: { fecha: string; horario: string; lugar: string; equipo: { nombre: string } }
  tomada: boolean
  jugadores: Jugador[]
}

const OPCIONES: { estado: Estado; texto: string; clase: string }[] = [
  { estado: 'presente', texto: 'Presente', clase: '' },
  { estado: 'ausente', texto: 'Faltó', clase: 'opcion--no' },
  { estado: 'justificado', texto: 'Justificó', clase: 'opcion--justificado' },
]

export default function AsistenciaForm(){
  const { id } = useParams()
  const url = `/api/entrenamientos/${id}/asistencia`
  const [datos, setDatos] = useState<Datos | null>(null)
  const [estados, setEstados] = useState<Record<number, Estado>>({})
  const [msg, setMsg] = useState('')
  const [ok, setOk] = useState('')

  async function cargar(){
    const nuevos: Datos = await pedir(url)
    nuevos.jugadores.sort((a, b) => a.apellido.localeCompare(b.apellido) || a.nombre.localeCompare(b.nombre))
    setDatos(nuevos)
    // arrancan todos presentes y los lesionados justificados: el DT marca solo las excepciones
    setEstados(Object.fromEntries(nuevos.jugadores.map(j => [j.id, j.estado ?? (j.lesionado ? 'justificado' : 'presente')])))
  }

  useEffect(()=>{ cargar().catch(err=>setMsg(err.message || String(err))) }, [id])

  async function guardar(){
    setMsg(''); setOk('')
    try{
      await guardarEn(url, { asistencias: Object.entries(estados).map(([jugador, estado]) => ({ jugador: Number(jugador), estado })) })
      await cargar()
      setOk('Asistencia guardada.')
    }catch(err:any){ setMsg(err.message || String(err)) }
  }

  async function borrar(){
    if(!confirm('¿Borrar la asistencia de este entrenamiento?')) return
    setMsg(''); setOk('')
    try{
      await pedir(url, { method: 'DELETE' })
      await cargar()
      setOk('Asistencia borrada.')
    }catch(err:any){ setMsg(err.message || String(err)) }
  }

  const contar = (estado: Estado) => Object.values(estados).filter(e => e === estado).length
  const futuro = datos !== null && datos.entrenamiento.fecha > hoy()

  return (
    <main className="container container--form">
      <Link to="/entrenamientos" className="volver"><Icono nombre="volver" /> Entrenamientos</Link>
      <h1 className="page-title">Asistencia</h1>

      {datos && (
        <section className="tarjeta">
          <h2>{datos.entrenamiento.equipo.nombre}</h2>
          <p className="form__hint">{fechaCorta(datos.entrenamiento.fecha)} · {datos.entrenamiento.horario} · {datos.entrenamiento.lugar}</p>
          {futuro && <p className="vacio">La asistencia se toma desde el día del entrenamiento.</p>}
          {!futuro && datos.jugadores.length === 0 && (
            <p className="vacio">El equipo no tenía jugadores con contrato vigente ese día. <Link to="/contratos/nuevo" className="enlace">Cargar un contrato</Link></p>
          )}
          {!futuro && datos.jugadores.length > 0 && (
            <>
              <p className="asistencia__resumen" role="status">
                {contar('presente')} {contar('presente') === 1 ? 'presente' : 'presentes'} · {contar('ausente')} {contar('ausente') === 1 ? 'falta' : 'faltas'} · {contar('justificado')} {contar('justificado') === 1 ? 'justificada' : 'justificadas'}
                {!datos.tomada && ' (sin guardar)'}
              </p>
              <ul className="asistencia">
                {datos.jugadores.map(j => (
                  <li key={j.id}>
                    <span id={`jugador-${j.id}`} className="asistencia__jugador">
                      <strong>{j.nombre} {j.apellido}</strong>
                      <span>{j.numero} · {j.posicion}{j.lesionado && ' · Lesionado'}</span>
                    </span>
                    <div className="opciones" role="group" aria-labelledby={`jugador-${j.id}`}>
                      {OPCIONES.map(o => (
                        <button
                          key={o.estado} type="button" className={`opcion ${o.clase}`} aria-pressed={estados[j.id] === o.estado}
                          onClick={()=>{ setOk(''); setEstados(e => ({ ...e, [j.id]: o.estado })) }}
                        >{o.texto}</button>
                      ))}
                    </div>
                  </li>
                ))}
              </ul>
              <div className="form__actions">
                <button className="btn btn--primary" type="button" onClick={guardar}>Guardar</button>
                {datos.tomada && <button className="btn btn--danger" type="button" onClick={borrar}>Borrar asistencia</button>}
              </div>
            </>
          )}
        </section>
      )}
      {msg && <p className="form__error" role="alert">{msg}</p>}
      {ok && <p className="form__success" role="status"><Icono nombre="ok" /> {ok}</p>}
    </main>
  )
}
