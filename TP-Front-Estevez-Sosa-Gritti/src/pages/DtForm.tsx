import React, { useEffect, useState } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import Icono from '../components/Icono'

export default function DtForm(){
  const params = useParams()
  const navigate = useNavigate()
  const editingId = params.id ? Number(params.id) : null

  const [nombre, setNombre] = useState('')
  const [apellido, setApellido] = useState('')
  const [dni, setDni] = useState('')
  const [edad, setEdad] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [tieneCuenta, setTieneCuenta] = useState(false)

  const [msg, setMsg] = useState<string>('')
  const [out, setOut] = useState<any>(null)

  useEffect(()=>{
    if(editingId){
      fetch('/api/dts/' + editingId).then(r=>r.json()).then(d=>{
        const data = d.data || {}
        setNombre(data.nombre || '')
        setApellido(data.apellido || '')
        setDni(data.dni || '')
        setEdad(String(data.edad || ''))
        setEmail(data.email || '')
        setTieneCuenta(Boolean(data.email))
      }).catch(e=>setMsg(String(e)))
    }
  },[editingId])

  async function onSubmit(e: React.FormEvent){
    e.preventDefault(); setMsg(''); setOut(null)
    const payload = { nombre: String(nombre).trim(), apellido: String(apellido).trim(), dni: String(dni).trim(), edad: String(edad).trim(), email: String(email).trim(), password: String(password).trim() }
    try{
      const url = editingId ? '/api/dts/' + editingId : '/api/dts'
      const method = editingId ? 'PUT' : 'POST'
      const res = await fetch(url, { method, headers:{'Content-Type':'application/json'}, body: JSON.stringify(payload) })
      const data = await res.json()
      if(!res.ok) throw new Error(data.message || 'Error en el servidor')
      setOut(data)
      setPassword('')
      setTieneCuenta(Boolean(data.data?.email))
      if(!editingId){ setNombre(''); setApellido(''); setDni(''); setEdad(''); setEmail('') }
    }catch(err:any){ setMsg(err.message || String(err)) }
  }

  async function doDelete(){ if(!editingId) return; if(!confirm('Eliminar director tecnico #' + editingId + '?')) return; const res = await fetch('/api/dts/' + editingId, { method: 'DELETE' }); if(!res.ok){ const d = await res.json().catch(()=>({})); setMsg(d.message||'Error'); return } ; navigate('/dts') }

  return (
    <main className="container container--form">
      <Link to="/dts" className="volver"><Icono nombre="volver" /> Directores técnicos</Link>
      <h1 className="page-title">{editingId ? 'Editar director técnico' : 'Nuevo director técnico'}</h1>
      <form onSubmit={onSubmit} className="form tarjeta">
        <div className="grid grid-2">
          <label className="form__label">
            <span className="label__title">Nombre</span>
            <input className="input" name="nombre" required value={nombre} onChange={e=>setNombre(e.target.value)} />
          </label>
          <label className="form__label">
            <span className="label__title">Apellido</span>
            <input className="input" name="apellido" required value={apellido} onChange={e=>setApellido(e.target.value)} />
          </label>
        </div>

        <div className="grid grid-2">
          <label className="form__label">
            <span className="label__title">DNI</span>
            <input className="input" name="dni" required value={dni} onChange={e=>setDni(e.target.value)} />
          </label>
          <label className="form__label">
            <span className="label__title">Edad</span>
            <input className="input" name="edad" required value={edad} onChange={e=>setEdad(e.target.value)} />
          </label>
        </div>

        <div className="grid grid-2">
          <label className="form__label">
            <span className="label__title">Email de la cuenta</span>
            <input className="input" type="email" name="email" autoComplete="off" required={!editingId || tieneCuenta || Boolean(password)} value={email} onChange={e=>setEmail(e.target.value)} />
          </label>
          <label className="form__label">
            <span className="label__title">{editingId && tieneCuenta ? 'Contraseña nueva (vacía = no cambia)' : 'Contraseña inicial'}</span>
            <input className="input" type="password" name="password" autoComplete="new-password" minLength={6} required={!editingId || (!tieneCuenta && Boolean(email))} value={password} onChange={e=>setPassword(e.target.value)} />
          </label>
        </div>
        {editingId && !tieneCuenta && <p className="form__hint">Este DT no tiene cuenta para iniciar sesión. Completá email y contraseña si querés crearle una.</p>}

        <div className="form__actions">
          <button className="btn btn--primary" type="submit">{editingId ? 'Guardar' : 'Crear'}</button>
          {editingId && <button type="button" className="btn btn--danger" onClick={doDelete}>Eliminar</button>}
        </div>
      </form>

      {msg && <p className="form__error" role="alert">{msg}</p>}
      {out && (
        <p className="form__success" role="status">
          <Icono nombre="ok" /> {editingId ? 'Cambios guardados.' : 'Se creó correctamente.'} <Link to="/dts" className="enlace">Ver el listado</Link>
        </p>
      )}
    </main>
  )
}
