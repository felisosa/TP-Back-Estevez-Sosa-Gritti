import { Router } from "express"
import { sanitizeDtInput, findAll, findOne, add, update, remove } from "./dt.controler.js"
import { soloRol } from "../shared/middleware/auth.middleware.js"

export const dtRouter = Router()

dtRouter.get('/', findAll)
dtRouter.get('/:id', findOne)
dtRouter.post('/', soloRol('admin'), sanitizeDtInput, add)
dtRouter.put('/:id', soloRol('admin'), sanitizeDtInput, update)
dtRouter.patch('/:id', soloRol('admin'), sanitizeDtInput, update)
dtRouter.delete('/:id', soloRol('admin'), remove)