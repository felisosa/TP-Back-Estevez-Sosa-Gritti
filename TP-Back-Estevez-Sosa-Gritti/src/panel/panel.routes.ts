import { Router } from 'express'
import { findAll, findOne } from './panel.controler.js'

export const panelRouter = Router()

// solo lectura: qué ve cada rol lo decide el controlador
panelRouter.get('/', findAll)
panelRouter.get('/:equipoId', findOne)
