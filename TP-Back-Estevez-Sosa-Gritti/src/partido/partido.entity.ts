import {Entity, OneToMany, Property, Cascade, Collection, ManyToOne, Rel} from '@mikro-orm/core'
import { BaseEntity } from "../shared/db/baseEntity.js"; // Importación corregida
import { Equipo } from "../equipo/equipo.entity.js" 
/*import { partido } from "../partido/partido.entity.js" */

@Entity()
export class Partido extends BaseEntity {
    @Property({nullable: false})  // saque el unique pq no se podia cargar por ejemplo 2 amistosos  o 2 finaes, etc
    tipo!: string

    @Property({nullable: false})
    nroFecha!: string

    @Property({nullable: false})
    rival!: string

    @Property({nullable: false})
    fecha!: string

    @Property({nullable: false})
    horario!: string

    @Property({nullable: false})
    lugar!: string

    // null mientras no se cargue el resultado
    @Property({type: 'integer', nullable: true})
    golesFavor?: number | null

    @Property({type: 'integer', nullable: true})
    golesContra?: number | null

    // minutos jugados: 90, o 120 con alargue
    @Property({type: 'integer', nullable: true})
    duracion?: number | null

    @ManyToOne(()=> Equipo)
    equipo!: Rel<Equipo>;
}