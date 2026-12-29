import { Entity, ManyToOne, Property, Rel, Unique } from '@mikro-orm/core'
import { BaseEntity } from '../shared/db/baseEntity.js'
import { Equipo } from '../equipo/equipo.entity.js'

@Entity()
@Unique({ properties: ['equipo', 'fecha', 'horario'] })
export class Entrenamiento extends BaseEntity {
  @Property({ nullable: false })
  fecha!: string

  @Property({ nullable: false })
  horario!: string

  @Property({ nullable: false })
  lugar!: string

  // qué se va a trabajar; es opcional
  @Property({ type: 'string', nullable: true })
  descripcion?: string | null

  @ManyToOne(() => Equipo)
  equipo!: Rel<Equipo>
}
