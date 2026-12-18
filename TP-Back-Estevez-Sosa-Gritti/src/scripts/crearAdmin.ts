// Crea una cuenta de administrador. Se corre a mano con `pnpm crear-admin`.
// No hay ningún endpoint que cree admins, a propósito: hace falta acceso a esta máquina y al .env.
import 'dotenv/config'
import 'reflect-metadata'
import { createInterface } from 'node:readline'
import { Writable } from 'node:stream'
import bcrypt from 'bcryptjs'
import { orm, syncSchema } from '../shared/db/orm.js'
import { Usuario, Rol } from '../usuario/usuario.entity.js'

let ocultar = false
const salida = new Writable({
  write(chunk, _encoding, callback) {
    if (!ocultar) process.stdout.write(chunk)
    callback()
  },
})
const rl = createInterface({ input: process.stdin, output: salida, terminal: process.stdin.isTTY })
const lineas = rl[Symbol.asyncIterator]()

async function preguntar(texto: string, oculto = false): Promise<string> {
  if (process.stdin.isTTY) {
    // como prompt de readline, para que no se borre el texto al corregir una letra
    rl.setPrompt(texto)
    rl.prompt()
  } else {
    process.stdout.write(texto)
  }
  ocultar = oculto
  const { value } = await lineas.next()
  ocultar = false
  if (oculto) process.stdout.write('\n')
  return String(value ?? '').trim()
}

async function main(): Promise<void> {
  // sin el log de SQL, que taparía las preguntas y mostraría el hash de la contraseña
  orm.config.set('debug', false)
  orm.config.getLogger().setDebugMode(false)
  await syncSchema()

  console.log('\nCrear cuenta de administrador (la contraseña no se ve mientras escribís)\n')
  const email = await preguntar('Email: ')
  if (!/^[^\s@]+@[^\s@]+$/.test(email)) throw new Error('El email no es válido')

  const em = orm.em.fork()
  if (await em.findOne(Usuario, { email })) throw new Error('Ya existe un usuario con ese email')

  const password = await preguntar('Contraseña (mínimo 6 caracteres): ', true)
  if (password.length < 6) throw new Error('La contraseña debe tener al menos 6 caracteres')
  if (await preguntar('Repetir contraseña: ', true) !== password) throw new Error('Las contraseñas no coinciden')

  em.create(Usuario, { email, password: await bcrypt.hash(password, 10), rol: Rol.ADMIN })
  await em.flush()
  console.log(`\nListo: ya podés iniciar sesión con ${email}`)
}

try {
  await main()
} catch (error: any) {
  console.error(`\nNo se creó el admin: ${error.message}`)
  process.exitCode = 1
} finally {
  rl.close()
  await orm.close()
}
