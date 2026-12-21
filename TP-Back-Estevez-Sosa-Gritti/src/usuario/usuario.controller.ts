import { Request, Response } from 'express'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import { orm } from '../shared/db/orm.js'
import { Usuario, Rol } from './usuario.entity.js'
import { Jugador } from '../jugador/jugador.entity.js'
import { MENSAJE_POSICION, normalizarPosicion } from '../jugador/posiciones.js'
import { usuarioRepository } from './usuario.repository.js'
import { JWT_SECRET } from '../config.js'
import { readAuthTokenFromCookies, type JwtPayload } from '../shared/middleware/auth.middleware.js'

// El token y la cookie vencen juntos: si la cookie dura menos, la sesión se corta antes de tiempo.
const DURACION_SESION_SEGUNDOS = 8 * 60 * 60

function iniciarSesion(res: Response, payload: JwtPayload): void {
  const token = jwt.sign(payload, JWT_SECRET, { expiresIn: DURACION_SESION_SEGUNDOS })

  res.cookie('auth_token', token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    maxAge: DURACION_SESION_SEGUNDOS * 1000,
  })
}

export async function register(req: Request, res: Response): Promise<void> {
  const { email, password, rol, nombre, apellido, dni, edad, numero } = req.body

  // El registro público solo crea jugadores: los DT los da de alta un admin (POST /api/dts)
  // y los admin se crean con el comando `pnpm crear-admin`.
  if (rol !== undefined && rol !== Rol.JUGADOR) {
    res.status(403).json({ message: 'El registro es solo para jugadores. Las cuentas de DT las crea un administrador.' })
    return
  }

  // Validaciones básicas
  if (!email || !password || !nombre || !apellido || !dni || !edad || !numero || !req.body.posicion) {
    res.status(400).json({ message: 'Faltan campos obligatorios: email, password, nombre, apellido, dni, edad, numero, posicion' })
    return
  }
  const posicion = normalizarPosicion(req.body.posicion)
  if (!posicion) {
    res.status(400).json({ message: MENSAJE_POSICION })
    return
  }

  const existe = await usuarioRepository.findByEmail(email)
  if (existe) {
    res.status(409).json({ message: 'Ya existe un usuario con ese email' })
    return
  }

  try {
    const fork = orm.em.fork()
    const hashedPassword = await bcrypt.hash(password, 10)

    const jugador = fork.create(Jugador, { nombre, apellido, dni, edad, numero, posicion })

    // Crear el usuario vinculado al perfil
    const usuario = fork.create(Usuario, {
      email,
      password: hashedPassword,
      rol: Rol.JUGADOR,
      jugador,
    })

    await fork.persistAndFlush(usuario)

    iniciarSesion(res, { id: usuario.id!, email: usuario.email, rol: usuario.rol, jugadorId: jugador.id })

    res.status(201).json({
      message: 'Usuario registrado correctamente',
      data: {
        id: usuario.id,
        email: usuario.email,
        rol: usuario.rol,
        perfil: jugador,
      },
    })
    return
  } catch (error: any) {
    // DNI duplicado u otro constraint de la BD
    if (error?.code === 'ER_DUP_ENTRY') {
      res.status(409).json({ message: 'Ya hay un jugador cargado con ese DNI. Si sos vos, pedile a tu DT o al administrador que te cree la cuenta.' })
      return
    }
    res.status(500).json({ message: 'Error al registrar usuario', error })
    return
  }
}

export async function login(req: Request, res: Response): Promise<void> {
  const { email, password } = req.body

  if (!email || !password) {
    res.status(400).json({ message: 'email y password son requeridos' })
    return
  }

  try {
    // Traemos el usuario con su perfil incluido
    const usuario = await orm.em.fork().findOne(
      Usuario,
      { email },
      { populate: ['jugador', 'dt'] }
    )

    if (!usuario) {
      res.status(401).json({ message: 'Credenciales inválidas' })
      return
    }

    const passwordValida = await bcrypt.compare(password, usuario.password)
    if (!passwordValida) {
      res.status(401).json({ message: 'Credenciales inválidas' })
      return
    }

    iniciarSesion(res, { id: usuario.id!, email: usuario.email, rol: usuario.rol, jugadorId: usuario.jugador?.id, dtId: usuario.dt?.id })

    res.status(200).json({
      message: 'Login exitoso',
      rol: usuario.rol,
      perfil: usuario.jugador ?? usuario.dt ?? null,
    })
    return
  } catch (error) {
    res.status(500).json({ message: 'Error al iniciar sesión', error })
    return
  }
}

export async function logout(req: Request, res: Response): Promise<void> {
  res.clearCookie('auth_token', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    path: '/',
  })

  res.status(200).json({ message: 'Logout exitoso' })
}

export async function session(req: Request, res: Response): Promise<void> {
  const token = readAuthTokenFromCookies(req)

  if (!token) {
    res.status(401).json({ authenticated: false })
    return
  }

  try {
    const payload = jwt.verify(token, JWT_SECRET) as {
      id: number
      email: string
      rol: string
      jugadorId?: number
    }

    res.status(200).json({
      authenticated: true,
      user: {
        id: payload.id,
        email: payload.email,
        rol: payload.rol,
        jugadorId: payload.jugadorId,
      },
    })
    return
  } catch {
    res.status(401).json({ authenticated: false })
    return
  }
}