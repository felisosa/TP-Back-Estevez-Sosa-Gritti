import { Entity, Enum, ManyToOne, Rel, Unique } from '@mikro-orm/core'
import { BaseEntity } from '../shared/db/baseEntity.js'
import { Jugador } from '../jugador/jugador.entity.js'
import { Partido } from '../partido/partido.entity.js'

export enum RolCitacion {
  TITULAR = 'titular',
  SUPLENTE = 'suplente',
}

export enum Respuesta {
  PENDIENTE = 'pendiente',
  CONFIRMADO = 'confirmado',
  RECHAZADO = 'rechazado',
}

// Un jugador citado para un partido. Se crea al guardar la plantilla: los que están en la cancha van como
// titulares y los del banco como suplentes. La respuesta la da el jugador. Si se borra el partido, se borra con él.
@Entity()
@Unique({ properties: ['partido', 'jugador'] })
export class Citacion extends BaseEntity {
  @Enum(() => RolCitacion)
  rol!: RolCitacion

  @Enum(() => Respuesta)
  respuesta!: Respuesta

  @ManyToOne(() => Partido, { deleteRule: 'cascade' })
  partido!: Rel<Partido>

  @ManyToOne(() => Jugador, { deleteRule: 'cascade' })
  jugador!: Rel<Jugador>
}
