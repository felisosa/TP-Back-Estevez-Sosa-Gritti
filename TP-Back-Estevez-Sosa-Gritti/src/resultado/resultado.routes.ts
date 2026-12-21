import { Router } from 'express'
import { findOne, save, remove } from './resultado.controler.js'
import { soloRol } from '../shared/middleware/auth.middleware.js'

export const resultadoRouter = Router()

resultadoRouter.get('/:partidoId', soloRol('dt', 'admin'), findOne)
resultadoRouter.put('/:partidoId', soloRol('dt', 'admin'), save)
resultadoRouter.delete('/:partidoId', soloRol('dt', 'admin'), remove)
