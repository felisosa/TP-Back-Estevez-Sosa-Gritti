import { Request, Response, NextFunction } from "express"
import { orm } from "../shared/db/orm.js";
import { tipoLesion } from "./tipoLesion.entity.js";

const em= orm.em

const CAMPOS = ['cdTipoLesion', 'descTipoLesion', 'diasRecuperacion', 'tratamiento']

// Deja pasar solo los campos propios del tipo de lesión (nunca el id ni las lesiones asociadas).
// Al crear son todos obligatorios; al editar, solo se revisan los que vienen.
function sanitizeTipoLesionInput(req: Request, res: Response, next: NextFunction): void {
    const input: Record<string, string> = {}
    for (const campo of CAMPOS) {
        const valor = req.body[campo]
        if (valor === undefined && req.method !== 'POST') continue
        const texto = String(valor ?? '').trim()
        if (!texto) {
            res.status(400).json({ message: 'El código, la descripción, los días de recuperación y el tratamiento son obligatorios' })
            return
        }
        input[campo] = texto
    }
    req.body.sanitizedInput = input
    next()
}

function responderError(res: Response, error: any): void {
    if (error?.code === 'ER_DUP_ENTRY') {
        res.status(409).json({ message: 'Ya existe un tipo de lesión con ese código' })
        return
    }
    res.status(500).json({ message: 'Error interno del servidor', error: error.message })
}

async function findAll(req:Request, res:Response) {
    try {
        const tipoLesiones =  await em.find(tipoLesion, {})
        res
         .status(200)
        .json({message: 'Encontrar los tipos de lesion', data: tipoLesiones})
    } catch (error:any) {
        res.status(500).json({message: error.message})
        
    }
}
async function findOne(req:Request,res:Response) {
    try {
        const id = Number.parseInt(req.params.id)
        const tipoLesiones = await em.findOneOrFail(tipoLesion,{id})
        res.status(200).json({message: 'Tipo de lesion encontrado', data: tipoLesiones})
    }
    catch (error:any) {
        if (error.name==='NotFoundError'){
            res.status(404).json({message: 'Tipo de lesion no encontrado'})
        } else {
            res.status(500).json({message: 'Error interno del servidor', error: error.message})
        }
}  }

async function add(req:Request, res:Response) {
  try {
    const tipoLesiones =em.create(tipoLesion, req.body.sanitizedInput)
    await em.flush()
    res.status(201).json({message: 'Tipo de lesion creado', data: tipoLesiones});
}
catch (error:any) {
    responderError(res, error)
}
}

async function update (req:Request, res:Response) {
    try {
        const id = Number.parseInt(req.params.id);
        const lesion = await em.findOne(tipoLesion, { id });
        if (!lesion) {
            res.status(404).json({ message: 'Tipo de lesion no encontrado' });
            return;
        }
        em.assign(lesion, req.body.sanitizedInput);
        await em.flush();
        res.status(200).json({ message: 'Tipo de lesion actualizada', data: lesion });
    } catch (error:any) {
        responderError(res, error)
    }
}


async function remove(req:Request, res:Response){
    try {
    const id = Number.parseInt(req.params.id)
    const tipoLesiones = em.getReference(tipoLesion, id)
    await em.removeAndFlush(tipoLesiones)
    res.status(200).send({ message: 'Tipo de lesion eliminada' })
  } catch (error: any) {
    res.status(500).json({ message: error.message })
  }
}
    

export { sanitizeTipoLesionInput, findAll, findOne, add, update, remove }