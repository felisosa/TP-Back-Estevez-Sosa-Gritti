import { Router } from 'express'
import {
  sanitizeEntrenamientoInput, findAll, findOne, add, update, remove, findAsistencia, saveAsistencia, removeAsistencia,
} from './entrenamiento.controler.js'
import { soloRol } from '../shared/middleware/auth.middleware.js'

export const entrenamientoRouter = Router()

entrenamientoRouter.get('/', findAll)
// el resto es solo para el DT y el admin: la asistencia de los demás no la ven los jugadores
entrenamientoRouter.use(soloRol('dt', 'admin'))
entrenamientoRouter.get('/:id', findOne)
entrenamientoRouter.post('/', sanitizeEntrenamientoInput, add)
entrenamientoRouter.put('/:id', sanitizeEntrenamientoInput, update)
entrenamientoRouter.patch('/:id', sanitizeEntrenamientoInput, update)
entrenamientoRouter.delete('/:id', remove)
entrenamientoRouter.get('/:id/asistencia', findAsistencia)
entrenamientoRouter.put('/:id/asistencia', saveAsistencia)
entrenamientoRouter.delete('/:id/asistencia', removeAsistencia)
