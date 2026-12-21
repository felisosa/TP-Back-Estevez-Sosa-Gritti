import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Icono from './Icono'
import RowActions from './RowActions'

export type Columna = {
  titulo: string
  valor: (item: any) => React.ReactNode
}

type Props = {
  titulo: string
  api: string
  // la primera columna es el título de la tarjeta en celular
  columnas: Columna[]
  vacio: string
  // cómo se nombra un registro al confirmar el borrado, ej: "el equipo Boca"
  nombrar: (item: any) => string
  puedeEditar: boolean
  nuevo: { to: string; texto: string }
  editar: (item: any) => string
  // botón extra en las filas que corresponda
  accion?: (item: any) => { to: string; texto: string } | null
  // con opciones se muestra un desplegable; sin opciones, un campo de texto
  filtro?: { parametro: string; placeholder: string; opciones?: string[] }
}

// Pantalla de listado común a todos los módulos: tabla en escritorio y tarjetas en celular.
export default function Listado({ titulo, api, columnas, vacio, nombrar, puedeEditar, nuevo, editar, accion, filtro }: Props){
  const [items, setItems] = useState<any[] | null>(null)
  const [msg, setMsg] = useState('')
  const [texto, setTexto] = useState('')
  const [aplicado, setAplicado] = useState('')

  useEffect(()=>{ load('') }, [api])

  async function load(buscar: string){
    setAplicado(buscar)
    setMsg('')
    try{
      const res = await fetch(api + (filtro && buscar ? `?${filtro.parametro}=${encodeURIComponent(buscar)}` : ''))
      const data = await res.json()
      if(!res.ok) throw new Error(data.message || 'No se pudo cargar el listado')
      setItems(data.data || [])
    }catch(err:any){
      setItems([])
      setMsg(err.message || String(err))
    }
  }

  async function borrar(item: any){
    if(!confirm(`¿Eliminar ${nombrar(item)}?`)) return
    const res = await fetch(`${api}/${item.id}`, { method: 'DELETE' })
    if(!res.ok){
      const data = await res.json().catch(()=>({}))
      const motivo = data.message || 'Error al eliminar'
      // mensaje de la base cuando hay datos que dependen del registro
      setMsg(/foreign key|constraint fails/i.test(motivo) ? `No se puede eliminar ${nombrar(item)} porque tiene datos asociados` : motivo)
      window.scrollTo({ top: 0, behavior: 'smooth' })
      return
    }
    load(aplicado)
  }

  return (
    <main className="container">
      <div className="encabezado">
        <h1 className="page-title">{titulo}</h1>
        {puedeEditar && <Link to={nuevo.to} className="btn btn--primary"><Icono nombre="sumar" /> {nuevo.texto}</Link>}
      </div>

      {filtro?.opciones && (
        <div className="filter-row">
          <select className="input" aria-label="Filtrar" value={aplicado} onChange={e=>load(e.target.value)}>
            <option value="">{filtro.placeholder}</option>
            {filtro.opciones.map(o => <option key={o} value={o}>{o}</option>)}
          </select>
        </div>
      )}

      {filtro && !filtro.opciones && (
        <form className="filter-row" role="search" onSubmit={e=>{ e.preventDefault(); load(texto.trim()) }}>
          <input className="input" aria-label={filtro.placeholder} placeholder={filtro.placeholder} value={texto} onChange={e=>setTexto(e.target.value)} />
          <button className="btn btn--suave" type="submit"><Icono nombre="buscar" /> Buscar</button>
          {aplicado && <button className="btn btn--suave" type="button" onClick={()=>{ setTexto(''); load('') }}>Limpiar</button>}
        </form>
      )}

      {msg && <p className="form__error" role="alert">{msg}</p>}

      {items && items.length === 0 && !msg && (
        <p className="tarjeta vacio">{aplicado ? `No hay resultados para "${aplicado}".` : vacio}</p>
      )}

      {items && items.length > 0 && (
        <div className="tarjeta table-wrapper">
          <table className="table">
            <thead>
              <tr>
                {columnas.map(c => <th key={c.titulo}>{c.titulo}</th>)}
                {puedeEditar && <th><span className="solo-lector">Acciones</span></th>}
              </tr>
            </thead>
            <tbody>
              {items.map(item => (
                <tr key={item.id}>
                  {columnas.map(c => <td key={c.titulo} data-label={c.titulo}>{c.valor(item)}</td>)}
                  {puedeEditar && <td className="table__acciones"><RowActions editUrl={editar(item)} onDelete={()=>borrar(item)} nombre={nombrar(item)} accion={accion?.(item)} /></td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </main>
  )
}
