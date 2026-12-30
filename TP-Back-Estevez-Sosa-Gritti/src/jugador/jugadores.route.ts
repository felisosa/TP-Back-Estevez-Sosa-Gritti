import { Router, type RequestHandler } from "express"
import { sanitizeJugadorInput, findAll, findOne, rendimiento, add, update, remove, fotoUpload, uploadFoto } from "./jugador.controler.js"
import { soloRol } from "../shared/middleware/auth.middleware.js"
import { RequestContext } from "@mikro-orm/core"
import { orm } from "../shared/db/orm.js"

export const jugadorRouter = Router()

// Async wrapper to satisfy Express typings and catch rejections
const asyncHandler = (fn: any): RequestHandler => (req, res, next) => {
	Promise.resolve(fn(req, res, next)).catch(next)
}

jugadorRouter.get('/', asyncHandler(findAll))
jugadorRouter.get('/:id', asyncHandler(findOne))
// qué puede ver cada rol lo decide el controlador
jugadorRouter.get('/:id/rendimiento', asyncHandler(rendimiento))
jugadorRouter.post('/', soloRol('dt', 'admin'), sanitizeJugadorInput as RequestHandler, asyncHandler(add))
jugadorRouter.put('/:id', soloRol('dt', 'admin'), sanitizeJugadorInput as RequestHandler, asyncHandler(update))
jugadorRouter.patch('/:id', soloRol('dt', 'admin'), sanitizeJugadorInput as RequestHandler, asyncHandler(update))
jugadorRouter.delete('/:id', soloRol('dt', 'admin'), asyncHandler(remove))
// multer lee el archivo en eventos que pueden perder el RequestContext creado en app.ts,
// así que se vuelve a crear antes de usar la base
const renovarContexto: RequestHandler = (_req, _res, next) => RequestContext.create(orm.em, next)
jugadorRouter.post('/:id/foto', soloRol('dt', 'admin'), fotoUpload.single('foto') as RequestHandler, renovarContexto, asyncHandler(uploadFoto))
