import { Router } from "express"
import { findAll, findOne, add, update, remove } from "./tipoLesion.controler.js"
import { soloRol } from "../shared/middleware/auth.middleware.js"

export const tipoLesionRouter = Router()

tipoLesionRouter.get('/', findAll)
tipoLesionRouter.get('/:id', findOne)
tipoLesionRouter.post('/', soloRol('dt', 'admin'), add)
tipoLesionRouter.put('/:id', soloRol('dt', 'admin'), update)
tipoLesionRouter.patch('/:id', soloRol('dt', 'admin'), update)
tipoLesionRouter.delete('/:id', soloRol('dt', 'admin'), remove)
