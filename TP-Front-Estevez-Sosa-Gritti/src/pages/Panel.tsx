import React, { useEffect, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import '../styles/panel.scss'
import { pedir } from '../api'
import { fechaCorta } from '../fechas'

type Resultado = 'ganado' | 'empatado' | 'perdido'
type Jugador = { id: number; nombre: string; apellido: string; numero: string }
type Equipo = { id: number; nombre: string; categoria: string }
type Datos = {
  equipo: Equipo & { liga: string }
  anio: number
  anios: number[]
  campania: { jugados: number; ganados: number; empatados: number; perdidos: number; golesFavor: number; golesContra: number }
  racha: { resultado: Resultado; cantidad: number } | null
  ultimos: { id: number; rival: string; fecha: string; golesFavor: number; golesContra: number; resultado: Resultado }[]
  // solo los reciben el DT y el admin
  goleadores?: (Jugador & { goles: number; partidos: number })[]
  amarillas?: { anio: number; limite: number; jugadores: (Jugador & { amarillas: number })[] }
}

const RESULTADOS: { tipo: Resultado; campo: 'ganados' | 'empatados' | 'perdidos'; titulo: string; uno: string; varios: string }[] = [
  { tipo: 'ganado', campo: 'ganados', titulo: 'Ganados', uno: 'victoria', varios: 'victorias seguidas' },
  { tipo: 'empatado', campo: 'empatados', titulo: 'Empatados', uno: 'empate', varios: 'empates seguidos' },
  { tipo: 'perdido', campo: 'perdidos', titulo: 'Perdidos', uno: 'derrota', varios: 'derrotas seguidas' },
]
const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`

export default function Panel(){
  const { id } = useParams()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const anio = params.get('anio')

  const [equipos, setEquipos] = useState<Equipo[] | null>(null)
  const [datos, setDatos] = useState<Datos | null>(null)
  const [msg, setMsg] = useState('')

  const equipoId = id ? Number(id) : equipos?.[0]?.id

  useEffect(()=>{
    pedir('/api/panel').then(setEquipos).catch(err=>setMsg(err.message))
  }, [])

  useEffect(()=>{
    if(equipoId === undefined) return
    let vigente = true
    setMsg('')
    pedir(`/api/panel/${equipoId}${anio ? `?anio=${encodeURIComponent(anio)}` : ''}`)
      .then(data=>{ if(vigente) setDatos(data) })
      .catch(err=>{ if(vigente){ setDatos(null); setMsg(err.message) } })
    return ()=>{ vigente = false }
  }, [equipoId, anio])

  // el año elegido puede no tener partidos si se entró con un link viejo
  const anios = datos ? [...new Set([datos.anio, ...datos.anios])].sort((a, b) => b - a) : []

  return (
    <main className="container">
      <div className="encabezado">
        <h1 className="page-title">Panel del equipo</h1>
        <div className="panel__filtros">
          {equipos && equipos.length > 0 && (
            <select className="input" aria-label="Equipo" value={equipoId ?? ''} onChange={e=>navigate('/panel/' + e.target.value)}>
              {!equipos.some(e => e.id === equipoId) && <option value={equipoId ?? ''}>Elegir equipo</option>}
              {equipos.map(e => <option key={e.id} value={e.id}>{e.nombre} · {e.categoria}</option>)}
            </select>
          )}
          {datos && (
            <select className="input" aria-label="Año" value={datos.anio} onChange={e=>setParams({ anio: e.target.value })}>
              {anios.map(a => <option key={a} value={a}>{a}</option>)}
            </select>
          )}
        </div>
      </div>

      {msg && <p className="form__error" role="alert">{msg}</p>}
      {equipos?.length === 0 && !id && <p className="tarjeta vacio">No hay equipos para mostrar. Los jugadores ven el panel de los equipos con los que tienen contrato activo.</p>}
      {datos && <Contenido datos={datos} />}
    </main>
  )
}

function Contenido({ datos }: { datos: Datos }){
  const { campania, racha, ultimos, goleadores, amarillas, anio } = datos
  const maximo = goleadores?.[0]?.goles ?? 1
  const deLaRacha = racha && RESULTADOS.find(r => r.tipo === racha.resultado)!

  return (
    <div className="panel">
      <div className="panel__columna">
        <section className="tarjeta">
          <h2>Partidos {anio}</h2>
          {campania.jugados === 0 ? <p className="vacio">Todavía no hay resultados cargados en {anio}.</p> : (
            <>
              <div className="panel__reparto" aria-hidden="true">
                {RESULTADOS.filter(r => campania[r.campo] > 0).map(r => (
                  <span key={r.tipo} className={`resultado--${r.tipo}`} style={{ flexGrow: campania[r.campo] }} title={`${r.titulo}: ${campania[r.campo]} de ${campania.jugados}`} />
                ))}
              </div>
              <dl className="panel__cifras">
                {RESULTADOS.map(r => (
                  <div key={r.tipo}><dt><span className={`panel__marca resultado--${r.tipo}`} aria-hidden="true" />{r.titulo}</dt><dd>{campania[r.campo]}</dd></div>
                ))}
              </dl>
              <p className="panel__detalle">
                {plural(campania.jugados, 'partido jugado', 'partidos jugados')} · {plural(campania.golesFavor, 'gol', 'goles')} a favor y {campania.golesContra} en contra
              </p>
            </>
          )}
        </section>

        {goleadores && (
          <section className="tarjeta">
            <h2>Goleadores {anio}</h2>
            {goleadores.length === 0 ? <p className="vacio">Nadie tiene goles cargados en los partidos de {anio}.</p> : (
              <ol className="panel__goleadores">
                {goleadores.map(j => (
                  <li key={j.id}>
                    <Link to={`/jugadores/ficha/${j.id}`} className="enlace">{j.nombre} {j.apellido}</Link>
                    <span className="panel__goles"><strong>{plural(j.goles, 'gol', 'goles')}</strong> en {plural(j.partidos, 'partido', 'partidos')}</span>
                    <span className="panel__pista" aria-hidden="true"><span className={j.goles === maximo ? 'es-goleador' : ''} style={{ width: `${j.goles / maximo * 100}%` }} /></span>
                  </li>
                ))}
              </ol>
            )}
          </section>
        )}
      </div>

      <div className="panel__columna">
        <section className="tarjeta">
          <h2>Racha</h2>
          {!racha || !deLaRacha ? <p className="vacio">Aparece con el primer resultado del año.</p> : (
            <>
              <p className="panel__racha"><strong>{racha.cantidad}</strong> {racha.cantidad === 1 ? deLaRacha.uno : deLaRacha.varios}</p>
              <h3 className="panel__subtitulo">{ultimos.length === 1 ? 'Último partido' : `Últimos ${ultimos.length} partidos, el más nuevo primero`}</h3>
              <ul className="panel__ultimos">
                {[...ultimos].reverse().map(p => (
                  <li key={p.id}>
                    <span className={`panel__letra resultado--${p.resultado}`} aria-hidden="true">{p.resultado[0].toUpperCase()}</span>
                    <span className="solo-lector">{p.resultado}</span>
                    <span className="panel__rival">{p.rival || 'Rival sin cargar'} <small>{fechaCorta(p.fecha)}</small></span>
                    <strong>{p.golesFavor} - {p.golesContra}</strong>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>

        {amarillas && (
          <section className="tarjeta">
            <h2>A una amarilla de la suspensión</h2>
            <p className="panel__detalle">Cada {amarillas.limite} amarillas en el año corresponde una fecha. Para el próximo partido cuentan las de {amarillas.anio}.</p>
            {amarillas.jugadores.length === 0 ? <p className="vacio">Nadie del plantel está al límite.</p> : (
              <ul className="panel__amarillas">
                {amarillas.jugadores.map(j => (
                  <li key={j.id}>
                    <Link to={`/jugadores/ficha/${j.id}`} className="enlace">{j.nombre} {j.apellido}</Link>
                    <span className="chip chip--acento">{j.amarillas} amarillas</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}
      </div>
    </div>
  )
}
