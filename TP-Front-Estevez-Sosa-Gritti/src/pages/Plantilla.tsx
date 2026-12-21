import React, { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import '../styles/plantilla.scss'
import Campo, { proyectar } from '../components/Campo'
import Icono from '../components/Icono'
import { aFecha, hoy } from '../fechas'
import { FORMACIONES, lugares } from '../formaciones'
import { POSICIONES } from '../posiciones'
import { useSession } from '../session'

type Jugador = {
  id: number
  nombre: string
  apellido: string
  numero: string
  posicion: string
  foto: string | null
  motivos: { tipo: string; texto: string }[]
}
type Partido = { id: number; rival: string; fecha: string; horario: string; lugar: string; equipo: { nombre: string } }
type Seleccion = { jugador: number } | { puesto: number } | null

const VACIOS: (number | null)[] = Array(11).fill(null)
const PIXELES_PARA_ARRASTRAR = 6

const describirPartido = (p: Partido) =>
  `${p.equipo.nombre} vs. ${p.rival || 'a definir'} · ${aFecha(p.fecha).toLocaleDateString('es-AR', { weekday: 'short', day: 'numeric', month: 'short' })}`

// Ubica a un jugador en un puesto (o lo saca, si destino es null). Si el puesto estaba ocupado, se intercambian.
function mover(puestos: (number | null)[], jugador: number, destino: number | null): (number | null)[] {
  const nuevos = [...puestos]
  const origen = nuevos.indexOf(jugador)
  const desplazado = destino === null ? null : nuevos[destino]
  if (origen >= 0) nuevos[origen] = desplazado
  if (destino !== null) nuevos[destino] = jugador
  return nuevos
}

export default function Plantilla(){
  const { puedeEditar } = useSession()
  const navigate = useNavigate()
  const { id } = useParams()

  const [partidos, setPartidos] = useState<Partido[] | null>(null)
  const [partido, setPartido] = useState<Partido | null>(null)
  const [jugadores, setJugadores] = useState<Jugador[]>([])
  const [formacion, setFormacion] = useState(FORMACIONES[0])
  const [puestos, setPuestos] = useState(VACIOS)
  const [guardado, setGuardado] = useState('')

  const [seleccion, setSeleccion] = useState<Seleccion>(null)
  const [arrastre, setArrastre] = useState<{ jugador: number; x: number; y: number } | null>(null)
  const huboArrastre = useRef(false)

  const [msg, setMsg] = useState('')
  const [ok, setOk] = useState(false)

  const partidoId = id ? Number(id) : partidos?.[0]?.id
  const actual = JSON.stringify([formacion, puestos])
  const hayCambios = guardado !== '' && guardado !== actual
  const editable = puedeEditar && partido !== null && partido.fecha >= hoy()

  useEffect(()=>{
    pedir('/api/plantillas').then(setPartidos).catch(err=>setMsg(err.message))
  }, [])

  useEffect(()=>{
    if(!partidoId) return
    let vigente = true
    setMsg(''); setOk(false); setSeleccion(null); setPartido(null)
    pedir('/api/plantillas/' + partidoId).then(data=>{
      if(!vigente) return
      setPartido(data.partido)
      setJugadores(data.jugadores)
      setFormacion(data.formacion)
      setPuestos(data.puestos)
      setGuardado(JSON.stringify([data.formacion, data.puestos]))
    }).catch(err=>{ if(vigente) setMsg(err.message) })
    return ()=>{ vigente = false }
  }, [partidoId])

  async function pedir(url: string, opciones?: RequestInit){
    const res = await fetch(url, opciones)
    const data = await res.json()
    if(!res.ok) throw new Error(data.message || 'Error en el servidor')
    return data.data
  }

  async function guardar(){
    setMsg(''); setOk(false)
    try{
      await pedir('/api/plantillas/' + partidoId, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ formacion, puestos }) })
      setGuardado(actual)
      setOk(true)
    }catch(err:any){ setMsg(err.message || String(err)) }
  }

  function cambiarPartido(nuevo: string){
    if(hayCambios && !confirm('Hay cambios sin guardar. ¿Querés cambiar de partido igual?')) return
    navigate('/plantilla/' + nuevo)
  }

  function ubicar(jugador: number, destino: number | null){
    setPuestos(p => mover(p, jugador, destino))
    setSeleccion(null)
    setOk(false)
  }

  // ---- tocar: primero el jugador y después el puesto, o al revés
  function tocarPuesto(puesto: number){
    if(huboArrastre.current) return
    const ocupante = puestos[puesto]
    if(seleccion && 'jugador' in seleccion && seleccion.jugador !== ocupante) ubicar(seleccion.jugador, puesto)
    else if(seleccion) setSeleccion(null)
    else setSeleccion(ocupante !== null ? { jugador: ocupante } : { puesto })
  }

  function tocarSuplente(jugador: Jugador){
    if(huboArrastre.current || jugador.motivos.length > 0) return
    if(seleccion && 'puesto' in seleccion) ubicar(jugador.id, seleccion.puesto)
    else setSeleccion(seleccion && seleccion.jugador === jugador.id ? null : { jugador: jugador.id })
  }

  // ---- arrastrar: con eventos de puntero, que sirven igual para mouse y para el dedo
  function empezarArrastre(e: React.PointerEvent, jugador: number){
    huboArrastre.current = false
    if(!editable || e.button !== 0) return
    const inicio = { x: e.clientX, y: e.clientY }

    const alMover = (ev: PointerEvent) => {
      if(!huboArrastre.current && Math.hypot(ev.clientX - inicio.x, ev.clientY - inicio.y) < PIXELES_PARA_ARRASTRAR) return
      huboArrastre.current = true
      setArrastre({ jugador, x: ev.clientX, y: ev.clientY })
    }
    const alSoltar = (ev: PointerEvent) => {
      terminar()
      if(!huboArrastre.current) return
      const destino = document.elementFromPoint(ev.clientX, ev.clientY)?.closest<HTMLElement>('[data-puesto], [data-suplentes]')
      if(destino) ubicar(jugador, destino.dataset.puesto ? Number(destino.dataset.puesto) : null)
    }
    const terminar = () => {
      window.removeEventListener('pointermove', alMover)
      window.removeEventListener('pointerup', alSoltar)
      window.removeEventListener('pointercancel', terminar)
      setArrastre(null)
      // el click que sigue a soltar no cuenta como toque; los siguientes, sí
      setTimeout(()=>{ huboArrastre.current = false })
    }
    window.addEventListener('pointermove', alMover)
    window.addEventListener('pointerup', alSoltar)
    window.addEventListener('pointercancel', terminar)
  }

  const porId = new Map(jugadores.map(j => [j.id, j]))
  const cantidad = puestos.filter(p => p !== null).length
  const suplentes = jugadores
    .filter(j => !puestos.includes(j.id))
    .sort((a, b) => a.motivos.length - b.motivos.length || POSICIONES.indexOf(a.posicion) - POSICIONES.indexOf(b.posicion) || a.apellido.localeCompare(b.apellido))
  const elegido = seleccion && 'jugador' in seleccion ? porId.get(seleccion.jugador) : undefined
  const arrastrado = arrastre ? porId.get(arrastre.jugador) : undefined

  return (
    <main className="container">
      <div className="encabezado">
        <h1 className="page-title">Plantilla</h1>
        {partidos && partidos.length > 0 && (
          <select className="input plantilla__partido" aria-label="Partido" value={partidoId} onChange={e=>cambiarPartido(e.target.value)}>
            {partido && !partidos.some(p => p.id === partido.id) && <option value={partido.id}>{describirPartido(partido)}</option>}
            {partidos.map(p => <option key={p.id} value={p.id}>{describirPartido(p)}</option>)}
          </select>
        )}
      </div>

      {msg && !partido && <p className="form__error" role="alert">{msg}</p>}
      {partidos && partidos.length === 0 && !id && (
        <p className="tarjeta vacio">
          {puedeEditar
            ? <>No hay próximos partidos. <Link to="/partidos/nuevo" className="enlace">Cargar un partido</Link></>
            : 'No hay próximos partidos de un equipo con el que tengas contrato activo.'}
        </p>
      )}

      {partido && !editable && cantidad === 0 && <p className="tarjeta vacio">El DT todavía no armó la plantilla para este partido.</p>}

      {partido && (editable || cantidad > 0) && (
        <div className={`plantilla ${editable ? '' : 'plantilla--lectura'}`}>
          {editable && (
            <section className="tarjeta plantilla__formaciones">
              <h2 id="titulo-formaciones">Formación</h2>
              <div className="formaciones" role="group" aria-labelledby="titulo-formaciones">
                {FORMACIONES.map(f => (
                  <button key={f} className="formacion" aria-pressed={f === formacion} onClick={()=>{ setFormacion(f); setSeleccion(null); setOk(false) }}>
                    <svg viewBox="0 0 60 44" aria-hidden="true">
                      <path d="M10 2H50L58 42H2z" fill="#5f8f3d" />
                      {lugares(f).map((l, i) => {
                        const { left, top } = proyectar(l.x, l.y)
                        return <circle key={i} cx={left * 0.6} cy={top * 0.44} r="2.2" fill="#fff" />
                      })}
                    </svg>
                    {f}
                  </button>
                ))}
              </div>
            </section>
          )}

          <section className="plantilla__cancha">
            <div className="plantilla__resumen">
              <h2>{formacion}</h2>
              <span>{cantidad} de 11</span>
              {editable && (
                <>
                  {elegido && puestos.includes(elegido.id) && <button className="btn btn--danger" onClick={()=>ubicar(elegido.id, null)}>Sacar a {elegido.apellido}</button>}
                  <button className="btn btn--primary plantilla__guardar" disabled={!hayCambios} onClick={guardar}>Guardar</button>
                </>
              )}
            </div>
            {msg && <p className="form__error" role="alert">{msg}</p>}
            {ok && <p className="form__success" role="status"><Icono nombre="ok" /> Plantilla guardada. Ya la pueden ver los jugadores.</p>}

            <div className="campo">
              <Campo />
              {lugares(formacion).map((lugar, i) => {
                const { left, top } = proyectar(lugar.x, lugar.y)
                const id = puestos[i]
                const jugador = id === null ? undefined : porId.get(id)
                const marcado = seleccion !== null && ('puesto' in seleccion ? seleccion.puesto === i : seleccion.jugador === id)
                const contenido = jugador
                  ? <Ficha jugador={jugador} />
                  : <span className="ficha-campo ficha-campo--vacia"><span className="escudo">{editable && <Icono nombre="sumar" />}</span><span className="ficha-campo__nombre">{lugar.nombre}</span></span>
                const clase = `campo__puesto ${marcado ? 'es-elegido' : ''} ${arrastre && arrastre.jugador === id ? 'es-arrastrado' : ''}`
                const estilo = { left: `${left}%`, top: `${top}%` }
                if(!editable) return <div key={i} className={clase} style={estilo}>{contenido}</div>
                return (
                  <button
                    key={i} type="button" className={clase} style={estilo} data-puesto={i}
                    aria-pressed={marcado}
                    aria-label={jugador ? `${lugar.nombre}: ${jugador.nombre} ${jugador.apellido}${jugador.motivos.length ? '. No disponible. ' + jugador.motivos.map(m => m.texto).join('. ') : ''}` : `${lugar.nombre}: vacío`}
                    onPointerDown={jugador && (e => empezarArrastre(e, jugador.id))}
                    onClick={()=>tocarPuesto(i)}
                  >
                    {contenido}
                  </button>
                )
              })}
            </div>
          </section>

          {editable && (
            <section className="tarjeta plantilla__jugadores" data-suplentes>
              <h2>Jugadores</h2>
              <p className="form__hint">Arrastralos a la cancha, o tocá un jugador y después el puesto.</p>
              {jugadores.length === 0 && <p className="vacio">Este equipo no tiene jugadores con contrato vigente para la fecha del partido. <Link to="/contratos/nuevo" className="enlace">Cargar un contrato</Link></p>}
              <ul className="suplentes">
                {suplentes.map(j => {
                  const disponible = j.motivos.length === 0
                  return (
                    <li key={j.id}>
                      <button
                        type="button"
                        className={`suplente ${disponible ? '' : 'suplente--no'} ${arrastre?.jugador === j.id ? 'es-arrastrado' : ''}`}
                        aria-pressed={elegido?.id === j.id} aria-disabled={!disponible}
                        onPointerDown={disponible ? (e => empezarArrastre(e, j.id)) : undefined}
                        onClick={()=>tocarSuplente(j)}
                      >
                        <Escudo jugador={j} />
                        <span className="suplente__datos">
                          <strong>{j.nombre} {j.apellido}</strong>
                          <span>{j.posicion}</span>
                          {j.motivos.map(m => <span key={m.texto} className="suplente__motivo">{m.texto}</span>)}
                        </span>
                      </button>
                    </li>
                  )
                })}
              </ul>
            </section>
          )}
        </div>
      )}

      {arrastre && arrastrado && (
        <div className="arrastrado" style={{ left: arrastre.x, top: arrastre.y }}><Ficha jugador={arrastrado} /></div>
      )}
    </main>
  )
}

function Escudo({ jugador }: { jugador: Jugador }){
  return (
    <span className="escudo">
      {jugador.foto ? <img src={jugador.foto} alt="" draggable={false} /> : jugador.numero}
    </span>
  )
}

function Ficha({ jugador }: { jugador: Jugador }){
  const lesionado = jugador.motivos.some(m => m.tipo === 'lesion')
  return (
    <span className={`ficha-campo ${jugador.motivos.length ? 'ficha-campo--no' : ''}`} title={jugador.motivos.map(m => m.texto).join('. ') || undefined}>
      <Escudo jugador={jugador} />
      <span className="ficha-campo__nombre">{jugador.foto ? jugador.numero : null} {jugador.apellido}</span>
      {jugador.motivos.length > 0 && <span className="ficha-campo__motivo">{lesionado ? 'Lesionado' : jugador.motivos[0].tipo === 'contrato' ? 'Sin contrato' : 'Suspendido'}</span>}
    </span>
  )
}
