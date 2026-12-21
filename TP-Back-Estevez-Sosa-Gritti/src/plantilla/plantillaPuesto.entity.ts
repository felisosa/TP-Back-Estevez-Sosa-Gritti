import { Entity, ManyToOne, Property, Rel, Unique } from '@mikro-orm/core'
import { BaseEntity } from '../shared/db/baseEntity.js'
import { Jugador } from '../jugador/jugador.entity.js'
import { Plantilla } from './plantilla.entity.js'

// Un jugador ubicado en un puesto. Los puestos van del 0 (arquero) al 10, desde la defensa hacia el ataque.
@Entity()
@Unique({ properties: ['plantilla', 'puesto'] })
@Unique({ properties: ['plantilla', 'jugador'] })
export class PlantillaPuesto extends BaseEntity {
  @Property({ nullable: false })
  puesto!: number

  @ManyToOne(() => Plantilla, { deleteRule: 'cascade' })
  plantilla!: Rel<Plantilla>

  @ManyToOne(() => Jugador, { deleteRule: 'cascade' })
  jugador!: Rel<Jugador>
}
