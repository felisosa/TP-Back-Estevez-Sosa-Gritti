import { Request, Response, NextFunction } from "express"
import { orm } from "../shared/db/orm.js";
import { Jugador } from "./jugador.entity.js";
import { EstadisticaJugador } from "./estadisticaJugador.entity.js";
import { Contrato } from "../contrato/contrato.entity.js";
import { Lesion } from "../lesion/lesion.entity.js";
import { Usuario } from "../usuario/usuario.entity.js";
import { describirAsociados } from "../shared/asociados.js";
import { sinDni } from "../shared/sinDni.js";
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

function sanitizeJugadorInput(req: Request, _res: Response, next: NextFunction) {
    // Map only allowed fields
    req.body.sanitizedInput = {
        nombre: req.body.nombre,
        apellido: req.body.apellido,
        dni: req.body.dni,
        edad: req.body.edad,
        numero: req.body.numero,
        posicion: req.body.posicion,
    };
    Object.keys(req.body.sanitizedInput).forEach((k) => {
        if (req.body.sanitizedInput[k] === undefined) delete req.body.sanitizedInput[k];
    });
    next();
}

async function findAll(req:Request, res:Response): Promise<void> {
    try {
        // Allow optional filtering by posicion via query string: /api/jugadores?posicion=Delantero
        const { posicion } = req.query;
        const where: any = {};
        if (posicion) {
            // use exact match; caller can provide the exact posicion value
            where.posicion = String(posicion);
        }
        const jugadores = await em.find(Jugador, where)
        // un jugador no ve el DNI de los demás
        const data = req.user?.rol === 'jugador'
            ? jugadores.map(j => j.id === req.user?.jugadorId ? j : sinDni(j))
            : jugadores
        res.status(200).json({message: 'Jugadores', data})
    } catch (error:any) {
        res.status(500).json({message: error.message})
    }
}

async function findOne(req:Request,res:Response): Promise<void> {
    try {
        const id = Number.parseInt(req.params.id)
        const jugador = await em.findOneOrFail(Jugador, {id})
        const ocultarDni = req.user?.rol === 'jugador' && jugador.id !== req.user.jugadorId
        res.status(200).json({message: 'Jugador encontrado', data: ocultarDni ? sinDni(jugador) : jugador})
    } catch (error:any) {
        if (error.name==='NotFoundError'){
            res.status(404).json({message: 'Jugador no encontrado'});
            return;
        }
        res.status(500).json({message: 'Error interno del servidor', error: error.message});
    }
}

async function add(req:Request, res:Response): Promise<void> {
    try {
        const payload = req.body.sanitizedInput ?? req.body;
        const jugador = em.create(Jugador, payload)
        await em.flush()
        res.status(201).json({message: 'Jugador creado', data: jugador})
    } catch (error:any) {
        res.status(500).json({message: 'Error interno del servidor', error: error.message})
    }
}

async function update (req:Request, res:Response): Promise<void> {
    try {
        const id = Number.parseInt(req.params.id);
        const jugador = await em.findOne(Jugador, { id });
        if (!jugador) {
            res.status(404).json({ message: 'Jugador no encontrado' });
            return;
        }
        const payload = req.body.sanitizedInput ?? req.body;
        em.assign(jugador, payload);
        await em.flush();
        res.status(200).json({ message: 'Jugador actualizado', data: jugador });
    } catch (error:any) {
        res.status(500).json({ message: 'Error interno del servidor', error: error.message });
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

export { sanitizeJugadorInput, findAll, findOne, add, update, remove, fotoUpload, uploadFoto }
