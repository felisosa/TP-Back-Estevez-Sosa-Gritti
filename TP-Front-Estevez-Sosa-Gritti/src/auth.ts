export type Rol = 'jugador' | 'dt' | 'admin'
export type SessionUser = { id: number; email: string; rol: Rol; jugadorId?: number }

export async function getSession(): Promise<SessionUser | null> {
  try {
    const res = await fetch('/api/auth/session', {
      method: 'GET',
      credentials: 'include',
    })
    if (!res.ok) return null
    const data = await res.json()
    return data.user ?? null
  } catch {
    return null
  }
}

export async function clearAuthToken(): Promise<void> {
  try {
    await fetch('/api/auth/logout', {
      method: 'POST',
      credentials: 'include',
    })
  } catch {
    // no-op: if backend is down, redirect still happens from caller
  }
}
