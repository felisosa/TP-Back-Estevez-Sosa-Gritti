import React, { useEffect, useState } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import Icono from '../components/Icono'
import SelectPosicion from '../components/SelectPosicion'
import { POSICIONES } from '../posiciones'
import { useSession } from '../session'

export default function JugadorForm(){
  const params = useParams()
  const navigate = useNavigate()
  const editingId = params.id ? Number(params.id) : null
  const { esAdmin } = useSession()

  const [nombre, setNombre] = useState('')
  const [apellido, setApellido] = useState('')
  const [dni, setDni] = useState('')
  const [edad, setEdad] = useState('')
  const [numero, setNumero] = useState('')
  const [posicion, setPosicion] = useState('')
  // texto libre de jugadores cargados antes de que hubiera una lista fija
  const [posicionVieja, setPosicionVieja] = useState('')

  // emailActual: el de la cuenta ya guardada; vacío si el jugador no tiene cuenta
  const [emailActual, setEmailActual] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')

  const [fotoActual, setFotoActual] = useState<string>('')
  const [fotoFile, setFotoFile] = useState<File | null>(null)
  const [fotoPreview, setFotoPreview] = useState<string>('')

  const [msg, setMsg] = useState<string>('')
  const [out, setOut] = useState<any>(null)

  useEffect(()=>{
    if(editingId){
      fetch('/api/jugadores/' + editingId).then(r=>r.json()).then(d=>{
        const data = d.data || {}
        setNombre(data.nombre || '')
        setApellido(data.apellido || '')
        setDni(data.dni || '')
        setEdad(String(data.edad || ''))
        setNumero(String(data.numero || ''))
        const actual = String(data.posicion || '').trim().toUpperCase()
        const enLista = POSICIONES.includes(actual)
        setPosicion(enLista ? actual : '')
        setPosicionVieja(enLista ? '' : data.posicion || '')
        setFotoActual(data.foto || '')
        setEmail(data.email || '')
        setEmailActual(data.email || '')
      }).catch(e=>setMsg(String(e)))
    }
  },[editingId])

  function onFotoChange(e: React.ChangeEvent<HTMLInputElement>){
    const file = e.target.files?.[0] || null
    setFotoFile(file)
    setFotoPreview(file ? URL.createObjectURL(file) : '')
  }

  async function subirFoto(jugadorId: number){
    if(!fotoFile) return
    const formData = new FormData()
    formData.append('foto', fotoFile)
    const res = await fetch(`/api/jugadores/${jugadorId}/foto`, { method: 'POST', body: formData })
    const data = await res.json()
    if(!res.ok) throw new Error(data.message || 'No se pudo subir la foto')
    setFotoActual(data.data?.foto || '')
    setFotoFile(null)
    setFotoPreview('')
  }

  async function onSubmit(e: React.FormEvent){
    e.preventDefault(); setMsg(''); setOut(null)
    const payload = { nombre: String(nombre).trim(), apellido: String(apellido).trim(), dni: String(dni).trim(), edad: String(edad).trim(), numero: String(numero).trim(), posicion, email: email.trim(), password: password.trim() }
    try{
      const url = editingId ? '/api/jugadores/' + editingId : '/api/jugadores'
      const method = editingId ? 'PUT' : 'POST'
      const res = await fetch(url, { method, headers:{'Content-Type':'application/json'}, body: JSON.stringify(payload) })
      const data = await res.json()
      if(!res.ok) throw new Error(data.message || 'Error en el servidor')

      setPassword('')
      if(editingId) setEmailActual(data.data?.email || '')

      const savedId = editingId ?? data.data?.id
      if(savedId && fotoFile){
        await subirFoto(savedId)
      }

      setOut(data)
      if(!editingId){ setNombre(''); setApellido(''); setDni(''); setEdad(''); setNumero(''); setPosicion(''); setEmail(''); setFotoFile(null); setFotoPreview('') }
    }catch(err:any){ setMsg(err.message || String(err)) }
  }

  async function doDelete(){ if(!editingId) return; if(!confirm('Eliminar jugador #' + editingId + '?')) return; const res = await fetch('/api/jugadores/' + editingId, { method: 'DELETE' }); if(!res.ok){ const d = await res.json().catch(()=>({})); setMsg(d.message||'Error'); return } ; navigate('/jugadores') }

  return (
    <main className="container container--form">
      <Link to="/jugadores" className="volver"><Icono nombre="volver" /> Jugadores</Link>
      <h1 className="page-title">{editingId ? 'Editar jugador' : 'Nuevo jugador'}</h1>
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
          <div></div>
        </div>

        <div className="grid grid-2">
          <label className="form__label">
            <span className="label__title">Edad</span>
            <input className="input" name="edad" required value={edad} onChange={e=>setEdad(e.target.value)} />
          </label>
          <label className="form__label">
            <span className="label__title">Número</span>
            <input className="input" name="numero" required value={numero} onChange={e=>setNumero(e.target.value)} />
          </label>
        </div>

        <div className="grid grid-2">
          <label className="form__label">
            <span className="label__title">Posición</span>
            <SelectPosicion value={posicion} onChange={setPosicion} />
            {posicionVieja && !posicion && <span className="form__hint">Antes decía "{posicionVieja}". Elegí la que corresponda.</span>}
          </label>
          <div></div>
        </div>

        <div className="grid grid-2">
          <label className="form__label">
            <span className="label__title">Foto</span>
            <input className="input" type="file" accept="image/*" onChange={onFotoChange} />
          </label>
          <div className="foto-preview">
            {(fotoPreview || fotoActual) ? (
              <img src={fotoPreview || fotoActual} alt="Foto del jugador" />
            ) : (
              <span className="foto-preview__placeholder">Sin foto</span>
            )}
          </div>
        </div>

        {emailActual && !esAdmin ? (
          <p className="form__hint">Inicia sesión con {emailActual}. Solo un administrador puede cambiar el email o la contraseña.</p>
        ) : (
          <>
            <div className="grid grid-2">
              <label className="form__label">
                <span className="label__title">Email de la cuenta</span>
                <input className="input" type="email" name="email" autoComplete="off" required={Boolean(emailActual || password)} value={email} onChange={e=>setEmail(e.target.value)} />
              </label>
              <label className="form__label">
                <span className="label__title">{emailActual ? 'Contraseña nueva (vacía = no cambia)' : 'Contraseña inicial'}</span>
                <input className="input" type="password" name="password" autoComplete="new-password" minLength={6} required={!emailActual && Boolean(email)} value={password} onChange={e=>setPassword(e.target.value)} />
              </label>
            </div>
            {!emailActual && <p className="form__hint">{editingId ? 'Este jugador no tiene cuenta para iniciar sesión.' : 'La cuenta es opcional.'} Completá email y contraseña si querés crearle una.</p>}
          </>
        )}

        <div className="form__actions">
          <button className="btn btn--primary" type="submit">{editingId ? 'Guardar' : 'Crear'}</button>
          {editingId && <button type="button" className="btn btn--danger" onClick={doDelete}>Eliminar</button>}
          {editingId && <Link to={`/jugadores/ficha/${editingId}`} className="btn btn--suave">Ver ficha</Link>}
        </div>
      </form>

      {msg && <p className="form__error" role="alert">{msg}</p>}
      {out && (
        <p className="form__success" role="status">
          <Icono nombre="ok" /> {editingId ? 'Cambios guardados.' : 'Se creó correctamente.'} <Link to="/jugadores" className="enlace">Ver el listado</Link>
        </p>
      )}
    </main>
  )
}
