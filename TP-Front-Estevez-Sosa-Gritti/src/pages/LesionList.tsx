import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import '../styles/lesion-form.scss'
import RowActions from '../components/RowActions'
import { useSession } from '../session'

export default function LesionList(){
  const { puedeEditar } = useSession()
  const [items, setItems] = useState<any[]>([])
  const [msg, setMsg] = useState<string>('')

  useEffect(() => { load() }, [])
  function load(){
    fetch('/api/lesiones').then(r=>r.json()).then(j=>setItems(j.data||[])).catch(e=>setMsg(String(e)))
  }

  async function doDelete(id:number){
    if(!confirm('Eliminar lesión #' + id + '?')) return
    const res = await fetch('/api/lesiones/' + id, { method: 'DELETE' })
    if(!res.ok) { const d = await res.json().catch(()=>({})); setMsg(d.message||'Error al eliminar'); return }
    load()
  }

  return (
    <div className="container">
      <h2 className="page-title">Lesiones</h2>
      {puedeEditar && <div style={{marginBottom:12}}>
        <Link to="/lesiones/nueva" className="btn btn--primary">Nueva Lesión</Link>
      </div>}
      {msg && <p className="form__error">{msg}</p>}
      <div className="table-wrapper">
      <table className="table">
        <thead>
          <tr><th>ID</th><th>Código</th><th>Descripción</th><th>Inicio</th><th>Fin</th>{puedeEditar && <th>Acciones</th>}</tr>
        </thead>
        <tbody>
          {items.map(it => (
            <tr key={it.id}>
              <td>{it.id}</td>
              <td>{it.cdLesion}</td>
              <td>{it.descLesion}</td>
              <td>{it.fechaInicio}</td>
              <td>{it.fechaFin || '—'}</td>
              {puedeEditar && <td>
                <RowActions editUrl={`/lesiones/editar/${it.id}`} onDelete={async ()=>{ if(!confirm('Eliminar lesión #' + it.id + '?')) return; const res = await fetch('/api/lesiones/' + it.id, { method: 'DELETE' }); if(!res.ok){ const d=await res.json().catch(()=>({})); setMsg(d.message||'Error al eliminar'); return } ; load() }} />
              </td>}
            </tr>
          ))}
        </tbody>
      </table>
      </div>
    </div>
  )
}
