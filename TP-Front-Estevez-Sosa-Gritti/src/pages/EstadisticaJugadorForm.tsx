import React, { useEffect, useState } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import Icono from '../components/Icono'

type Jugador = { id: number; nombre: string; apellido: string; dni: string }

export default function EstadisticaJugadorForm(){
  const params = useParams()
  const navigate = useNavigate()
  const editingId = params.id ? Number(params.id) : null

  const [jugadores, setJugadores] = useState<Jugador[]>([])
  const [temporada, setTemporada] = useState('')
  const [goles, setGoles] = useState('')
  const [asistencias, setAsistencias] = useState('')
  const [amarillas, setAmarillas] = useState('')
  const [rojas, setRojas] = useState('')
  const [jugadorId, setJugadorId] = useState<number | ''>('')

  const [msg, setMsg] = useState<string>('')
  const [out, setOut] = useState<any>(null)

  useEffect(() => {
    fetch('/api/jugadores').then(r => r.json()).then(j => setJugadores(j.data || [])).catch(err => setMsg(err.message || String(err)))
    if(editingId){
      fetch('/api/estadisticasJugador/' + editingId).then(r=>r.json()).then(d=>{
        const data = d.data || {}
        setTemporada(String(data.temporada ?? ''))
        setGoles(String(data.goles ?? ''))
        setAsistencias(String(data.asistencias ?? ''))
        setAmarillas(String(data.amarillas ?? ''))
        setRojas(String(data.rojas ?? ''))
        setJugadorId(data.jugador?.id ?? data.jugador ?? '')
      }).catch(e=>setMsg(String(e)))
    }
  }, [editingId])

  async function onSubmit(e: React.FormEvent){
    e.preventDefault(); setMsg(''); setOut(null)
    const payload = { temporada: Number(temporada||0), goles: Number(goles||0), asistencias: Number(asistencias||0), amarillas: Number(amarillas||0), rojas: Number(rojas||0), jugador: Number(jugadorId||0) }
    try{
      const url = editingId ? '/api/estadisticasJugador/' + editingId : '/api/estadisticasJugador'
      const method = editingId ? 'PUT' : 'POST'
      const res = await fetch(url, { method, headers:{'Content-Type':'application/json'}, body: JSON.stringify(payload) })
      const data = await res.json()
      if(!res.ok) throw new Error(data.message || 'Error en el servidor')
      setOut(data)
      if(!editingId){ setTemporada(''); setGoles(''); setAsistencias(''); setAmarillas(''); setRojas(''); setJugadorId('') }
    }catch(err:any){ setMsg(err.message || String(err)) }
  }

  async function doDelete(){ if(!editingId) return; if(!confirm('Eliminar estadística #' + editingId + '?')) return; const res = await fetch('/api/estadisticasJugador/' + editingId, { method: 'DELETE' }); if(!res.ok){ const d = await res.json().catch(()=>({})); setMsg(d.message||'Error'); return } ; navigate('/estadisticas-jugador') }

  return (
    <main className="container container--form">
      <Link to="/estadisticas-jugador" className="volver"><Icono nombre="volver" /> Estadísticas</Link>
      <h1 className="page-title">{editingId ? 'Editar estadística' : 'Nueva estadística'}</h1>
      <form onSubmit={onSubmit} className="form tarjeta">
        <div className="grid grid-2">
          <label className="form__label">
            <span className="label__title">Temporada</span>
            <input className="input" type="number" min={0} name="temporada" required value={temporada} onChange={e=>setTemporada(e.target.value)} />
          </label>
          <label className="form__label">
            <span className="label__title">Goles</span>
            <input className="input" type="number" min={0} name="goles" required value={goles} onChange={e=>setGoles(e.target.value)} />
          </label>
        </div>

        <div className="grid grid-2">
          <label className="form__label">
            <span className="label__title">Asistencias</span>
            <input className="input" type="number" min={0} name="asistencias" required value={asistencias} onChange={e=>setAsistencias(e.target.value)} />
          </label>
          <label className="form__label">
            <span className="label__title">Amarillas</span>
            <input className="input" type="number" min={0} name="amarillas" required value={amarillas} onChange={e=>setAmarillas(e.target.value)} />
          </label>
        </div>

        <div className="grid grid-2">
          <label className="form__label">
            <span className="label__title">Rojas</span>
            <input className="input" type="number" min={0} name="rojas" required value={rojas} onChange={e=>setRojas(e.target.value)} />
          </label>
          <label className="form__label">
            <span className="label__title">Jugador</span>
            <select className="input" name="jugador" required value={String(jugadorId)} onChange={e=>setJugadorId(Number(e.target.value)||'')}>
              <option value="" disabled>Seleccione un jugador…</option>
              {jugadores.map(j => (
                <option key={j.id} value={j.id}>{j.nombre} {j.apellido} ({j.dni})</option>
              ))}
            </select>
          </label>
        </div>

        <div className="form__actions">
          <button className="btn btn--primary" type="submit">{editingId ? 'Guardar' : 'Crear'}</button>
          {editingId && <button type="button" className="btn btn--danger" onClick={doDelete}>Eliminar</button>}
        </div>
      </form>

      {msg && <p className="form__error" role="alert">{msg}</p>}
      {out && (
        <p className="form__success" role="status">
          <Icono nombre="ok" /> {editingId ? 'Cambios guardados.' : 'Se creó correctamente.'} <Link to="/estadisticas-jugador" className="enlace">Ver el listado</Link>
        </p>
      )}
    </main>
  )
}
