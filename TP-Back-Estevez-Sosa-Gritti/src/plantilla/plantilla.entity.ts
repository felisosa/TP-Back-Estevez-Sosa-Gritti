import { Entity, OneToOne, Property, Rel } from '@mikro-orm/core'
import { BaseEntity } from '../shared/db/baseEntity.js'
import { Partido } from '../partido/partido.entity.js'

// Equipo titular que arma el DT para un partido. Si se borra el partido, se borra con él.
@Entity()
export class Plantilla extends BaseEntity {
  @Property({ nullable: false })
  formacion!: string

  @OneToOne(() => Partido, { owner: true, deleteRule: 'cascade' })
  partido!: Rel<Partido>
}
