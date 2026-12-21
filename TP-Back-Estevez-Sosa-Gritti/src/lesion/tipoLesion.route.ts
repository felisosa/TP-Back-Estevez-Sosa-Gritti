import { Router } from "express"
import { sanitizeTipoLesionInput, findAll, findOne, add, update, remove } from "./tipoLesion.controler.js"
import { soloRol } from "../shared/middleware/auth.middleware.js"

export const tipoLesionRouter = Router()

tipoLesionRouter.get('/', findAll)
tipoLesionRouter.get('/:id', findOne)
tipoLesionRouter.post('/', soloRol('dt', 'admin'), sanitizeTipoLesionInput, add)
tipoLesionRouter.put('/:id', soloRol('dt', 'admin'), sanitizeTipoLesionInput, update)
tipoLesionRouter.patch('/:id', soloRol('dt', 'admin'), sanitizeTipoLesionInput, update)
tipoLesionRouter.delete('/:id', soloRol('dt', 'admin'), remove)
