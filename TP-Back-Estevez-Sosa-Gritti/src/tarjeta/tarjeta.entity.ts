import { Entity, Enum, ManyToOne, Property, Rel, Unique } from '@mikro-orm/core'
import { BaseEntity } from '../shared/db/baseEntity.js'
import { Jugador } from '../jugador/jugador.entity.js'
import { Partido } from '../partido/partido.entity.js'

export enum TipoTarjeta {
  AMARILLA = 'amarilla',
  ROJA = 'roja', // también la expulsión por doble amarilla
}

// Tarjeta que recibió un jugador en un partido. De acá salen las suspensiones.
@Entity()
@Unique({ properties: ['partido', 'jugador'] })
export class Tarjeta extends BaseEntity {
  @Enum(() => TipoTarjeta)
  tipo!: TipoTarjeta

  // fechas de suspensión de una roja; 0 en las amarillas
  @Property({ nullable: false, default: 0 })
  fechas: number = 0

  @ManyToOne(() => Partido)
  partido!: Rel<Partido>

  @ManyToOne(() => Jugador)
  jugador!: Rel<Jugador>
}
