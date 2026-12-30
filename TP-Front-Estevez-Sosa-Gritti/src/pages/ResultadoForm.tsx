import React, { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import '../styles/resultado.scss'
import Icono from '../components/Icono'
import { fechaCorta } from '../fechas'
import { lugares } from '../formaciones'
import { POSICIONES } from '../posiciones'

type Jugador = { id: number; nombre: string; apellido: string; numero: string; posicion: string }
type Partido = { rival: string; fecha: string; golesFavor: number | null; golesContra: number | null; duracion: number | null; equipo: { nombre: string } }
type Cargado = {
  jugador: number
  participacion: { titular: boolean; puesto: string; entra: number; sale: number | null; goles: number; asistencias: number; nota: number | null } | null
  tarjeta: { tipo: 'amarilla' | 'roja'; fechas: number } | null
}
// lo que hay escrito en la fila de un jugador
type Fila = {
  jugo: '' | 'titular' | 'suplente'
  puesto: string; entra: string; sale: string; goles: string; asistencias: string; nota: string
  tarjeta: '' | 'amarilla' | 'roja'; fechas: string
}

// de 10 a 1, de a medio punto
const NOTAS = Array.from({ length: 19 }, (_, i) => 10 - i / 2)

const filaVacia = (j: Jugador): Fila => ({
  jugo: '', puesto: POSICIONES.includes(j.posicion) ? j.posicion : '',
  entra: '', sale: '', goles: '0', asistencias: '0', nota: '', tarjeta: '', fechas: '1',
})

function filaCargada(base: Fila, { participacion: p, tarjeta: t }: Cargado): Fila {
  return {
    ...base,
    ...(p && {
      jugo: p.titular ? 'titular' as const : 'suplente' as const, puesto: p.puesto,
      entra: p.titular ? '' : String(p.entra), sale: String(p.sale ?? ''), goles: String(p.goles), asistencias: String(p.asistencias), nota: String(p.nota ?? ''),
    }),
    ...(t && { tarjeta: t.tipo, fechas: String(t.fechas || 1) }),
  }
}

export default function ResultadoForm(){
  const { id } = useParams()
  const [partido, setPartido] = useState<Partido | null>(null)
  const [jugadores, setJugadores] = useState<Jugador[]>([])
  const [filas, setFilas] = useState<Record<number, Fila>>({})
  const [golesFavor, setGolesFavor] = useState('')
  const [golesContra, setGolesContra] = useState('')
  const [duracion, setDuracion] = useState('90')
  const [desdePlantilla, setDesdePlantilla] = useState(false)
  const [msg, setMsg] = useState('')
  const [ok, setOk] = useState('')

  async function pedir(opciones?: RequestInit){
    const res = await fetch('/api/resultados/' + id, opciones)
    const data = await res.json()
    if(!res.ok) throw new Error(data.message || 'Error en el servidor')
    return data
  }

  async function cargar(){
    const { data } = await pedir()
    const plantel: Jugador[] = data.jugadores
    const nuevas = Object.fromEntries(plantel.map(j => [j.id, filaVacia(j)]))
    const sinResultado = data.partido.golesFavor === null
    if(sinResultado && data.plantilla){
      const puestos = lugares(data.plantilla.formacion)
      data.plantilla.puestos.forEach((p: { puesto: number; jugador: number }) => {
        if(nuevas[p.jugador]) nuevas[p.jugador] = { ...nuevas[p.jugador], jugo: 'titular', puesto: puestos[p.puesto].nombre.toUpperCase() }
      })
    }
    data.cargados.forEach((c: Cargado) => { nuevas[c.jugador] = filaCargada(nuevas[c.jugador], c) })

    setPartido(data.partido)
    setGolesFavor(String(data.partido.golesFavor ?? ''))
    setGolesContra(String(data.partido.golesContra ?? ''))
    setDuracion(String(data.partido.duracion ?? 90))
    setDesdePlantilla(sinResultado && data.plantilla !== null)
    setFilas(nuevas)
    // primero los que jugaron, y dentro de cada grupo por posición
    const orden = (j: Jugador) => ['titular', 'suplente', ''].indexOf(nuevas[j.id].jugo) * 10 + POSICIONES.indexOf(nuevas[j.id].puesto)
    setJugadores([...plantel].sort((a, b) => orden(a) - orden(b) || a.apellido.localeCompare(b.apellido)))
  }

  useEffect(()=>{ cargar().catch(err=>setMsg(err.message || String(err))) }, [id])

  function cambiar(jugador: number, cambio: Partial<Fila>){
    setOk('')
    setFilas(f => ({ ...f, [jugador]: { ...f[jugador], ...cambio } }))
  }

  async function onSubmit(e: React.FormEvent){
    e.preventDefault(); setMsg(''); setOk('')
    const cargados = jugadores.map(j => {
      const f = filas[j.id]
      return {
        jugador: j.id,
        participacion: f.jugo === '' ? null : {
          titular: f.jugo === 'titular', puesto: f.puesto,
          entra: f.jugo === 'titular' ? 0 : Number(f.entra), sale: f.sale === '' ? null : Number(f.sale),
          goles: Number(f.goles), asistencias: Number(f.asistencias), nota: f.nota === '' ? null : Number(f.nota),
        },
        tarjeta: f.tarjeta === '' ? null : { tipo: f.tarjeta, ...(f.tarjeta === 'roja' ? { fechas: Number(f.fechas) } : {}) },
      }
    }).filter(c => c.participacion || c.tarjeta)
    try{
      await pedir({
        method: 'PUT', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ golesFavor: Number(golesFavor), golesContra: Number(golesContra), duracion: Number(duracion), jugadores: cargados }),
      })
      await cargar()
      setOk('Resultado guardado. Las estadísticas de la temporada ya están al día.')
    }catch(err:any){ setMsg(err.message || String(err)) }
  }

  async function borrar(){
    if(!confirm('¿Borrar el resultado? También se borran las tarjetas de este partido y se descuenta lo que sumó a las estadísticas.')) return
    setMsg(''); setOk('')
    try{
      await pedir({ method: 'DELETE' })
      await cargar()
      setOk('Resultado borrado.')
    }catch(err:any){ setMsg(err.message || String(err)) }
  }

  const titulares = Object.values(filas).filter(f => f.jugo === 'titular').length
  const jugaron = Object.values(filas).filter(f => f.jugo !== '')
  const puntuados = jugaron.filter(f => f.nota !== '').length
  const golesCargados = Object.values(filas).reduce((total, f) => total + (f.jugo ? Number(f.goles) : 0), 0)

  return (
    <main className="container container--form">
      <Link to="/partidos" className="volver"><Icono nombre="volver" /> Partidos</Link>
      <h1 className="page-title">Resultado del partido</h1>

      {partido && (
        <form onSubmit={onSubmit} className="form">
          <section className="tarjeta">
            <p className="form__hint">{fechaCorta(partido.fecha)}</p>
            <div className="marcador">
              <label>
                <span>{partido.equipo.nombre}</span>
                <input className="input" type="number" min={0} max={99} required value={golesFavor} onChange={e=>{ setGolesFavor(e.target.value); setOk('') }} />
              </label>
              <label>
                <span>{partido.rival || 'Rival'}</span>
                <input className="input" type="number" min={0} max={99} required value={golesContra} onChange={e=>{ setGolesContra(e.target.value); setOk('') }} />
              </label>
            </div>
            <label className="form__label">
              <span className="label__title">Duración</span>
              <select className="input" value={duracion} onChange={e=>{ setDuracion(e.target.value); setOk('') }}>
                <option value="90">90 minutos</option>
                <option value="120">120 minutos (con alargue)</option>
              </select>
            </label>
          </section>

          <section className="tarjeta">
            <h2>Jugadores</h2>
            <p className="form__hint">
              {desdePlantilla ? 'Los titulares vienen de la plantilla: revisá que hayan jugado ellos. ' : ''}
              {titulares} {titulares === 1 ? 'titular' : 'titulares'} · {golesCargados} de {golesFavor || 0} goles asignados · {puntuados} de {jugaron.length} con nota
            </p>
            {jugadores.length === 0 && <p className="vacio">No había jugadores con contrato vigente el día de este partido. Podés guardar solo el resultado.</p>}
            <ul className="actuaciones">
              {jugadores.map(j => {
                const f = filas[j.id]
                const nombre = `${j.nombre} ${j.apellido}`
                const numero = (campo: 'entra' | 'sale' | 'goles' | 'asistencias' | 'fechas', titulo: string, min: number, max: number, opcional = false) => (
                  <label className="actuacion__dato">
                    {titulo}
                    <input
                      className="input" type="number" min={min} max={max} required={!opcional} placeholder={opcional ? 'Final' : undefined}
                      value={f[campo]} onChange={e=>cambiar(j.id, { [campo]: e.target.value })}
                    />
                  </label>
                )
                return (
                  <li key={j.id}>
                    <strong id={`jugador-${j.id}`}>{j.numero} · {nombre}</strong>
                    <div className="actuacion" role="group" aria-labelledby={`jugador-${j.id}`}>
                      <label className="actuacion__dato actuacion__dato--ancho">
                        Jugó
                        <select className="input" value={f.jugo} onChange={e=>cambiar(j.id, { jugo: e.target.value as Fila['jugo'] })}>
                          <option value="">No jugó</option>
                          <option value="titular">Titular</option>
                          <option value="suplente">Entró</option>
                        </select>
                      </label>
                      <label className="actuacion__dato actuacion__dato--ancho">
                        Tarjeta
                        <select className="input" value={f.tarjeta} onChange={e=>cambiar(j.id, { tarjeta: e.target.value as Fila['tarjeta'] })}>
                          <option value="">Sin tarjeta</option>
                          <option value="amarilla">Amarilla</option>
                          <option value="roja">Roja</option>
                        </select>
                      </label>
                      {f.jugo && (
                        <>
                          <label className="actuacion__dato actuacion__dato--puesto">
                            Puesto
                            <select className="input" required value={f.puesto} onChange={e=>cambiar(j.id, { puesto: e.target.value })}>
                              <option value="">Elegir</option>
                              {POSICIONES.map(p => <option key={p} value={p}>{p}</option>)}
                            </select>
                          </label>
                          <label className="actuacion__dato">
                            Nota
                            <select className="input" value={f.nota} onChange={e=>cambiar(j.id, { nota: e.target.value })}>
                              <option value="">Sin nota</option>
                              {NOTAS.map(n => <option key={n} value={n}>{n.toLocaleString('es-AR')}</option>)}
                            </select>
                          </label>
                          {f.jugo === 'suplente' && numero('entra', 'Entró (min)', 1, Number(duracion))}
                          {numero('sale', 'Salió (min)', 1, Number(duracion), true)}
                          {numero('goles', 'Goles', 0, 99)}
                          {numero('asistencias', 'Asist.', 0, 99)}
                        </>
                      )}
                      {f.tarjeta === 'roja' && numero('fechas', 'Suspensión (fechas)', 1, 50)}
                    </div>
                  </li>
                )
              })}
            </ul>
            <p className="form__hint">La doble amarilla se carga como roja. Los goles en contra del rival no se asignan a nadie. La nota es opcional: la podés poner después, y cada jugador ve solo la suya.</p>
          </section>

          {msg && <p className="form__error" role="alert">{msg}</p>}
          {ok && <p className="form__success" role="status"><Icono nombre="ok" /> {ok}</p>}
          <div className="form__actions">
            <button className="btn btn--primary" type="submit">Guardar</button>
            {partido.golesFavor !== null && <button className="btn btn--danger" type="button" onClick={borrar}>Borrar resultado</button>}
          </div>
        </form>
      )}
      {!partido && msg && <p className="form__error" role="alert">{msg}</p>}
    </main>
  )
}
