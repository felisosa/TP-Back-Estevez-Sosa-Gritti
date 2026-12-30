import 'dotenv/config'
import 'reflect-metadata'
import { orm, syncSchema } from "./shared/db/orm.js";
import Express, { NextFunction, Request, Response } from "express"
import cors from 'cors' 
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { equipoRouter } from "./equipo/equipo.routes.js";
import { partidoRouter } from "./partido/partido.routes.js";
import { jugadorRouter } from "./jugador/jugadores.route.js";
import { dtRouter } from "./Dt/dts.route.js";
import { RequestContext } from "@mikro-orm/core";
import { lesionRouter } from './lesion/lesion.routes.js';
import { tipoLesionRouter } from './lesion/tipoLesion.route.js';
import { contratoRouter } from './contrato/contrato.routes.js';
import { estadisticasJugadorRouter } from './jugador/estadisticaJugador.route.js';
import { plantillaRouter } from './plantilla/plantilla.routes.js';
import { resultadoRouter } from './resultado/resultado.routes.js';
import { entrenamientoRouter } from './entrenamiento/entrenamiento.routes.js';
import { panelRouter } from './panel/panel.routes.js';
import { PORT } from './config.js';
import { authRouter } from './usuario/auth.route.js'
import { authMiddleware } from './shared/middleware/auth.middleware.js'

const app = Express()
const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
// Front compilado con `pnpm build:all`. En desarrollo se usa el servidor de Vite (puerto 5173).
const FRONT_DIST = path.join(__dirname, '..', '..', 'TP-Front-Estevez-Sosa-Gritti', 'dist')
app.use(Express.json())  

// CORS: allow local dev
app.use(cors())

// La app de React compilada
app.use(Express.static(FRONT_DIST))

// Fotos subidas
app.use('/uploads', Express.static(path.join(__dirname, '..', 'public', 'uploads')))
    
app.use((req,res, next) => {
    
     RequestContext.create(orm.em, next)
})

app.use('/api/equipos', authMiddleware, equipoRouter)
app.use('/api/partido', authMiddleware, partidoRouter)
app.use('/api/jugadores', authMiddleware, jugadorRouter)
app.use('/api/dts', authMiddleware, dtRouter)
app.use('/api/lesiones', authMiddleware, lesionRouter)
app.use('/api/tipoLesiones', authMiddleware, tipoLesionRouter)
app.use('/api/contrato', authMiddleware, contratoRouter)
app.use('/api/estadisticasJugador', authMiddleware, estadisticasJugadorRouter)

app.use('/api/plantillas', authMiddleware, plantillaRouter)
app.use('/api/resultados', authMiddleware, resultadoRouter)
app.use('/api/entrenamientos', authMiddleware, entrenamientoRouter)
app.use('/api/panel', authMiddleware, panelRouter)

app.use('/api/auth', authRouter)

// Simple healthcheck
app.get('/health', (_: Request, res: Response) => {
    res.status(200).send({ status: 'ok' })
})

// Las rutas de la app (/jugadores, /jugadores/ficha/2...) las resuelve React Router en el navegador:
// al entrar directo o recargar hay que devolver index.html. Quedan afuera la API y los archivos.
app.use((req: Request, res: Response, next: NextFunction) => {
    const esRutaDeLaApp = req.method === 'GET'
        && req.path !== '/api' && !req.path.startsWith('/api/')
        && path.extname(req.path) === ''
    if (!esRutaDeLaApp) {
        next()
        return
    }
    // si el front no está compilado, sigue al 404
    res.sendFile('index.html', { root: FRONT_DIST }, (error) => {
        if (error && !res.headersSent) next()
    })
})

app.use((_, res) => {
    res.status(404).send({message: 'Busqueda no encontrada'})
})

await syncSchema()  //nunca en la produccion

app.listen(PORT, ()=> {
    console.log(`Server running on http://localhost:${PORT}/`)
    if (!fs.existsSync(path.join(FRONT_DIST, 'index.html'))) {
        console.log('El front no está compilado: este puerto solo responde la API. Para compilarlo: pnpm build:all')
    }
})
