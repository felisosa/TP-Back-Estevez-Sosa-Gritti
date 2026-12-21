import { Router } from 'express'
import { findOne, save } from './tarjeta.controler.js'
import { soloRol } from '../shared/middleware/auth.middleware.js'

export const tarjetaRouter = Router()

tarjetaRouter.get('/:partidoId', soloRol('dt', 'admin'), findOne)
tarjetaRouter.put('/:partidoId', soloRol('dt', 'admin'), save)
