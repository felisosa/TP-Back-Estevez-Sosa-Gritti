import React, { useEffect, useState } from 'react'
import { pedir } from '../api'
import { aFecha, fechaCorta } from '../fechas'

type Partido = {
  id: number; fecha: string; rival: string; equipo: string
  golesFavor: number; golesContra: number; minutos: number; nota: number
}
type Datos = {
  resumen: {
    anio: number; promedioAnio: number; partidosAnio: number
    promedioUltimos: number; ultimos: number; tendencia: 'sube' | 'baja' | 'parejo' | null
  } | null
  partidos: Partido[] // del más viejo al más nuevo
}

const TENDENCIAS = {
  sube: { texto: '↑ Viene en alza', clase: 'chip' },
  baja: { texto: '↓ Viene en baja', clase: 'chip chip--acento' },
  parejo: { texto: '= Viene parejo', clase: 'chip' },
}
const conComa = (n: number) => n.toLocaleString('es-AR')
const mesCorto = (fecha: string) => aFecha(fecha).toLocaleDateString('es-AR', { month: 'short' }).slice(0, 3)

// Las notas que le puso el DT al jugador y cómo viene en los últimos partidos
export default function Rendimiento({ jugadorId }: { jugadorId: number }){
  const [datos, setDatos] = useState<Datos | null>(null)
  const [msg, setMsg] = useState('')

  useEffect(()=>{
    let vigente = true
    setDatos(null); setMsg('')
    pedir(`/api/jugadores/${jugadorId}/rendimiento`)
      .then(data=>{ if(vigente) setDatos(data) })
      .catch(err=>{ if(vigente) setMsg(err.message) })
    return ()=>{ vigente = false }
  }, [jugadorId])

  const resumen = datos?.resumen
  return (
    <section className="tarjeta">
      <h2>Rendimiento</h2>
      {msg && <p className="form__error" role="alert">{msg}</p>}
      {datos && !resumen && <p className="vacio">Todavía no tiene notas. El DT las pone al cargar el resultado de cada partido.</p>}
      {datos && resumen && (
        <>
          <dl className="rendimiento__cifras">
            <div>
              <dt>{resumen.ultimos === 1 ? 'Último partido' : `Últimos ${resumen.ultimos} partidos`}</dt>
              <dd>{conComa(resumen.promedioUltimos)}</dd>
            </div>
            <div>
              <dt>Promedio {resumen.anio} ({resumen.partidosAnio} {resumen.partidosAnio === 1 ? 'partido' : 'partidos'})</dt>
              <dd>{conComa(resumen.promedioAnio)}</dd>
            </div>
          </dl>
          {resumen.tendencia && (
            <p className="rendimiento__tendencia"><span className={TENDENCIAS[resumen.tendencia].clase}>{TENDENCIAS[resumen.tendencia].texto}</span></p>
          )}

          <h3 className="rendimiento__titulo">Nota de cada partido, del 1 al 10. El último va en naranja</h3>
          {/* la tabla de abajo tiene lo mismo para los lectores de pantalla */}
          <ul className="notas" aria-hidden="true">
            {datos.partidos.map(p => (
              <li key={p.id} title={`${p.rival || 'Rival sin cargar'}, ${fechaCorta(p.fecha)}: ${conComa(p.nota)}`}>
                <span className="notas__columna">
                  <strong>{conComa(p.nota)}</strong>
                  <span className="notas__barra" style={{ height: `${p.nota * 11}px` }} />
                </span>
                <span className="notas__fecha">{aFecha(p.fecha).getDate()}<br />{mesCorto(p.fecha)}</span>
              </li>
            ))}
          </ul>

          <details className="rendimiento__detalle">
            <summary>Ver partido por partido</summary>
            <table className="tabla-simple">
              <thead><tr><th>Partido</th><th>Resultado</th><th><abbr title="Minutos jugados">Min.</abbr></th><th>Nota</th></tr></thead>
              <tbody>
                {[...datos.partidos].reverse().map(p => (
                  <tr key={p.id}>
                    <td>{p.rival || 'Rival sin cargar'} <small>{fechaCorta(p.fecha)} · {p.equipo}</small></td>
                    <td>{p.golesFavor} - {p.golesContra}</td>
                    <td>{p.minutos}</td>
                    <td><strong>{conComa(p.nota)}</strong></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </details>
        </>
      )}
    </section>
  )
}
