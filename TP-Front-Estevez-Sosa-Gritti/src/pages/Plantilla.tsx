import React, { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import '../styles/plantilla.scss'
import { guardarEn, pedir } from '../api'
import Campo, { proyectar } from '../components/Campo'
import Icono from '../components/Icono'
import MiCitacion, { type Citacion } from '../components/MiCitacion'
import { FORMACIONES, lugares } from '../formaciones'
import { describirPartido, type Partido } from '../partidos'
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
  // solo los reciben el DT y el admin; null si todavía no está citado
  respuesta?: Citacion['respuesta'] | null
  tieneCuenta?: boolean
  // cómo viene en los últimos entrenamientos; null si no se le tomó asistencia
  asistencia?: { total: number; presentes: number; faltas: number; justificadas: number; aviso: boolean } | null
}
// un puesto de la cancha, el banco, o null si no está citado
type Destino = number | 'banco' | null
type Seleccion = { jugador: number } | { destino: number | 'banco' } | null
// titulares en sus puestos y suplentes
type Equipo = { puestos: (number | null)[]; banco: number[] }

const VACIO: Equipo = { puestos: Array(11).fill(null), banco: [] }
const PIXELES_PARA_ARRASTRAR = 6

// Lleva a un jugador a un puesto o al banco, o lo saca. Si el puesto estaba ocupado, se intercambian.
function mover({ puestos, banco }: Equipo, jugador: number, destino: Destino): Equipo {
  if(destino === 'banco' && banco.includes(jugador)) return { puestos, banco }
  const nuevos = [...puestos]
  const origen = nuevos.indexOf(jugador)
  const desplazado = typeof destino === 'number' ? nuevos[destino] : null
  if(origen >= 0) nuevos[origen] = desplazado
  if(typeof destino === 'number') nuevos[destino] = jugador
  const suplentes = banco.flatMap(id => id !== jugador ? [id] : desplazado !== null ? [desplazado] : [])
  if(destino === 'banco') suplentes.push(jugador)
  return { puestos: nuevos, banco: suplentes }
}

export default function Plantilla(){
  const { puedeEditar } = useSession()
  const navigate = useNavigate()
  const { id } = useParams()

  const [partidos, setPartidos] = useState<Partido[] | null>(null)
  const [partido, setPartido] = useState<Partido | null>(null)
  const [jugadores, setJugadores] = useState<Jugador[]>([])
  const [formacion, setFormacion] = useState(FORMACIONES[0])
  const [equipo, setEquipo] = useState(VACIO)
  const [abierta, setAbierta] = useState(false)
  const [miCitacion, setMiCitacion] = useState<Citacion | null>(null)
  const [guardado, setGuardado] = useState('')

  const [seleccion, setSeleccion] = useState<Seleccion>(null)
  const [arrastre, setArrastre] = useState<{ jugador: number; x: number; y: number } | null>(null)
  const huboArrastre = useRef(false)

  const [msg, setMsg] = useState('')
  const [ok, setOk] = useState(false)

  const partidoId = id ? Number(id) : partidos?.[0]?.id
  const { puestos, banco } = equipo
  const citados = [...puestos.filter(p => p !== null), ...banco]
  const actual = JSON.stringify([formacion, equipo])
  const hayCambios = guardado !== '' && guardado !== actual
  // las plantillas guardadas antes de que existieran las citaciones se pueden volver a guardar para citar
  const faltaCitar = jugadores.some(j => citados.includes(j.id) && !j.respuesta)
  const editable = puedeEditar && partido !== null && abierta

  useEffect(()=>{
    pedir('/api/plantillas').then(setPartidos).catch(err=>setMsg(err.message))
  }, [])

  useEffect(()=>{
    if(!partidoId) return
    let vigente = true
    setMsg(''); setOk(false); setSeleccion(null); setPartido(null)
    pedir('/api/plantillas/' + partidoId).then(data=>{ if(vigente) mostrar(data) }).catch(err=>{ if(vigente) setMsg(err.message) })
    return ()=>{ vigente = false }
  }, [partidoId])

  function mostrar(data: any){
    const cargado: Equipo = { puestos: data.puestos, banco: data.suplentes }
    setPartido(data.partido)
    setAbierta(data.abierta)
    setJugadores(data.jugadores)
    setFormacion(data.formacion)
    setEquipo(cargado)
    setMiCitacion(data.miCitacion ?? null)
    setGuardado(JSON.stringify([data.formacion, cargado]))
  }

  async function guardar(){
    setMsg(''); setOk(false)
    try{
      await guardarEn('/api/plantillas/' + partidoId, { formacion, puestos, suplentes: banco })
      mostrar(await pedir('/api/plantillas/' + partidoId))
      setSeleccion(null)
      setOk(true)
    }catch(err:any){ setMsg(err.message || String(err)) }
  }

  function cambiarPartido(nuevo: string){
    if(hayCambios && !confirm('Hay cambios sin guardar. ¿Querés cambiar de partido igual?')) return
    navigate('/plantilla/' + nuevo)
  }

  function ubicar(jugador: number, destino: Destino){
    setEquipo(e => mover(e, jugador, destino))
    // con el banco elegido se pueden sumar varios seguidos
    setSeleccion(s => destino === 'banco' && s && 'destino' in s ? s : null)
    setOk(false)
  }

  // ---- tocar: primero el jugador y después el puesto, o al revés
  function tocarPuesto(puesto: number){
    if(huboArrastre.current) return
    const ocupante = puestos[puesto]
    if(seleccion && 'jugador' in seleccion && seleccion.jugador !== ocupante) ubicar(seleccion.jugador, puesto)
    else if(seleccion) setSeleccion(null)
    else setSeleccion(ocupante !== null ? { jugador: ocupante } : { destino: puesto })
  }

  function tocarBanco(){
    if(seleccion && 'jugador' in seleccion) ubicar(seleccion.jugador, 'banco')
    else setSeleccion(seleccion?.destino === 'banco' ? null : { destino: 'banco' })
  }

  // un jugador de la lista o del banco
  function tocarJugador(jugador: Jugador){
    const enBanco = banco.includes(jugador.id)
    if(huboArrastre.current || (jugador.motivos.length > 0 && !enBanco)) return
    if(!seleccion) return setSeleccion({ jugador: jugador.id })
    if('destino' in seleccion) return ubicar(jugador.id, seleccion.destino)
    const puesto = puestos.indexOf(seleccion.jugador)
    if(puesto >= 0) ubicar(jugador.id, puesto)
    else setSeleccion(seleccion.jugador === jugador.id ? null : { jugador: jugador.id })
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
      const destino = document.elementFromPoint(ev.clientX, ev.clientY)?.closest<HTMLElement>('[data-destino]')?.dataset.destino
      if(destino) ubicar(jugador, destino === 'banco' ? 'banco' : destino === 'lista' ? null : Number(destino))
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
  const enBanco = banco.flatMap(id => porId.get(id) ?? [])
  const responden = (r: Citacion['respuesta']) => jugadores.filter(j => citados.includes(j.id) && (j.respuesta ?? 'pendiente') === r)
  const sinCuenta = responden('pendiente').filter(j => !j.tieneCuenta).length
  const sinCitar = jugadores
    .filter(j => !citados.includes(j.id))
    .sort((a, b) => a.motivos.length - b.motivos.length || POSICIONES.indexOf(a.posicion) - POSICIONES.indexOf(b.posicion) || a.apellido.localeCompare(b.apellido))
  const elegido = seleccion && 'jugador' in seleccion ? porId.get(seleccion.jugador) : undefined
  const eligiendoBanco = seleccion !== null && 'destino' in seleccion && seleccion.destino === 'banco'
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

      {partido && !editable && citados.length === 0 && <p className="tarjeta vacio">El DT todavía no armó la plantilla para este partido.</p>}

      {partido && !puedeEditar && citados.length > 0 && (
        <section className="tarjeta plantilla__citacion">
          {!miCitacion
            ? <p>No estás citado para este partido.</p>
            : abierta
              ? <MiCitacion partidoId={partido.id} citacion={miCitacion} onCambio={setMiCitacion} />
              : <p>Estuviste citado como <strong>{miCitacion.rol}</strong>.</p>}
        </section>
      )}

      {partido && (editable || citados.length > 0) && (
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
                  {elegido && citados.includes(elegido.id) && <button className="btn btn--danger" onClick={()=>ubicar(elegido.id, null)}>Sacar a {elegido.apellido}</button>}
                  <button className="btn btn--primary plantilla__guardar" disabled={!hayCambios && !faltaCitar} onClick={guardar}>Guardar</button>
                </>
              )}
            </div>
            {puedeEditar && citados.length > 0 && (
              <p className="plantilla__respuestas">
                {responden('confirmado').length} {responden('confirmado').length === 1 ? 'va' : 'van'} · {responden('rechazado').length} no {responden('rechazado').length === 1 ? 'va' : 'van'} · {responden('pendiente').length} sin responder{sinCuenta > 0 && ` (${sinCuenta} sin cuenta)`}
              </p>
            )}
            {msg && <p className="form__error" role="alert">{msg}</p>}
            {ok && <p className="form__success" role="status"><Icono nombre="ok" /> Plantilla guardada. Los titulares y suplentes ya están citados.</p>}

            <div className="campo">
              <Campo />
              {lugares(formacion).map((lugar, i) => {
                const { left, top } = proyectar(lugar.x, lugar.y)
                const id = puestos[i]
                const jugador = id === null ? undefined : porId.get(id)
                const marcado = seleccion !== null && ('destino' in seleccion ? seleccion.destino === i : seleccion.jugador === id)
                const contenido = jugador
                  ? <Ficha jugador={jugador} />
                  : <span className="ficha-campo ficha-campo--vacia"><span className="escudo">{editable && <Icono nombre="sumar" />}</span><span className="ficha-campo__nombre">{lugar.nombre}</span></span>
                const clase = `campo__puesto ${marcado ? 'es-elegido' : ''} ${arrastre && arrastre.jugador === id ? 'es-arrastrado' : ''}`
                const estilo = { left: `${left}%`, top: `${top}%` }
                if(!editable) return <div key={i} className={clase} style={estilo}>{contenido}</div>
                return (
                  <button
                    key={i} type="button" className={clase} style={estilo} data-destino={i}
                    aria-pressed={marcado}
                    aria-label={jugador ? `${lugar.nombre}: ${jugador.nombre} ${jugador.apellido}${describirEstado(jugador)}` : `${lugar.nombre}: vacío`}
                    onPointerDown={jugador && (e => empezarArrastre(e, jugador.id))}
                    onClick={()=>tocarPuesto(i)}
                  >
                    {contenido}
                  </button>
                )
              })}
            </div>

            {(editable || banco.length > 0) && (
              <div className="tarjeta banco" data-destino="banco">
                <h2>Suplentes <small>{banco.length}</small></h2>
                <ul>
                  {enBanco.map(j => (
                    <li key={j.id}>
                      {editable ? (
                        <button
                          type="button" className={`campo__puesto ${elegido?.id === j.id ? 'es-elegido' : ''} ${arrastre?.jugador === j.id ? 'es-arrastrado' : ''}`}
                          aria-pressed={elegido?.id === j.id}
                          aria-label={`Suplente: ${j.nombre} ${j.apellido}${describirEstado(j)}`}
                          onPointerDown={e => empezarArrastre(e, j.id)}
                          onClick={()=>tocarJugador(j)}
                        >
                          <Ficha jugador={j} />
                        </button>
                      ) : <Ficha jugador={j} />}
                    </li>
                  ))}
                  {editable && (
                    <li>
                      <button type="button" className={`campo__puesto ${eligiendoBanco ? 'es-elegido' : ''}`} aria-pressed={eligiendoBanco} onClick={tocarBanco}>
                        <span className="ficha-campo ficha-campo--vacia"><span className="escudo"><Icono nombre="sumar" /></span><span className="ficha-campo__nombre">Suplente</span></span>
                      </button>
                    </li>
                  )}
                </ul>
                {eligiendoBanco && <p className="form__hint">Tocá en la lista a los que van al banco. Podés sumar varios.</p>}
              </div>
            )}
          </section>

          {editable && (
            <section className="tarjeta plantilla__jugadores" data-destino="lista">
              <h2>Jugadores</h2>
              <p className="form__hint">Arrastralos a la cancha o al banco, o tocá un jugador y después el lugar.</p>
              {jugadores.length === 0 && <p className="vacio">Este equipo no tiene jugadores con contrato vigente para la fecha del partido. <Link to="/contratos/nuevo" className="enlace">Cargar un contrato</Link></p>}
              <ul className="suplentes">
                {sinCitar.map(j => {
                  const disponible = j.motivos.length === 0
                  return (
                    <li key={j.id}>
                      <button
                        type="button"
                        className={`suplente ${disponible ? '' : 'suplente--no'} ${arrastre?.jugador === j.id ? 'es-arrastrado' : ''}`}
                        aria-pressed={elegido?.id === j.id} aria-disabled={!disponible}
                        onPointerDown={disponible ? (e => empezarArrastre(e, j.id)) : undefined}
                        onClick={()=>tocarJugador(j)}
                      >
                        <Escudo jugador={j} />
                        <span className="suplente__datos">
                          <strong>{j.nombre} {j.apellido}</strong>
                          <span>{j.posicion}</span>
                          {j.asistencia && <span className={j.asistencia.aviso ? 'suplente__faltas' : undefined}>{describirAsistencia(j.asistencia)}</span>}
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

type Asistencia = NonNullable<Jugador['asistencia']>

function describirAsistencia({ total, presentes, faltas, justificadas, aviso }: Asistencia){
  const conJustificadas = justificadas > 0 ? ` (${justificadas} ${justificadas === 1 ? 'justificada' : 'justificadas'})` : ''
  const ultimos = total === 1 ? 'el último entrenamiento' : `los últimos ${total} entrenamientos`
  if(aviso) return faltas === total ? `Faltó a ${ultimos}` : `Faltó a ${faltas} de ${ultimos}${conJustificadas}`
  return `Entrenó ${presentes} de ${total}${conJustificadas}`
}

// para los lectores de pantalla: lo que en la cancha se ve como etiquetas
function describirEstado(j: Jugador){
  const motivos = j.motivos.length ? '. No disponible. ' + j.motivos.map(m => m.texto).join('. ') : ''
  return motivos + (j.asistencia?.aviso ? `. ${describirAsistencia(j.asistencia)}` : '')
}

function Escudo({ jugador }: { jugador: Jugador }){
  return (
    <span className="escudo">
      {jugador.foto ? <img src={jugador.foto} alt="" draggable={false} /> : jugador.numero}
    </span>
  )
}

// lo que se lee en la cancha cuando un citado dejó de estar disponible
const MOTIVO_CORTO: Record<string, string> = { lesion: 'Lesionado', suspension: 'Suspendido', contrato: 'Sin contrato', rechazo: 'No va' }

function Ficha({ jugador }: { jugador: Jugador }){
  return (
    <span className={`ficha-campo ${jugador.motivos.length ? 'ficha-campo--no' : ''}`} title={[...jugador.motivos.map(m => m.texto), ...(jugador.asistencia?.aviso ? [describirAsistencia(jugador.asistencia)] : [])].join('. ') || undefined}>
      <Escudo jugador={jugador} />
      <span className="ficha-campo__nombre">{jugador.foto ? jugador.numero : null} {jugador.apellido}</span>
      {jugador.motivos.length > 0 && <span className="ficha-campo__motivo">{MOTIVO_CORTO[jugador.motivos[0].tipo]}</span>}
      {jugador.motivos.length === 0 && jugador.respuesta === 'confirmado' && <span className="ficha-campo__va">Va</span>}
      {jugador.asistencia?.aviso && <span className="ficha-campo__faltas">{jugador.asistencia.faltas} faltas</span>}
    </span>
  )
}
