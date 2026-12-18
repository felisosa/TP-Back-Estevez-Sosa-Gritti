import React, { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import '../styles/auth.scss'

export default function UsuarioLoginForm() {
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')

  const [msg, setMsg] = useState('')

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    setMsg('')

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: String(email).trim(),
          password: String(password).trim(),
        }),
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
      <div className="tarjeta auth__tarjeta">
      <h1 className="page-title">Iniciar sesión</h1>

      <form onSubmit={onSubmit} className="form">
        <div className="grid">
          <label className="form__label">
            <span className="label__title">Email</span>
            <input className="input" type="email" autoComplete="username" required value={email} onChange={e => setEmail(e.target.value)} />
          </label>
          <label className="form__label">
            <span className="label__title">Contraseña</span>
            <input className="input" type="password" autoComplete="current-password" required value={password} onChange={e => setPassword(e.target.value)} />
          </label>
        </div>

        <div className="form__actions">
          <button className="btn btn--primary" type="submit">Ingresar</button>
          <Link to="/auth/register" className="btn btn--suave">Crear cuenta de jugador</Link>
        </div>
      </form>

      {msg && <p className="form__error" role="alert">{msg}</p>}

      </div>
    </main>
  )
}
