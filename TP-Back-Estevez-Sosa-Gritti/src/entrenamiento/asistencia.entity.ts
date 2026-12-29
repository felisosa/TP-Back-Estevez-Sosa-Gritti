import { Entity, Enum, ManyToOne, Rel, Unique } from '@mikro-orm/core'
import { BaseEntity } from '../shared/db/baseEntity.js'
import { Jugador } from '../jugador/jugador.entity.js'
import { Entrenamiento } from './entrenamiento.entity.js'

export enum EstadoAsistencia {
  PRESENTE = 'presente',
  AUSENTE = 'ausente',
  JUSTIFICADO = 'justificado',
}

// Si un jugador fue o no a un entrenamiento. Un entrenamiento sin asistencias es uno al que todavía no se le tomó.
@Entity()
@Unique({ properties: ['entrenamiento', 'jugador'] })
export class Asistencia extends BaseEntity {
  @Enum(() => EstadoAsistencia)
  estado!: EstadoAsistencia

  @ManyToOne(() => Entrenamiento)
  entrenamiento!: Rel<Entrenamiento>

  @ManyToOne(() => Jugador)
  jugador!: Rel<Jugador>
}
