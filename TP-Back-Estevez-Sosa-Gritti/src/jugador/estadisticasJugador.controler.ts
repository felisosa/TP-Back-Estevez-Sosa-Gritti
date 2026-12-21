import { Request, Response, NextFunction } from "express"
import { orm } from "../shared/db/orm.js";
import { EstadisticaJugador } from "./estadisticaJugador.entity.js";
import { Jugador } from "./jugador.entity.js";

const em= orm.em

const CAMPOS = ['temporada', 'goles', 'asistencias', 'amarillas', 'rojas', 'jugador']

// Deja pasar solo los campos propios de la estadística (nunca el id) y revisa que sean números
// enteros. Del jugador se acepta únicamente su id. Al crear son todos obligatorios; al editar,
// solo se revisan los que vienen.
async function sanitizeEstadisticaInput(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
        const input: Record<string, number> = {}
        for (const campo of CAMPOS) {
            const valor = req.body[campo]
            if (valor === undefined && req.method !== 'POST') continue
            const esNumero = typeof valor === 'number' || (typeof valor === 'string' && valor.trim() !== '')
            const numero = Number(valor)
            if (!esNumero || !Number.isInteger(numero) || numero < 0) {
                res.status(400).json({ message: `El campo ${campo} debe ser un número entero, sin decimales ni negativos` })
                return
            }
            input[campo] = numero
        }
        if (input.jugador !== undefined && await em.count(Jugador, { id: input.jugador }) === 0) {
            res.status(400).json({ message: 'El jugador indicado no existe' })
            return
        }
        req.body.sanitizedInput = input
        next()
    } catch (error:any) {
        res.status(500).json({ message: 'Error interno del servidor', error: error.message })
    }
}

async function findAll(req:Request, res:Response) {
    try {
        // optional filtering by jugador id via query string: /api/estadisticasJugador?jugador=3
        // (un jugador solo puede pedir lo suyo: sin filtro recibe sus datos, y con el id de otro, un 403)
        const { jugador: jugadorId } = req.query
        const where: any = {}
        if (req.user?.rol === 'jugador') {
            if (jugadorId && Number(jugadorId) !== req.user.jugadorId) {
                res.status(403).json({ message: 'No tenés permiso para ver los datos de otro jugador' })
                return
            }
            where.jugador = req.user.jugadorId
        } else if (jugadorId) {
            where.jugador = Number(jugadorId)
        }
        // populate the jugador relation so the frontend can show the jugador's name
        let estadisticas =  await em.find(EstadisticaJugador, where, { populate: ['jugador'] })
        // optional filtering by jugadorNombre (partial, case-insensitive) via query string
        const { jugadorNombre } = req.query;
        if (jugadorNombre) {
            const q = String(jugadorNombre).toLowerCase();
            estadisticas = estadisticas.filter(s => {
                const j: any = (s as any).jugador;
                if (!j) return false;
                const full = `${String(j.nombre||'')} ${String(j.apellido||'')}`.toLowerCase();
                return full.includes(q) || String(j.nombre||'').toLowerCase().includes(q) || String(j.apellido||'').toLowerCase().includes(q);
            })
        }
        res.status(200).json({message: 'Encontrar las estadisticas de los jugadores', data: estadisticas})
    } catch (error:any) {
        res.status(500).json({message: error.message})
    }
}
async function findOne(req:Request,res:Response) {
    try {
        const id = Number.parseInt(req.params.id)
        const estadistica = await em.findOneOrFail(EstadisticaJugador,{id}, { populate: ['jugador'] })
        if (req.user?.rol === 'jugador' && estadistica.jugador?.id !== req.user.jugadorId) {
            res.status(403).json({ message: 'No tenés permiso para ver esta estadística' })
            return
        }
        res.status(200).json({message: 'Estadistica de jugador encontrado', data: estadistica})
    } catch (error:any) {
        if (error.name==='NotFoundError'){
            res.status(404).json({message: 'Estadistica de jugador no encontrado'})
        } else {
            res.status(500).json({message: 'Error interno del servidor', error: error.message})
        }
    }
}

async function add(req:Request, res:Response) {
  try {
      const estadistica = em.create(EstadisticaJugador, req.body.sanitizedInput)
      await em.flush()
      res.status(201).json({message: 'Estadistica de jugador creado', data: estadistica});
  } catch (error:any) {
      res.status(500).json({message: 'Error interno del servidor', error: error.message})
  }
}

async function update (req:Request, res:Response) {
    try {
        const id = Number.parseInt(req.params.id);
        const estadistica = await em.findOne(EstadisticaJugador, { id });
        if (!estadistica) {
            res.status(404).json({ message: 'Estadistica de jugador no encontrado' });
            return;
        }
        em.assign(estadistica, req.body.sanitizedInput);
        await em.flush();
        res.status(200).json({ message: 'Estadistica de jugador actualizada', data: estadistica });
    } catch (error:any) {
        res.status(500).json({ message: error.message });
    }
}


async function remove(req:Request, res:Response){
    try {
    const id = Number.parseInt(req.params.id)
    const estadistica = em.getReference(EstadisticaJugador, id)
    await em.removeAndFlush(estadistica)
    res.status(200).send({ message: 'Estadistica de jugador eliminada' })
  } catch (error: any) {
    res.status(500).json({ message: error.message })
  }
}
    

export { sanitizeEstadisticaInput, findAll, findOne, add, update, remove }