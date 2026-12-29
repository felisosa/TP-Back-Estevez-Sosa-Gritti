import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import '../styles/home.scss'
import MiCitacion, { type Citacion } from '../components/MiCitacion'
import { Cancha } from '../components/Paisaje'
import Perfil from '../components/Perfil'
import { aFecha, fechaCorta } from '../fechas'
import { describirPartido, porJugarse, type Partido } from '../partidos'
import { useSession } from '../session'

type Datos = { jugadores: any[]; equipos: any[]; partidos: any[]; estadisticas: any[]; lesiones: any[]; proximosPropios: Proximo[] }
// la citación llega solo cuando el que pide es un jugador
type Proximo = Partido & { miCitacion?: Citacion | null }

async function pedir(api: string): Promise<any[]> {
  const res = await fetch(api)
  const data = await res.json()
  if(!res.ok) throw new Error(data.message || 'No se pudieron cargar los datos')
  return data.data || []
}

const contarGoles = (n: number) => `${n} ${n === 1 ? 'gol' : 'goles'}`

// suma los goles agrupando por jugador o por temporada
function sumarGoles(estadisticas: any[], clave: (e: any) => number): [number, number][] {
  const total = new Map<number, number>()
  estadisticas.forEach(e => total.set(clave(e), (total.get(clave(e)) || 0) + e.goles))
  return [...total]
}

export default function Home(){
  const { user, puedeEditar } = useSession()
  const [datos, setDatos] = useState<Datos | null>(null)
  const [msg, setMsg] = useState('')

  useEffect(()=>{
    Promise.all([pedir('/api/jugadores'), pedir('/api/equipos'), pedir('/api/partido'), pedir('/api/estadisticasJugador'), pedir('/api/lesiones'), pedir('/api/plantillas')])
      .then(([jugadores, equipos, partidos, estadisticas, lesiones, proximosPropios]) => setDatos({ jugadores, equipos, partidos, estadisticas, lesiones, proximosPropios }))
      .catch(err => setMsg(err.message || String(err)))
  }, [])

  if(!datos) return <main className="container">{msg && <p className="form__error" role="alert">{msg}</p>}</main>

  const jugadorPorId = new Map(datos.jugadores.map(j => [j.id, j]))
  const propio = user?.jugadorId ? jugadorPorId.get(user.jugadorId) : undefined

  const proximos = datos.partidos
    .filter(porJugarse)
    .sort((a, b) => (a.fecha + a.horario).localeCompare(b.fecha + b.horario))
    .slice(0, 4)

  // vienen ordenados por fecha: el primero es el más próximo. El resto se responde desde Partidos
  const citado = datos.proximosPropios.find(p => p.miCitacion && porJugarse(p))
  const responder = (partido: number, miCitacion: Citacion) =>
    setDatos(d => d && { ...d, proximosPropios: d.proximosPropios.map(p => p.id === partido ? { ...p, miCitacion } : p) })

  const enCurso = datos.lesiones
    .filter(l => !l.fechaFin)
    .sort((a, b) => b.fechaInicio.localeCompare(a.fechaInicio))

  // DT y admin ven los goleadores de la última temporada cargada; el jugador, sus goles por temporada
  const temporada = Math.max(...datos.estadisticas.map(e => e.temporada))
  const goleadores = sumarGoles(datos.estadisticas.filter(e => e.temporada === temporada), e => e.jugador.id)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
  const barras = puedeEditar
    ? goleadores.map(([id, total]) => {
        const j = jugadorPorId.get(id)
        return { clave: id, total, texto: j?.apellido, detalle: `${j?.nombre} ${j?.apellido}` }
      })
    : sumarGoles(datos.estadisticas, e => e.temporada)
        .sort((a, b) => a[0] - b[0])
        .slice(-5)
        .map(([anio, total]) => ({ clave: anio, total, texto: String(anio), detalle: `Temporada ${anio}` }))
  const maximo = Math.max(...barras.map(b => b.total), 1)

  const goleador = goleadores.length > 0 && goleadores[0][1] > 0 ? jugadorPorId.get(goleadores[0][0]) : undefined
  const destacado = puedeEditar ? goleador : propio

  return (
    <main className="container home">
      <header className="home__saludo">
        <h1>Hola, {propio?.nombre || user?.email.split('@')[0]}</h1>
        <p>{proximos.length > 0
          ? <>El próximo partido es el {aFecha(proximos[0].fecha).toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long' })}{proximos[0].rival && ` contra ${proximos[0].rival}`}.</>
          : 'No hay partidos programados.'}</p>
      </header>

      {citado?.miCitacion && (
        <section className="tarjeta home__citacion">
          <h2>Tu próxima citación</h2>
          <Link to={`/plantilla/${citado.id}`} className="enlace">{describirPartido(citado)}</Link>
          <MiCitacion partidoId={citado.id} citacion={citado.miCitacion} onCambio={c => responder(citado.id, c)} />
        </section>
      )}

      <div className="home__grilla">
        <section className="tarjeta home__club">
          <h2>El club</h2>
          <div className="home__club-cuerpo">
            <Cancha />
            <dl className="cifras">
              <div><dt>Jugadores</dt><dd><Link to="/jugadores">{datos.jugadores.length}</Link></dd></div>
              <div><dt>Equipos</dt><dd><Link to="/equipos">{datos.equipos.length}</Link></dd></div>
              <div><dt>{puedeEditar ? 'Partidos' : 'Tus partidos'}</dt><dd><Link to="/partidos">{datos.partidos.length}</Link></dd></div>
            </dl>
          </div>
        </section>

        <section className="home__destacado">
          <h2 className="solo-lector">{puedeEditar ? 'Goleador' : 'Tu ficha'}</h2>
          {destacado ? (
            <Link to={`/jugadores/ficha/${destacado.id}`}>
              <Perfil jugador={destacado}>
                <span className="chip chip--blanco">{puedeEditar ? `Goleador ${temporada}: ${contarGoles(goleadores[0][1])}` : 'Ver mi ficha'}</span>
              </Perfil>
            </Link>
          ) : <p className="tarjeta vacio">Cuando haya goles cargados en las estadísticas, acá aparece el goleador.</p>}
        </section>

        <section className="tarjeta home__goles">
          <h2>{puedeEditar ? 'Goleadores' : 'Tus goles'}{puedeEditar && barras.length > 0 && <small> {temporada}</small>}</h2>
          {barras.length === 0 ? <p className="vacio">Todavía no hay estadísticas.</p> : (
            <ol className="barras">
              {barras.map(b => (
                <li key={b.clave} className={b.total === maximo ? 'es-maximo' : ''} title={`${b.detalle}: ${contarGoles(b.total)}`}>
                  <span className="barras__pista"><span className="barras__barra" style={{ height: `${b.total / maximo * 100}%` }} /></span>
                  <span className="barras__valor">{b.total}</span>
                  <span className="barras__texto">{b.texto}</span>
                </li>
              ))}
            </ol>
          )}
        </section>

        <section className="home__partidos">
          <h2>Próximos partidos</h2>
          {proximos.length === 0 ? <p className="tarjeta vacio">No hay partidos programados.</p> : (
            <ul>
              {proximos.map(p => (
                <li key={p.id} className="tarjeta fecha">
                  <span className="fecha__semana">{aFecha(p.fecha).toLocaleDateString('es-AR', { weekday: 'long' })}</span>
                  <span className="fecha__dia">{aFecha(p.fecha).getDate()} <small>{aFecha(p.fecha).toLocaleDateString('es-AR', { month: 'short' })}</small></span>
                  <span className="fecha__rival">{p.equipo?.nombre} vs. {p.rival || 'a definir'}</span>
                  <span className="fecha__lugar">{p.horario} · {p.lugar}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="tarjeta home__lesiones">
          <h2>Lesiones en curso</h2>
          {enCurso.length === 0 ? <p className="vacio">{puedeEditar ? 'No hay jugadores lesionados.' : 'No tenés lesiones en curso.'}</p> : (
            <ul>
              {enCurso.slice(0, 4).map(l => {
                const j = jugadorPorId.get(l.jugador?.id ?? l.jugador)
                return (
                  <li key={l.id}>
                    <strong>{puedeEditar && j ? `${j.nombre} ${j.apellido}` : l.descLesion}</strong>
                    <span>{l.tipoLesion?.descTipoLesion} · desde el {fechaCorta(l.fechaInicio)}</span>
                  </li>
                )
              })}
            </ul>
          )}
          {enCurso.length > 4 && <Link to="/lesiones" className="enlace">Ver las {enCurso.length}</Link>}
        </section>
      </div>
    </main>
  )
}
