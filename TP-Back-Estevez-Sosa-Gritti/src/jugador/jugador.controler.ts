import { Request, Response, NextFunction } from "express"
import { orm } from "../shared/db/orm.js";
import { Jugador } from "./jugador.entity.js";
import { EstadisticaJugador } from "./estadisticaJugador.entity.js";
import { Contrato } from "../contrato/contrato.entity.js";
import { Lesion } from "../lesion/lesion.entity.js";
import { Rol, Usuario } from "../usuario/usuario.entity.js";
import { Tarjeta } from "../tarjeta/tarjeta.entity.js";
import { Participacion } from "../resultado/participacion.entity.js";
import { resumirRendimiento } from "../resultado/rendimiento.js";
import { porFecha } from "../plantilla/disponibilidad.js";
import { Asistencia } from "../entrenamiento/asistencia.entity.js";
import { describirAsociados } from "../shared/asociados.js";
import { sinDni } from "../shared/sinDni.js";
import { PASSWORD_MIN, emailEnUso, leerCuenta } from "../shared/cuenta.js";
import { wrap } from "@mikro-orm/core";
import bcrypt from "bcryptjs";
import { MENSAJE_POSICION, normalizarPosicion } from "./posiciones.js";
import multer from "multer"
import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"

const em= orm.em

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const UPLOAD_DIR = path.join(__dirname, '..', '..', 'public', 'uploads', 'jugadores')
fs.mkdirSync(UPLOAD_DIR, { recursive: true })

const storage = multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, UPLOAD_DIR),
    filename: (req, file, cb) => {
        const ext = path.extname(file.originalname).toLowerCase()
        cb(null, `jugador-${req.params.id}-${Date.now()}${ext}`)
    },
})

const fotoUpload = multer({
    storage,
    limits: { fileSize: 5 * 1024 * 1024 },
    fileFilter: (_req, file, cb) => {
        if (!file.mimetype.startsWith('image/')) {
            cb(new Error('El archivo debe ser una imagen'))
            return
        }
        cb(null, true)
    },
})

function sanitizeJugadorInput(req: Request, res: Response, next: NextFunction) {
    // al editar se puede no mandar la posición; al crear es obligatoria
    const posicion = normalizarPosicion(req.body.posicion)
    if (!posicion && (req.method === 'POST' || req.body.posicion !== undefined)) {
        res.status(400).json({ message: MENSAJE_POSICION })
        return
    }
    // Map only allowed fields
    req.body.sanitizedInput = {
        nombre: req.body.nombre,
        apellido: req.body.apellido,
        dni: req.body.dni,
        edad: req.body.edad,
        numero: req.body.numero,
        posicion,
    };
    Object.keys(req.body.sanitizedInput).forEach((k) => {
        if (req.body.sanitizedInput[k] === undefined) delete req.body.sanitizedInput[k];
    });
    next();
}

function responderError(res: Response, error: any): void {
    if (error?.code === 'ER_DUP_ENTRY') {
        res.status(409).json({ message: 'Ya existe un jugador con ese DNI o una cuenta con ese email' })
        return
    }
    res.status(500).json({ message: 'Error interno del servidor', error: error.message })
}

async function findAll(req:Request, res:Response): Promise<void> {
    try {
        // Allow optional filtering by posicion via query string: /api/jugadores?posicion=DELANTERO
        const { posicion } = req.query;
        const where: any = {};
        if (posicion) {
            // use exact match; caller can provide the exact posicion value
            where.posicion = String(posicion);
        }
        const jugadores = await em.find(Jugador, where)
        if (req.user?.rol === 'jugador') {
            // un jugador no ve el DNI ni la cuenta de los demás
            const data = jugadores.map(j => j.id === req.user?.jugadorId ? j : sinDni(j))
            res.status(200).json({message: 'Jugadores', data})
            return
        }
        const usuarios = await em.find(Usuario, { jugador: { $ne: null } })
        const emailPorJugador = new Map(usuarios.map(u => [u.jugador?.id, u.email]))
        const data = jugadores.map(j => ({ ...wrap(j).toObject(), email: emailPorJugador.get(j.id) ?? null }))
        res.status(200).json({message: 'Jugadores', data})
    } catch (error:any) {
        res.status(500).json({message: error.message})
    }
}

async function findOne(req:Request,res:Response): Promise<void> {
    try {
        const id = Number.parseInt(req.params.id)
        const jugador = await em.findOneOrFail(Jugador, {id})
        if (req.user?.rol === 'jugador') {
            res.status(200).json({message: 'Jugador encontrado', data: jugador.id === req.user.jugadorId ? jugador : sinDni(jugador)})
            return
        }
        const usuario = await em.findOne(Usuario, { jugador: id })
        res.status(200).json({message: 'Jugador encontrado', data: { ...wrap(jugador).toObject(), email: usuario?.email ?? null }})
    } catch (error:any) {
        if (error.name==='NotFoundError'){
            res.status(404).json({message: 'Jugador no encontrado'});
            return;
        }
        res.status(500).json({message: 'Error interno del servidor', error: error.message});
    }
}

// Cuántas notas se mandan para el gráfico de la ficha
const NOTAS_EN_FICHA = 10

// Notas que le puso el DT y cómo viene. Un jugador ve solo las suyas.
async function rendimiento(req: Request, res: Response): Promise<void> {
    try {
        const id = Number(req.params.id) || 0
        if (req.user?.rol === 'jugador' && req.user.jugadorId !== id) {
            res.status(403).json({ message: 'Solo podés ver tu propio rendimiento' })
            return
        }
        if (!(await em.findOne(Jugador, { id }))) {
            res.status(404).json({ message: 'Jugador no encontrado' })
            return
        }
        const puntuadas = await em.find(Participacion, { jugador: id, nota: { $ne: null } }, { populate: ['partido.equipo'] })
        const partidos = puntuadas
            .sort((a, b) => porFecha(a.partido, b.partido))
            .map(({ partido: p, nota, entra, sale }) => ({
                id: p.id, fecha: p.fecha, rival: p.rival, equipo: p.equipo.nombre, golesFavor: p.golesFavor, golesContra: p.golesContra,
                minutos: (sale ?? p.duracion ?? 90) - entra, nota: nota!,
            }))
        res.status(200).json({
            message: 'Rendimiento del jugador',
            data: { resumen: resumirRendimiento(partidos), partidos: partidos.slice(-NOTAS_EN_FICHA) },
        })
    } catch (error: any) {
        res.status(500).json({ message: 'Error interno del servidor', error: error.message })
    }
}

// Al crear una cuenta hacen falta los dos datos. Devuelve el mensaje de error, o null si está bien.
async function validarCuentaNueva(email: string, password: string): Promise<{ status: number; message: string } | null> {
    if (!email || password.length < PASSWORD_MIN) {
        return { status: 400, message: `Para crear la cuenta se requiere email y una contraseña de al menos ${PASSWORD_MIN} caracteres` }
    }
    if (await emailEnUso(email)) {
        return { status: 409, message: 'Ya existe un usuario con ese email' }
    }
    return null
}

// La cuenta es opcional. Si se manda, se guarda junto con el jugador: un solo flush es una sola
// transacción, así que si falla uno no queda guardado el otro.
async function add(req:Request, res:Response): Promise<void> {
    try {
        const { email, password } = leerCuenta(req)
        if (email || password) {
            const error = await validarCuentaNueva(email, password)
            if (error) {
                res.status(error.status).json({ message: error.message })
                return
            }
        }
        const jugador = em.create(Jugador, req.body.sanitizedInput)
        if (email) em.create(Usuario, { email, password: await bcrypt.hash(password, 10), rol: Rol.JUGADOR, jugador })
        await em.flush()
        res.status(201).json({message: 'Jugador creado', data: { ...wrap(jugador).toObject(), email: email || null }})
    } catch (error:any) {
        responderError(res, error)
    }
}

// Además de los datos del jugador, permite crearle la cuenta si no tenía. Cambiar el email o la
// contraseña de una cuenta que ya existe es solo del admin: si no, un DT podría entrar como el jugador.
async function update (req:Request, res:Response): Promise<void> {
    try {
        const id = Number.parseInt(req.params.id);
        const jugador = await em.findOne(Jugador, { id });
        if (!jugador) {
            res.status(404).json({ message: 'Jugador no encontrado' });
            return;
        }
        const { email, password } = leerCuenta(req)
        const usuario = await em.findOne(Usuario, { jugador: id })
        if (usuario) {
            const cambiaCuenta = Boolean(password) || (Boolean(email) && email !== usuario.email)
            if (cambiaCuenta && req.user?.rol !== 'admin') {
                res.status(403).json({ message: 'Solo un administrador puede cambiar el email o la contraseña de una cuenta' })
                return
            }
            if (password && password.length < PASSWORD_MIN) {
                res.status(400).json({ message: `La contraseña debe tener al menos ${PASSWORD_MIN} caracteres` })
                return
            }
            if (email && await emailEnUso(email, usuario.id)) {
                res.status(409).json({ message: 'Ya existe un usuario con ese email' })
                return
            }
        } else if (email || password) {
            const error = await validarCuentaNueva(email, password)
            if (error) {
                res.status(error.status).json({ message: error.message })
                return
            }
        }

        em.assign(jugador, req.body.sanitizedInput);
        if (usuario) {
            if (email) usuario.email = email
            if (password) usuario.password = await bcrypt.hash(password, 10)
        } else if (email) {
            em.create(Usuario, { email, password: await bcrypt.hash(password, 10), rol: Rol.JUGADOR, jugador })
        }
        await em.flush();
        res.status(200).json({ message: 'Jugador actualizado', data: { ...wrap(jugador).toObject(), email: email || (usuario?.email ?? null) } });
    } catch (error:any) {
        responderError(res, error)
    }
}

// No borra si hay datos asociados. Si no los hay, borra también la cuenta (para que no quede
// un usuario sin perfil) y la foto.
async function remove(req:Request, res:Response): Promise<void> {
    try {
        const id = Number.parseInt(req.params.id)
        const jugador = await em.findOne(Jugador, { id })
        if (!jugador) {
            res.status(404).json({ message: 'Jugador no encontrado' })
            return;
        }
        const asociados = describirAsociados([
            { cantidad: await em.count(Contrato, { jugador: id }), singular: 'contrato', plural: 'contratos' },
            { cantidad: await em.count(Lesion, { jugador: id }), singular: 'lesión', plural: 'lesiones' },
            { cantidad: await em.count(EstadisticaJugador, { jugador: id }), singular: 'estadística', plural: 'estadísticas' },
            { cantidad: await em.count(Tarjeta, { jugador: id }), singular: 'tarjeta', plural: 'tarjetas' },
            { cantidad: await em.count(Participacion, { jugador: id }), singular: 'partido jugado', plural: 'partidos jugados' },
            { cantidad: await em.count(Asistencia, { jugador: id }), singular: 'asistencia a entrenamientos', plural: 'asistencias a entrenamientos' },
        ])
        if (asociados) {
            res.status(409).json({ message: `No se puede eliminar este jugador porque tiene ${asociados}` })
            return
        }
        const foto = jugador.foto
        const usuario = await em.findOne(Usuario, { jugador: id })
        if (usuario) em.remove(usuario)
        em.remove(jugador)
        await em.flush()
        if (foto) fs.unlink(path.join(UPLOAD_DIR, path.basename(foto)), () => {})
        res.status(200).json({ message: 'Jugador eliminado' })
    } catch (error:any) {
        res.status(500).json({ message: 'Error interno del servidor', error: error.message });
    }
}

async function uploadFoto(req:Request, res:Response): Promise<void> {
    try {
        const id = Number.parseInt(req.params.id)
        const jugador = await em.findOne(Jugador, { id })
        if (!jugador) {
            res.status(404).json({ message: 'Jugador no encontrado' })
            return;
        }
        if (!req.file) {
            res.status(400).json({ message: 'Falta el archivo de foto (campo "foto")' })
            return;
        }

        // borrar la foto anterior del disco si existía, para no acumular archivos huérfanos
        if (jugador.foto) {
            const prevPath = path.join(UPLOAD_DIR, path.basename(jugador.foto))
            fs.unlink(prevPath, () => {})
        }

        jugador.foto = `/uploads/jugadores/${req.file.filename}`
        await em.flush()
        res.status(200).json({ message: 'Foto actualizada', data: jugador })
    } catch (error:any) {
        res.status(500).json({ message: 'Error interno del servidor', error: error.message })
    }
}

export { sanitizeJugadorInput, findAll, findOne, rendimiento, add, update, remove, fotoUpload, uploadFoto }
