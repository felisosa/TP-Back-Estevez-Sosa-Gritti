import React, { useState, useEffect } from 'react'
import ReactDOM from 'react-dom/client'
import { createBrowserRouter, RouterProvider, Navigate } from 'react-router-dom'
// va primero para que los estilos de cada pantalla puedan ajustar los generales
import './styles/global.scss'
import Layout from './components/Layout'
import Home from './pages/Home'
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
import EntrenamientoForm from './pages/EntrenamientoForm'
import EntrenamientoList from './pages/EntrenamientoList'
import AsistenciaForm from './pages/AsistenciaForm'
import Panel from './pages/Panel'
import Plantilla from './pages/Plantilla'
import ResultadoForm from './pages/ResultadoForm'
import DtForm from './pages/DtForm'
import DtList from './pages/DtList'
import ContratoForm from './pages/ContratoForm'
import ContratoList from './pages/ContratoList'
import UsuarioRegisterForm from './pages/UsuarioRegisterForm'
import UsuarioLoginForm from './pages/UsuarioLoginForm'
import { getSession, type Rol, type SessionUser } from './auth'
import { SessionContext } from './session'
import { pintarNavegador } from './tema'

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
      <Layout>{children}</Layout>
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

  return <Layout>{children}</Layout>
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

  { path: '/partidos/resultado/:id', element: <ProtectedShell roles={EDITORES}><ResultadoForm/></ProtectedShell> },

  { path: '/entrenamientos', element: <ProtectedShell><EntrenamientoList/></ProtectedShell> },
  { path: '/entrenamientos/nuevo', element: <ProtectedShell roles={EDITORES}><EntrenamientoForm/></ProtectedShell> },
  { path: '/entrenamientos/editar/:id', element: <ProtectedShell roles={EDITORES}><EntrenamientoForm/></ProtectedShell> },
  { path: '/entrenamientos/asistencia/:id', element: <ProtectedShell roles={EDITORES}><AsistenciaForm/></ProtectedShell> },

  { path: '/plantilla/:id?', element: <ProtectedShell><Plantilla/></ProtectedShell> },

  { path: '/panel/:id?', element: <ProtectedShell><Panel/></ProtectedShell> },

  { path: '/dts', element: <ProtectedShell><DtList/></ProtectedShell> },
  { path: '/dts/nuevo', element: <ProtectedShell roles={SOLO_ADMIN}><DtForm/></ProtectedShell> },
  { path: '/dts/editar/:id', element: <ProtectedShell roles={SOLO_ADMIN}><DtForm/></ProtectedShell> },

  { path: '/contratos', element: <ProtectedShell><ContratoList/></ProtectedShell> },
  { path: '/contratos/nuevo', element: <ProtectedShell roles={EDITORES}><ContratoForm/></ProtectedShell> },
  { path: '/contratos/editar/:id', element: <ProtectedShell roles={EDITORES}><ContratoForm/></ProtectedShell> },

  { path: '/auth/register', element: <PublicShell><UsuarioRegisterForm/></PublicShell> },
  { path: '/auth/login', element: <PublicShell><UsuarioLoginForm/></PublicShell> },
])

pintarNavegador()

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <RouterProvider router={router} />
  </React.StrictMode>
)
