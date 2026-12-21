import { Router } from "express"
import { sanitizeEstadisticaInput, findAll, findOne, add, update, remove } from "./estadisticasJugador.controler.js"
import { soloRol } from "../shared/middleware/auth.middleware.js"

export const estadisticasJugadorRouter = Router()

estadisticasJugadorRouter.get('/', findAll)
estadisticasJugadorRouter.get('/:id', findOne)
estadisticasJugadorRouter.post('/', soloRol('dt', 'admin'), sanitizeEstadisticaInput, add)
estadisticasJugadorRouter.put('/:id', soloRol('dt', 'admin'), sanitizeEstadisticaInput, update)
estadisticasJugadorRouter.patch('/:id', soloRol('dt', 'admin'), sanitizeEstadisticaInput, update)
estadisticasJugadorRouter.delete('/:id', soloRol('dt', 'admin'), remove)