import React, { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import '../styles/plantilla.scss'
import Icono from '../components/Icono'
import { fechaCorta } from '../fechas'

type Jugador = { id: number; nombre: string; apellido: string; numero: string }
type Carga = { tipo: '' | 'amarilla' | 'roja'; fechas: string }

const SIN_TARJETA: Carga = { tipo: '', fechas: '1' }

export default function TarjetasForm(){
  const { id } = useParams()
  const [partido, setPartido] = useState<any>(null)
  const [jugadores, setJugadores] = useState<Jugador[]>([])
  const [cargas, setCargas] = useState<Record<number, Carga>>({})
  const [msg, setMsg] = useState('')
  const [ok, setOk] = useState(false)

  useEffect(()=>{
    fetch('/api/tarjetas/' + id).then(async res=>{
      const { data, message } = await res.json()
      if(!res.ok) throw new Error(message || 'Error en el servidor')
      setPartido(data.partido)
      setJugadores(data.jugadores)
      setCargas(Object.fromEntries(data.tarjetas.map((t: any) => [t.jugador, { tipo: t.tipo, fechas: String(t.fechas || 1) }])))
    }).catch(err=>setMsg(err.message || String(err)))
  }, [id])

  function cambiar(jugador: number, cambio: Partial<Carga>){
    setOk(false)
    setCargas(c => ({ ...c, [jugador]: { ...SIN_TARJETA, ...c[jugador], ...cambio } }))
  }

  async function onSubmit(e: React.FormEvent){
    e.preventDefault(); setMsg(''); setOk(false)
    const tarjetas = Object.entries(cargas)
      .filter(([, c]) => c.tipo !== '')
      .map(([jugador, c]) => ({ jugador: Number(jugador), tipo: c.tipo, ...(c.tipo === 'roja' ? { fechas: Number(c.fechas) } : {}) }))
    try{
      const res = await fetch('/api/tarjetas/' + id, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ tarjetas }) })
      const data = await res.json()
      if(!res.ok) throw new Error(data.message || 'Error en el servidor')
      setOk(true)
    }catch(err:any){ setMsg(err.message || String(err)) }
  }

  return (
    <main className="container container--form">
      <Link to="/partidos" className="volver"><Icono nombre="volver" /> Partidos</Link>
      <h1 className="page-title">Tarjetas del partido</h1>

      {partido && (
        <form onSubmit={onSubmit} className="form tarjeta">
          <div>
            <h2>{partido.equipo.nombre} vs. {partido.rival} · {fechaCorta(partido.fecha)}</h2>
            <p className="form__hint">Con esto se calcula quién está suspendido en los próximos partidos. Cada 5 amarillas en el año es una fecha. La doble amarilla se carga como roja.</p>
          </div>
          {jugadores.length === 0 && <p className="vacio">No había jugadores con contrato vigente el día de este partido.</p>}
          <ul className="tarjetas">
            {jugadores.map(j => {
              const carga = cargas[j.id] || SIN_TARJETA
              return (
                <li key={j.id}>
                  <strong>{j.numero} · {j.nombre} {j.apellido}</strong>
                  <select className="input" aria-label={`Tarjeta de ${j.nombre} ${j.apellido}`} value={carga.tipo} onChange={e=>cambiar(j.id, { tipo: e.target.value as Carga['tipo'] })}>
                    <option value="">Sin tarjeta</option>
                    <option value="amarilla">Amarilla</option>
                    <option value="roja">Roja</option>
                  </select>
                  {carga.tipo === 'roja' && (
                    <label className="tarjetas__fechas">
                      Fechas
                      <input className="input" type="number" min={1} max={50} required value={carga.fechas} onChange={e=>cambiar(j.id, { fechas: e.target.value })} />
                    </label>
                  )}
                </li>
              )
            })}
          </ul>
          {jugadores.length > 0 && <div className="form__actions"><button className="btn btn--primary" type="submit">Guardar</button></div>}
        </form>
      )}

      {msg && <p className="form__error" role="alert">{msg}</p>}
      {ok && <p className="form__success" role="status"><Icono nombre="ok" /> Tarjetas guardadas. <Link to="/plantilla" className="enlace">Ir a la plantilla</Link></p>}
    </main>
  )
}
