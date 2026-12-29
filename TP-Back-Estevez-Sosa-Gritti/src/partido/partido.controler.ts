import { Request, Response, NextFunction } from "express"
import { wrap } from "@mikro-orm/core"
import {Partido} from './partido.entity.js'
import {Contrato} from '../contrato/contrato.entity.js'
import {orm} from '../shared/db/orm.js'
import { Tarjeta } from '../tarjeta/tarjeta.entity.js'
import { Citacion, Respuesta } from '../plantilla/citacion.entity.js'
import { Plantilla } from '../plantilla/plantilla.entity.js'
import { describirAsociados } from '../shared/asociados.js'

const em = orm.em

function sanitizePartidoInput(req: Request, res: Response, next: NextFunction){
    req.body.sanitizedInput={    
        fecha: req.body.fecha,
        tipo: req.body.tipo,
        horario: req.body.horario,
        lugar: req.body.lugar,
        rival: req.body.rival, // puedo poner rivales q no esten cargados. Esta bien?
        nroFecha: req.body.nroFecha,
        equipo: req.body.equipo, //este equipo es al q se le carga el partido lo puse pq esta en la relacion
                                    // lo puse pq esta en la relacion de equipo a partido pq est mal cargar un partido sin equipo, pero no se si es asi como se hace o si hay q cargar el partido y despues asignarle el equipo, lo puse asi pq es mas facil cargarlo todo junto pero no se si es asi como se hace o si hay q cargar el partido y despues asignarle el equipo, lo puse asi pq es mas facil cargarlo todo junto pero no se si es asi como se hace o si hay q cargar el partido y despues asignarle el equipo
                                    // ver dsp q hacer en los casos de finales, semis y eso q tdv no se saben los eqipos
    }

    Object.keys(req.body.sanitizedInput).
    forEach((key)=> {
        if(req.body.sanitizedInput[key]===undefined){delete req.body.sanitizedInput[key]}
    })
    next()

}

async function findAll(req:Request, res:Response) {
    try{
        const { tipo } = req.query;
        const where: any = {};
        if (tipo) {
            where.tipo = String(tipo);
        }
        if (req.user?.rol === 'jugador') {
            const contratos = await em.find(Contrato, { jugador: req.user.jugadorId })
            const equipoIds = contratos.map(c => c.equipo.id)
            where.equipo = { $in: equipoIds }
        }
        const partidos = await em.find(Partido, where, {populate: ['equipo']})  // en el popultate se pone las entidades relacionadas q se quieren traer
        if (req.user?.rol === 'jugador') {
            // cada partido va con la citación del jugador, o null si no está citado
            const citaciones = await em.find(Citacion, { jugador: req.user.jugadorId ?? 0 })
            const data = partidos.map(p => {
                const c = citaciones.find(c => c.partido.id === p.id)
                return { ...wrap(p).toObject(), miCitacion: c ? { rol: c.rol, respuesta: c.respuesta } : null }
            })
            res.status(200).json({message: "found all teams", data})
            return
        }
        res.status(200).json({message: "found all teams", data:partidos})
    } catch (error:any){
        res.status(500).json({message: error.message})
}
}
async function findOne(req:Request,res:Response) {
    try {
        const id = Number.parseInt(req.params.id)
        const partido = await em.findOneOrFail(Partido, {id}, {populate: ['equipo']})
        if (req.user?.rol === 'jugador') {
            const contrato = await em.findOne(Contrato, { jugador: req.user.jugadorId, equipo: partido.equipo.id })
            if (!contrato) {
                res.status(403).json({message: 'No tenés permiso para ver este partido'})
                return
            }
        }
        res.status(200).json({message: 'Partido found', data: partido})
    } catch (error:any) {
        res.status(500).json({message: error.message})
    }
}  

async function add(req:Request, res:Response) {
    try{
        const partido=em.create(Partido, req.body.sanitizedInput)
        await em.flush()
        res.status(201).json({message: 'Partido created', data: partido})
    }
    catch (error:any){
        res.status(500).json({message: error.message})
    }
  
}

async function update (req:Request, res:Response) {
    try {
        const id = Number.parseInt(req.params.id)
        const partidoToUpdate = await em.findOneOrFail(Partido, {id})
        // el resultado ya se sumó a la temporada de esa fecha y a los jugadores de ese equipo
        const { fecha, equipo, horario } = req.body.sanitizedInput
        const tieneResultado = partidoToUpdate.golesFavor !== null && partidoToUpdate.golesFavor !== undefined
        const cambiaFecha = fecha !== undefined && fecha !== partidoToUpdate.fecha
        const cambiaEquipo = equipo !== undefined && Number(equipo?.id ?? equipo) !== partidoToUpdate.equipo.id
        if (tieneResultado && (cambiaFecha || cambiaEquipo)) {
            res.status(409).json({message: 'Este partido ya tiene un resultado: para cambiar la fecha o el equipo, primero borrá el resultado'})
            return
        }
        const cambiaHorario = horario !== undefined && horario !== partidoToUpdate.horario
        await em.transactional(async (tx) => {
            tx.assign(partidoToUpdate, req.body.sanitizedInput)
            // con otro equipo la plantilla y las citaciones no sirven; con otro día u horario, los citados tienen que volver a responder
            if (cambiaEquipo) {
                await tx.nativeDelete(Citacion, { partido: id })
                await tx.nativeDelete(Plantilla, { partido: id })
            } else if (cambiaFecha || cambiaHorario) await tx.nativeUpdate(Citacion, { partido: id }, { respuesta: Respuesta.PENDIENTE })
        })
        res.status(200).json({message: 'Partido updated', data: partidoToUpdate})
    } catch (error:any) {
        res.status(500).json({message: error.message})
    }
}


async function remove(req:Request, res:Response){
    try {
        const id = Number.parseInt(req.params.id)
        // con el resultado se perderían las suspensiones y lo sumado a las estadísticas; la plantilla sí se borra con el partido
        if (await em.count(Partido, { id, golesFavor: { $ne: null } }) > 0) {
            res.status(409).json({message: 'No se puede eliminar este partido porque tiene un resultado cargado: primero borrá el resultado'})
            return
        }
        const asociados = describirAsociados([
            { cantidad: await em.count(Tarjeta, { partido: id }), singular: 'tarjeta', plural: 'tarjetas' },
        ])
        if (asociados) {
            res.status(409).json({message: `No se puede eliminar este partido porque tiene ${asociados}`})
            return
        }
        const partido = em.getReference(Partido, id)
        await em.removeAndFlush(partido)
        res.status(200).json({message: 'Partido deleted'})
    } catch (error:any) {
        res.status(500).json({message: error.message})   
    }
    }


export { sanitizePartidoInput, findAll, findOne, add, update, remove }
