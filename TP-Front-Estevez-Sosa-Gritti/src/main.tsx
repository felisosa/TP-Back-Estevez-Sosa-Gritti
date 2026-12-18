import React, { useState, useEffect } from 'react'
import ReactDOM from 'react-dom/client'
import { createBrowserRouter, RouterProvider, Link, Navigate, useLocation } from 'react-router-dom'
import LesionForm from './pages/LesionForm'
import LesionList from './pages/LesionList'
import TipoLesionForm from './pages/TipoLesionForm'
import TipoLesionList from './pages/TipoLesionList'
import JugadorForm from './pages/JugadorForm'
import JugadorList from './pages/JugadorList'
import JugadorFicha from './pages/JugadorFicha'
import EquipoForm from './pages/EquipoForm'
import EquipoList from './pages/EquipoList'
import EstadisticaJugadorForm from './pages/EstadisticaJugadorForm'
import EstadisticaJugadorList from './pages/EstadisticaJugadorList'
import PartidoForm from './pages/PartidoForm'
import PartidoList from './pages/PartidoList'
import DtForm from './pages/DtForm'
import DtList from './pages/DtList'
import ContratoForm from './pages/ContratoForm'
import ContratoList from './pages/ContratoList'
import UsuarioRegisterForm from './pages/UsuarioRegisterForm'
import UsuarioLoginForm from './pages/UsuarioLoginForm'
import { getSession, clearAuthToken, type Rol, type SessionUser } from './auth'
import { SessionContext, useSession } from './session'
import './styles/global.scss'

function Layout({ authenticated }: { authenticated: boolean }){
  const { puedeEditar, esAdmin } = useSession()
  const [open, setOpen] = useState(false)
  const location = useLocation()

  useEffect(()=>{
    setOpen(false)
  }, [location.pathname])

  async function handleLogout() {
    await clearAuthToken()
    window.location.href = '/auth/login'
  }

  // quien puede cargar datos entra directo a los formularios; el jugador, a los listados
  const menu = puedeEditar
    ? [
        { to: '/lesiones/nueva', texto: 'Nueva Lesión' },
        { to: '/tipos-lesion/nuevo', texto: 'Nuevo Tipo de Lesión' },
        { to: '/jugadores/nuevo', texto: 'Nuevo Jugador' },
        { to: '/equipos/nuevo', texto: 'Nuevo Equipo' },
        { to: '/estadisticas-jugador/nuevo', texto: 'Nueva Estadística' },
        { to: '/partidos/nuevo', texto: 'Nuevo Partido' },
        esAdmin ? { to: '/dts/nuevo', texto: 'Nuevo DT' } : { to: '/dts', texto: 'DTs' },
        { to: '/contratos/nuevo', texto: 'Nuevo Contrato' },
      ]
    : [
        { to: '/lesiones', texto: 'Lesiones' },
        { to: '/tipos-lesion', texto: 'Tipos de Lesión' },
        { to: '/jugadores', texto: 'Jugadores' },
        { to: '/equipos', texto: 'Equipos' },
        { to: '/estadisticas-jugador', texto: 'Estadísticas' },
        { to: '/partidos', texto: 'Partidos' },
        { to: '/dts', texto: 'DTs' },
        { to: '/contratos', texto: 'Contratos' },
      ]

  const NavLinks = authenticated
    ? (
      <>
        {menu.map(m => (
          <Link key={m.to} to={m.to} className="nav__link" onClick={()=>setOpen(false)}>{m.texto}</Link>
        ))}
        <button
          className="nav__link"
          onClick={() => {
            handleLogout()
            setOpen(false)
          }}
          style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '0.5rem 0.75rem' }}
        >
          Cerrar sesión
        </button>
      </>
    )
    : (
      <>
        <Link to="/auth/register" className="nav__link" onClick={()=>setOpen(false)}>Registro</Link>
        <Link to="/auth/login" className="nav__link" onClick={()=>setOpen(false)}>Login</Link>
      </>
    )

  return (
    <header className="app-header">
      <div className="app-header__inner">
        {/* hamburger - visible on small screens */}
        <button className="hamburger" aria-label="Abrir menú" aria-expanded={open} onClick={()=>setOpen(s=>!s)}>☰</button>

        <Link to="/" className="brand" aria-label="Ir al inicio">
          <img src="/img/teamtrack-logo-sm.png" alt="TeamTrack" className="brand__logo" />
          <span className="brand__text">TeamTrack</span>
        </Link>

        <nav className="nav">
          {NavLinks}
        </nav>

        {/* mobile dropdown that appears when hamburger is toggled */}
        <div className={`mobile-nav ${open ? 'open' : ''}`} role="dialog" aria-modal="false">
          {NavLinks}
        </div>
      </div>
    </header>
  )
}

function Home() {
  return (
    <main className="app-main">
      <div className="hero">
        <img src="/img/teamtrack-logo.png" alt="TeamTrack" className="hero__logo" />
      </div>
    </main>
  )
}

/*login y registro */
function ProtectedShell({ children, roles }: { children: React.ReactNode; roles?: Rol[] }) {
  // undefined = todavía no respondió el back; null = sin sesión
  const [user, setUser] = useState<SessionUser | null | undefined>(undefined)

  useEffect(() => {
    let mounted = true
    getSession().then((sessionUser) => {
      if (mounted) setUser(sessionUser)
    })
    return () => {
      mounted = false
    }
  }, [])

  if (user === undefined) {
    return null
  }

  if (!user) {
    return <Navigate to="/auth/login" replace />
  }

  if (roles && !roles.includes(user.rol)) {
    return <Navigate to="/" replace />
  }

  return (
    <SessionContext.Provider value={user}>
      <Layout authenticated={true} />
      {children}
    </SessionContext.Provider>
  )
}

function PublicShell({ children }: { children: React.ReactNode }) {
  const [authenticated, setAuthenticated] = useState<boolean | null>(null)

  useEffect(() => {
    let mounted = true
    getSession().then((sessionUser) => {
      if (mounted) setAuthenticated(sessionUser !== null)
    })
    return () => {
      mounted = false
    }
  }, [])

  if (authenticated === null) {
    return null
  }

  if (authenticated) {
    return <Navigate to="/" replace />
  }

  return (
    <>
      <Layout authenticated={false} />
      {children}
    </>
  )
}

/* ------------------------------------------------------------------------- */

const EDITORES: Rol[] = ['dt', 'admin']
const SOLO_ADMIN: Rol[] = ['admin']

const router = createBrowserRouter([
  { path: '/', element: <ProtectedShell><Home/></ProtectedShell> },
  { path: '/lesiones', element: <ProtectedShell><LesionList/></ProtectedShell> },
  { path: '/lesiones/nueva', element: <ProtectedShell roles={EDITORES}><LesionForm/></ProtectedShell> },
  { path: '/lesiones/editar/:id', element: <ProtectedShell roles={EDITORES}><LesionForm/></ProtectedShell> },

  { path: '/tipos-lesion', element: <ProtectedShell><TipoLesionList/></ProtectedShell> },
  { path: '/tipos-lesion/nuevo', element: <ProtectedShell roles={EDITORES}><TipoLesionForm/></ProtectedShell> },
  { path: '/tipos-lesion/editar/:id', element: <ProtectedShell roles={EDITORES}><TipoLesionForm/></ProtectedShell> },

  { path: '/jugadores', element: <ProtectedShell><JugadorList/></ProtectedShell> },
  { path: '/jugadores/nuevo', element: <ProtectedShell roles={EDITORES}><JugadorForm/></ProtectedShell> },
  { path: '/jugadores/editar/:id', element: <ProtectedShell roles={EDITORES}><JugadorForm/></ProtectedShell> },
  { path: '/jugadores/ficha/:id', element: <ProtectedShell><JugadorFicha/></ProtectedShell> },

  { path: '/equipos', element: <ProtectedShell><EquipoList/></ProtectedShell> },
  { path: '/equipos/nuevo', element: <ProtectedShell roles={EDITORES}><EquipoForm/></ProtectedShell> },
  { path: '/equipos/editar/:id', element: <ProtectedShell roles={EDITORES}><EquipoForm/></ProtectedShell> },

  { path: '/estadisticas-jugador', element: <ProtectedShell><EstadisticaJugadorList/></ProtectedShell> },
  { path: '/estadisticas-jugador/nuevo', element: <ProtectedShell roles={EDITORES}><EstadisticaJugadorForm/></ProtectedShell> },
  { path: '/estadisticas-jugador/editar/:id', element: <ProtectedShell roles={EDITORES}><EstadisticaJugadorForm/></ProtectedShell> },

  { path: '/partidos', element: <ProtectedShell><PartidoList/></ProtectedShell> },
  { path: '/partidos/nuevo', element: <ProtectedShell roles={EDITORES}><PartidoForm/></ProtectedShell> },
  { path: '/partidos/editar/:id', element: <ProtectedShell roles={EDITORES}><PartidoForm/></ProtectedShell> },

  { path: '/dts', element: <ProtectedShell><DtList/></ProtectedShell> },
  { path: '/dts/nuevo', element: <ProtectedShell roles={SOLO_ADMIN}><DtForm/></ProtectedShell> },
  { path: '/dts/editar/:id', element: <ProtectedShell roles={SOLO_ADMIN}><DtForm/></ProtectedShell> },

  { path: '/contratos', element: <ProtectedShell><ContratoList/></ProtectedShell> },
  { path: '/contratos/nuevo', element: <ProtectedShell roles={EDITORES}><ContratoForm/></ProtectedShell> },
  { path: '/contratos/editar/:id', element: <ProtectedShell roles={EDITORES}><ContratoForm/></ProtectedShell> },

  { path: '/auth/register', element: <PublicShell><UsuarioRegisterForm/></PublicShell> },
  { path: '/auth/login', element: <PublicShell><UsuarioLoginForm/></PublicShell> },
])

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <RouterProvider router={router} />
  </React.StrictMode>
)
