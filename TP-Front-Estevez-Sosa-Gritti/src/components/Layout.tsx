import React, { useEffect, useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { clearAuthToken } from '../auth'
import { useSession } from '../session'
import BotonTema from './BotonTema'
import Icono, { type NombreIcono } from './Icono'
import { Paisaje } from './Paisaje'

const SECCIONES: { to: string; texto: string; icono?: NombreIcono }[] = [
  { to: '/jugadores', texto: 'Jugadores', icono: 'jugadores' },
  { to: '/partidos', texto: 'Partidos', icono: 'partidos' },
  { to: '/plantilla', texto: 'Plantilla', icono: 'equipos' },
  { to: '/panel', texto: 'Panel' },
  { to: '/entrenamientos', texto: 'Entrenamientos' },
  { to: '/equipos', texto: 'Equipos' },
  { to: '/contratos', texto: 'Contratos' },
  { to: '/estadisticas-jugador', texto: 'Estadísticas' },
  { to: '/lesiones', texto: 'Lesiones' },
  { to: '/tipos-lesion', texto: 'Tipos de lesión' },
  { to: '/dts', texto: 'DTs' },
]
// En celular van a la barra inferior las que tienen ícono; el resto, al menú "Más"
const PRINCIPALES = SECCIONES.filter(s => s.icono)
const RESTO = SECCIONES.filter(s => !s.icono)

const ROLES = { admin: 'Admin', dt: 'DT', jugador: 'Jugador' }

export default function Layout({ children }: { children: React.ReactNode }){
  const { user } = useSession()
  const { pathname } = useLocation()
  const [abierto, setAbierto] = useState(false)

  useEffect(()=>{
    setAbierto(false)
    window.scrollTo(0, 0)
  }, [pathname])

  useEffect(()=>{
    if(!abierto) return
    const onKey = (e: KeyboardEvent) => { if(e.key === 'Escape') setAbierto(false) }
    document.addEventListener('keydown', onKey)
    return ()=> document.removeEventListener('keydown', onKey)
  }, [abierto])

  async function handleLogout() {
    await clearAuthToken()
    window.location.href = '/auth/login'
  }

  return (
    <div className={`app ${user ? 'app--con-barra' : ''}`}>
      <header className="app-header">
        <Link to="/" className="brand" aria-label="TeamTrack">
          <span className="brand__logo" aria-hidden="true" />
          <span className="brand__nombre">TeamTrack</span>
        </Link>
        {user && (
          <nav className="nav" aria-label="Secciones">
            {SECCIONES.map(s => <NavLink key={s.to} to={s.to} className="nav__link">{s.texto}</NavLink>)}
          </nav>
        )}
        <div className="cuenta">
          <BotonTema />
          {user && (
            <>
              <span className="chip" title={user.email}>{ROLES[user.rol]}</span>
              <button className="btn btn--icono btn--suave" onClick={handleLogout} aria-label="Cerrar sesión" title="Cerrar sesión"><Icono nombre="salir" /></button>
            </>
          )}
        </div>
      </header>

      {children}
      <Paisaje />

      {user && (
        <>
          {abierto && <div className="menu-fondo" onClick={()=>setAbierto(false)} />}
          {abierto && (
            <div className="menu-mas" id="menu-mas">
              {RESTO.map(s => <NavLink key={s.to} to={s.to} className="menu-mas__link">{s.texto}</NavLink>)}
              <div className="menu-mas__cuenta">
                <span>{user.email}</span>
                <button className="btn btn--suave" onClick={handleLogout}><Icono nombre="salir" /> Cerrar sesión</button>
              </div>
            </div>
          )}
          <nav className="barra" aria-label="Navegación">
            <NavLink to="/" end className="barra__link"><Icono nombre="inicio" />Inicio</NavLink>
            {PRINCIPALES.map(s => <NavLink key={s.to} to={s.to} className="barra__link"><Icono nombre={s.icono!} />{s.texto}</NavLink>)}
            <button className={`barra__link ${RESTO.some(s => pathname.startsWith(s.to)) ? 'active' : ''}`} aria-expanded={abierto} aria-controls="menu-mas" onClick={()=>setAbierto(a=>!a)}><Icono nombre="mas" />Más</button>
          </nav>
        </>
      )}
    </div>
  )
}
