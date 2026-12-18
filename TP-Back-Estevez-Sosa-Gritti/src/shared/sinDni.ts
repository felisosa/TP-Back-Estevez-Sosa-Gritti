import { wrap } from '@mikro-orm/core'

// Copia de un jugador o DT sin el DNI, para lo que se le responde a un usuario con rol jugador.
export function sinDni(persona: object): Record<string, unknown> {
  const datos: Record<string, unknown> = { ...wrap(persona).toObject() }
  delete datos.dni
  return datos
}
