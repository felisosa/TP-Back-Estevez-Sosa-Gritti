import { Router } from 'express'
import { findAll, findOne, save, responder } from './plantilla.controler.js'
import { soloRol } from '../shared/middleware/auth.middleware.js'

export const plantillaRouter = Router()

plantillaRouter.get('/', findAll)
plantillaRouter.get('/:partidoId', findOne)
plantillaRouter.put('/:partidoId', soloRol('dt', 'admin'), save)
plantillaRouter.put('/:partidoId/respuesta', soloRol('jugador'), responder)
