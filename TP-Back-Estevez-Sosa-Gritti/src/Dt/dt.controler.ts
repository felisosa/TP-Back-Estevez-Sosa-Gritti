import { Request, Response, NextFunction } from "express"
import { Dt } from "./dt.entity.js"
import { orm } from "../shared/db/orm.js";
import { wrap } from "@mikro-orm/core";
import bcrypt from "bcryptjs";
import { Contrato } from "../contrato/contrato.entity.js";
import { Usuario, Rol } from "../usuario/usuario.entity.js";
import { describirAsociados } from "../shared/asociados.js";
import { sinDni } from "../shared/sinDni.js";

const em = orm.em

const PASSWORD_MIN = 6

// Datos de la cuenta de login del DT. Van aparte de sanitizedInput porque no son campos de Dt.
function leerCuenta(req: Request) {
    const email = typeof req.body.email === 'string' ? req.body.email.trim() : ''
    const password = typeof req.body.password === 'string' ? req.body.password.trim() : ''
    return { email, password }
}

async function emailEnUso(email: string, exceptoUsuarioId?: number): Promise<boolean> {
    const usuario = await em.findOne(Usuario, { email })
    return usuario !== null && usuario.id !== exceptoUsuarioId
}

function responderError(res: Response, error: any): void {
    if (error?.code === 'ER_DUP_ENTRY') {
        res.status(409).json({ message: 'Ya existe un DT con ese DNI o una cuenta con ese email' })
        return
    }
    res.status(500).json({ message: 'Error interno del servidor', error: error.message })
}

function sanitizeDtInput(req: Request, res: Response, next: NextFunction){
    req.body.sanitizedInput={
        nombre: req.body.nombre,
        apellido: req.body.apellido,
        dni: req.body.dni,
        edad: req.body.edad,
    }

    Object.keys(req.body.sanitizedInput).
    forEach((key)=> {
        if(req.body.sanitizedInput[key]===undefined){delete req.body.sanitizedInput[key]}
    })
    next()

}

async function findAll(req:Request, res:Response): Promise<void> {
    try {
        const dts = await em.find(Dt, {})
        if (req.user?.rol === 'admin') {
            // solo el admin ve qué cuenta tiene cada DT
            const usuarios = await em.find(Usuario, { dt: { $ne: null } })
            const emailPorDt = new Map(usuarios.map(u => [u.dt?.id, u.email]))
            const data = dts.map(dt => ({ ...wrap(dt).toObject(), email: emailPorDt.get(dt.id) ?? null }))
            res.status(200).json({message: 'Directores tecnicos', data})
            return
        }
        res.status(200).json({message: 'Directores tecnicos', data: req.user?.rol === 'jugador' ? dts.map(sinDni) : dts})
    } catch (error:any) {
        res.status(500).json({message: error.message})
    }
}
async function findOne(req:Request,res:Response): Promise<void> {
    try {
        const id = Number.parseInt(req.params.id)
        const dt = await em.findOneOrFail(Dt, {id})
        if (req.user?.rol === 'admin') {
            const usuario = await em.findOne(Usuario, { dt: id })
            res.status(200).json({message: 'Director tecnico encontrado', data: { ...wrap(dt).toObject(), email: usuario?.email ?? null }})
            return
        }
        res.status(200).json({message: 'Director tecnico encontrado', data: req.user?.rol === 'jugador' ? sinDni(dt) : dt})
    } catch (error:any) {
        if (error.name==='NotFoundError'){
            res.status(404).json({message: 'Director tecnico no encontrado'});
            return;
        }
        res.status(500).json({message: 'Error interno del servidor', error: error.message});
    }
}

// Crea el perfil y la cuenta de login juntos: un solo flush es una sola transacción,
// así que si falla uno no queda guardado el otro.
async function add(req:Request, res:Response): Promise<void> {
  try {
        const { email, password } = leerCuenta(req)
        if (!email || password.length < PASSWORD_MIN) {
            res.status(400).json({ message: `Para dar de alta un DT se requiere email y una contraseña de al menos ${PASSWORD_MIN} caracteres` })
            return
        }
        if (await emailEnUso(email)) {
            res.status(409).json({ message: 'Ya existe un usuario con ese email' })
            return
        }
        const dt = em.create(Dt, req.body.sanitizedInput)
        em.create(Usuario, { email, password: await bcrypt.hash(password, 10), rol: Rol.DT, dt })
        await em.flush()
        res.status(201).json({message: 'Director tecnico creado', data: { ...wrap(dt).toObject(), email }})
    } catch (error:any) {
        responderError(res, error)
    }
}

// Además de los datos del DT, permite cambiar su email o contraseña,
// o crearle la cuenta si se había cargado sin una.
async function update (req:Request, res:Response): Promise<void> {
    try {
        const id = Number.parseInt(req.params.id);
        const dt = await em.findOne(Dt, { id });
        if (!dt) {
            res.status(404).json({ message: 'Director tecnico no encontrado' });
            return;
        }

        const { email, password } = leerCuenta(req)
        const usuario = await em.findOne(Usuario, { dt: id })
        if (password && password.length < PASSWORD_MIN) {
            res.status(400).json({ message: `La contraseña debe tener al menos ${PASSWORD_MIN} caracteres` })
            return
        }
        if (!usuario && Boolean(email) !== Boolean(password)) {
            res.status(400).json({ message: 'Para crearle una cuenta a este DT se requieren email y contraseña' })
            return
        }
        if (email && await emailEnUso(email, usuario?.id)) {
            res.status(409).json({ message: 'Ya existe un usuario con ese email' })
            return
        }

        em.assign(dt, req.body.sanitizedInput);
        if (usuario) {
            if (email) usuario.email = email
            if (password) usuario.password = await bcrypt.hash(password, 10)
        } else if (email && password) {
            em.create(Usuario, { email, password: await bcrypt.hash(password, 10), rol: Rol.DT, dt })
        }
        await em.flush();
        res.status(200).json({ message: 'Director tecnico actualizado', data: { ...wrap(dt).toObject(), email: email || (usuario?.email ?? null) } });
    } catch (error:any) {
        responderError(res, error)
    }
}

// Borra también la cuenta: si quedara, sería un usuario sin perfil pero con permisos de DT.
async function remove(req:Request, res:Response): Promise<void> {
    try {
        const id = Number.parseInt(req.params.id)
        const dt = await em.findOne(Dt, { id })
        if (!dt) {
            res.status(404).json({ message: 'Director tecnico no encontrado' })
            return;
        }
        const asociados = describirAsociados([
            { cantidad: await em.count(Contrato, { dt: id }), singular: 'contrato', plural: 'contratos' },
        ])
        if (asociados) {
            res.status(409).json({ message: `No se puede eliminar este DT porque tiene ${asociados}` })
            return
        }
        const usuario = await em.findOne(Usuario, { dt: id })
        if (usuario) em.remove(usuario)
        em.remove(dt)
        await em.flush()
        res.status(200).json({ message: 'Director tecnico eliminado' })
    } catch (error:any) {
        responderError(res, error)
    }
}

export { sanitizeDtInput, findAll, findOne, add, update, remove }
