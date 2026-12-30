import { Entity, ManyToOne, Property, Rel, Unique } from '@mikro-orm/core'
import { BaseEntity } from '../shared/db/baseEntity.js'
import { Jugador } from '../jugador/jugador.entity.js'
import { Partido } from '../partido/partido.entity.js'

// Lo que hizo un jugador en un partido que jugó. Las tarjetas van aparte (Tarjeta),
// porque también las puede recibir alguien que no entró.
@Entity()
@Unique({ properties: ['partido', 'jugador'] })
export class Participacion extends BaseEntity {
  @Property({ nullable: false })
  titular!: boolean

  @Property({ nullable: false })
  puesto!: string

  // minuto en que entró (0 si fue titular) y en que salió (null si terminó el partido)
  @Property({ nullable: false })
  entra!: number

  @Property({ type: 'integer', nullable: true })
  sale!: number | null

  @Property({ nullable: false })
  goles!: number

  @Property({ nullable: false })
  asistencias!: number

  // puntaje que le puso el DT, de 1 a 10 con medios puntos (null si no lo puntuó)
  @Property({ type: 'float', nullable: true })
  nota!: number | null

  @ManyToOne(() => Partido)
  partido!: Rel<Partido>

  @ManyToOne(() => Jugador)
  jugador!: Rel<Jugador>
}
