import React, { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { pedir } from '../api'
import Icono from '../components/Icono'

type Equipo = { id: number; nombre: string; categoria?: string }

const VACIO = { equipo: '', fecha: '', horario: '', lugar: '', descripcion: '' }

export default function EntrenamientoForm(){
  const { id } = useParams()
  const [equipos, setEquipos] = useState<Equipo[]>([])
  const [datos, setDatos] = useState(VACIO)
  const [msg, setMsg] = useState('')
  const [ok, setOk] = useState(false)

  useEffect(()=>{
    pedir('/api/equipos').then(setEquipos).catch(err=>setMsg(err.message))
    if(!id) return
    pedir('/api/entrenamientos/' + id)
      .then(e => setDatos({ equipo: String(e.equipo.id), fecha: e.fecha, horario: e.horario, lugar: e.lugar, descripcion: e.descripcion ?? '' }))
      .catch(err=>setMsg(err.message))
  }, [id])

  const campo = (nombre: keyof typeof VACIO) => ({
    className: 'input', name: nombre, value: datos[nombre],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => { setOk(false); setDatos(d => ({ ...d, [nombre]: e.target.value })) },
  })

  async function onSubmit(e: React.FormEvent){
    e.preventDefault(); setMsg(''); setOk(false)
    try{
      await pedir('/api/entrenamientos' + (id ? '/' + id : ''), {
        method: id ? 'PUT' : 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...datos, equipo: Number(datos.equipo) }),
      })
      setOk(true)
      // quedan el equipo, el horario y el lugar, para cargar varios seguidos cambiando solo el día
      if(!id) setDatos(d => ({ ...d, fecha: '', descripcion: '' }))
    }catch(err:any){ setMsg(err.message || String(err)) }
  }

  return (
    <main className="container container--form">
      <Link to="/entrenamientos" className="volver"><Icono nombre="volver" /> Entrenamientos</Link>
      <h1 className="page-title">{id ? 'Editar entrenamiento' : 'Nuevo entrenamiento'}</h1>
      <form onSubmit={onSubmit} className="form tarjeta">
        <div className="grid grid-2">
          <label className="form__label">
            <span className="label__title">Equipo</span>
            <select {...campo('equipo')} required>
              <option value="" disabled>Seleccione un equipo...</option>
              {equipos.map(eq => <option key={eq.id} value={eq.id}>{eq.nombre}{eq.categoria ? ` (${eq.categoria})` : ''}</option>)}
            </select>
          </label>
          <label className="form__label">
            <span className="label__title">Lugar</span>
            <input {...campo('lugar')} required maxLength={255} />
          </label>
        </div>
        <div className="grid grid-2">
          <label className="form__label">
            <span className="label__title">Fecha</span>
            <input {...campo('fecha')} type="date" required />
          </label>
          <label className="form__label">
            <span className="label__title">Horario</span>
            <input {...campo('horario')} type="time" required />
          </label>
        </div>
        <label className="form__label">
          <span className="label__title">Qué se va a trabajar (opcional)</span>
          <input {...campo('descripcion')} maxLength={255} placeholder="Ej: pelota parada" />
        </label>
        <div className="form__actions">
          <button className="btn btn--primary" type="submit">{id ? 'Guardar' : 'Crear'}</button>
        </div>
      </form>

      {msg && <p className="form__error" role="alert">{msg}</p>}
      {ok && (
        <p className="form__success" role="status">
          <Icono nombre="ok" /> {id ? 'Cambios guardados.' : 'Se creó correctamente.'} <Link to="/entrenamientos" className="enlace">Ver el listado</Link>
        </p>
      )}
    </main>
  )
}
