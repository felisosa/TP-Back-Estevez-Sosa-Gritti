import { Request } from 'express'
import { orm } from './db/orm.js'
import { Usuario } from '../usuario/usuario.entity.js'

// Lo que comparten jugadores y DTs para manejar su cuenta de login.
export const PASSWORD_MIN = 6

// Va aparte de sanitizedInput porque no son campos del jugador ni del DT.
export function leerCuenta(req: Request) {
  const email = typeof req.body.email === 'string' ? req.body.email.trim() : ''
  const password = typeof req.body.password === 'string' ? req.body.password.trim() : ''
  return { email, password }
}

export async function emailEnUso(email: string, exceptoUsuarioId?: number): Promise<boolean> {
  const usuario = await orm.em.findOne(Usuario, { email })
  return usuario !== null && usuario.id !== exceptoUsuarioId
}
