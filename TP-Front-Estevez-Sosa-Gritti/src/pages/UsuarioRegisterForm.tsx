import React, { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import '../styles/auth.scss'

export default function UsuarioRegisterForm() {
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [nombre, setNombre] = useState('')
  const [apellido, setApellido] = useState('')
  const [dni, setDni] = useState('')
  const [edad, setEdad] = useState('')
  const [numero, setNumero] = useState('')
  const [posicion, setPosicion] = useState('')

  const [msg, setMsg] = useState('')

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    setMsg('')

    const payload = {
      email: String(email).trim(),
      password: String(password).trim(),
      nombre: String(nombre).trim(),
      apellido: String(apellido).trim(),
      dni: String(dni).trim(),
      edad: Number(edad),
      numero: Number(numero),
      posicion: String(posicion).trim(),
    }

    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })

      const data = await res.json()
      if (!res.ok) throw new Error(data.message || 'Error en el servidor')

      // La cookie httpOnly fue seteada automáticamente por el servidor
      navigate('/', { replace: true })
    } catch (err: any) {
      setMsg(err.message || String(err))
    }
  }

  return (
    <main className="container auth">
      <div className="tarjeta auth__tarjeta auth__tarjeta--ancha">
      <h1 className="page-title">Crear cuenta de jugador</h1>
      <p className="form__hint">¿Sos director técnico? Tu cuenta la crea el administrador.</p>

      <form onSubmit={onSubmit} className="form">
        <div className="grid grid-2">
          <label className="form__label">
            <span className="label__title">Email</span>
            <input className="input" type="email" autoComplete="username" required value={email} onChange={e => setEmail(e.target.value)} />
          </label>
          <label className="form__label">
            <span className="label__title">Contraseña</span>
            <input className="input" type="password" autoComplete="new-password" required minLength={6} value={password} onChange={e => setPassword(e.target.value)} />
          </label>
        </div>

        <div className="grid grid-2">
          <label className="form__label">
            <span className="label__title">Nombre</span>
            <input className="input" required value={nombre} onChange={e => setNombre(e.target.value)} />
          </label>
          <label className="form__label">
            <span className="label__title">Apellido</span>
            <input className="input" required value={apellido} onChange={e => setApellido(e.target.value)} />
          </label>
        </div>

        <div className="grid grid-2">
          <label className="form__label">
            <span className="label__title">DNI</span>
            <input className="input" required value={dni} onChange={e => setDni(e.target.value)} />
          </label>
          <label className="form__label">
            <span className="label__title">Edad</span>
            <input className="input" type="number" min={1} required value={edad} onChange={e => setEdad(e.target.value)} />
          </label>
        </div>

        <div className="grid grid-2">
          <label className="form__label">
            <span className="label__title">Número</span>
            <input className="input" type="number" min={1} required value={numero} onChange={e => setNumero(e.target.value)} />
          </label>
          <label className="form__label">
            <span className="label__title">Posición</span>
            <input className="input" required value={posicion} onChange={e => setPosicion(e.target.value)} />
          </label>
        </div>

        <div className="form__actions">
          <button className="btn btn--primary" type="submit">Crear cuenta</button>
          <Link to="/auth/login" className="btn btn--suave">Ya tengo cuenta</Link>
        </div>
      </form>

      {msg && <p className="form__error" role="alert">{msg}</p>}

      </div>
    </main>
  )
}
