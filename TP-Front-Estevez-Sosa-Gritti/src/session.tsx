import { createContext, useContext } from 'react'
import type { SessionUser } from './auth'

// La completa ProtectedShell con la sesión que devuelve /api/auth/session.
// Solo sirve para decidir qué mostrar: los permisos reales los controla el back.
export const SessionContext = createContext<SessionUser | null>(null)

export function useSession() {
  const user = useContext(SessionContext)
  const esAdmin = user?.rol === 'admin'
  return {
    user,
    esAdmin,
    puedeEditar: esAdmin || user?.rol === 'dt',
  }
}
