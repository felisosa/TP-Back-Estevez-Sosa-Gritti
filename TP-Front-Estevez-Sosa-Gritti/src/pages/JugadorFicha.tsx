import React, { useEffect, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import '../styles/ficha.scss'
import Icono from '../components/Icono'
import Perfil from '../components/Perfil'
import Rendimiento from '../components/Rendimiento'
import { fechaCorta } from '../fechas'
import { useSession } from '../session'

type Jugador = {
  id: number
  nombre: string
  apellido: string
  edad: string
  numero: string
  posicion: string
  foto?: string
}

type Contrato = {
  id: number
  fechaIni: string
  fechaFin: string
  fechaRealFin?: string | null
  equipo?: { id: number; nombre: string }
}

type Estadistica = {
  id: number
  temporada: number
  goles: number
  asistencias: number
  amarillas: number
  rojas: number
}

type Lesion = {
  id: number
  cdLesion: string
  descLesion: string
  fechaInicio: string
  fechaFin?: string
  tipoLesion?: { descTipoLesion: string }
}

export default function JugadorFicha(){
  const params = useParams()
  const id = Number(params.id)
  const { user, puedeEditar } = useSession()
  // un jugador ve su ficha completa, y de los demás solo los datos básicos
  const verDetalle = puedeEditar || user?.jugadorId === id

  const [jugador, setJugador] = useState<Jugador | null>(null)
  const [contratos, setContratos] = useState<Contrato[]>([])
  const [estadisticas, setEstadisticas] = useState<Estadistica[]>([])
  const [lesiones, setLesiones] = useState<Lesion[]>([])
  const [msg, setMsg] = useState('')

  useEffect(() => {
    if (!id) return
    fetch('/api/jugadores/' + id).then(r => r.json()).then(j => setJugador(j.data || null)).catch(e => setMsg(String(e)))
    if (!verDetalle) return
    fetch('/api/contrato?jugador=' + id).then(r => r.json()).then(j => setContratos(j.data || [])).catch(e => setMsg(String(e)))
    fetch('/api/estadisticasJugador?jugador=' + id).then(r => r.json()).then(j => setEstadisticas(j.data || [])).catch(e => setMsg(String(e)))
    fetch('/api/lesiones?jugador=' + id).then(r => r.json()).then(j => setLesiones(j.data || [])).catch(e => setMsg(String(e)))
  }, [id, verDetalle])

  // club actual = contrato sin fechaRealFin (todavía no terminó), el más reciente por fechaIni
  const clubActual = contratos
    .filter(c => !c.fechaRealFin)
    .sort((a, b) => (a.fechaIni < b.fechaIni ? 1 : -1))[0]?.equipo

  if (!jugador) {
    return (
      <main className="container">
        {msg ? <p className="form__error" role="alert">{msg}</p> : <p>Cargando ficha…</p>}
      </main>
    )
  }

  return (
    <main className="container">
      <div className="encabezado">
        <Link to="/jugadores" className="volver"><Icono nombre="volver" /> Jugadores</Link>
        {puedeEditar && <Link to={`/jugadores/editar/${jugador.id}`} className="btn btn--primary"><Icono nombre="editar" /> Editar</Link>}
      </div>
      <h1 className="solo-lector">Ficha de {jugador.nombre} {jugador.apellido}</h1>
      {msg && <p className="form__error" role="alert">{msg}</p>}

      <div className={`ficha ${verDetalle ? '' : 'ficha--basica'}`}>
        <Perfil jugador={jugador}>
          {verDetalle && <span className="chip chip--blanco">{clubActual ? clubActual.nombre : 'Sin club actual'}</span>}
        </Perfil>

        <div className="ficha__datos">
          <dl className="tarjeta cifras cifras--fila">
            <div><dt>Edad</dt><dd>{jugador.edad}</dd></div>
            <div><dt>Número</dt><dd>{jugador.numero}</dd></div>
            <div><dt>Posición</dt><dd>{jugador.posicion}</dd></div>
          </dl>

          {verDetalle && (
            <>
              <Rendimiento jugadorId={id} />

              <section className="tarjeta">
                <h2>Estadísticas</h2>
                {estadisticas.length === 0 ? <p className="vacio">Sin estadísticas cargadas.</p> : (
                  <table className="tabla-simple">
                    <thead>
                      <tr><th>Temporada</th><th>Goles</th><th><abbr title="Asistencias">Asist.</abbr></th><th><abbr title="Amarillas">Am.</abbr></th><th><abbr title="Rojas">Roj.</abbr></th></tr>
                    </thead>
                    <tbody>
                      {[...estadisticas].sort((a, b) => b.temporada - a.temporada).map(e => (
                        <tr key={e.id}><td>{e.temporada}</td><td>{e.goles}</td><td>{e.asistencias}</td><td>{e.amarillas}</td><td>{e.rojas}</td></tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </section>

              <section className="tarjeta">
                <h2>Historial de lesiones</h2>
                {lesiones.length === 0 ? <p className="vacio">Sin lesiones registradas.</p> : (
                  <ul className="lesiones">
                    {[...lesiones].sort((a, b) => (a.fechaInicio < b.fechaInicio ? 1 : -1)).map(l => (
                      <li key={l.id}>
                        <strong>{l.descLesion}</strong>
                        {!l.fechaFin && <span className="chip chip--acento">En curso</span>}
                        <span className="lesiones__detalle">
                          {l.tipoLesion ? `${l.tipoLesion.descTipoLesion} · ` : ''}
                          {l.fechaFin ? `${fechaCorta(l.fechaInicio)} al ${fechaCorta(l.fechaFin)}` : `desde el ${fechaCorta(l.fechaInicio)}`}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </>
          )}
        </div>
      </div>
    </main>
  )
}
