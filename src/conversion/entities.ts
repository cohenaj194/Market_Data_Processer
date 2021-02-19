import {Column, Entity, Index, PrimaryColumn} from "typeorm";
import "reflect-metadata";


interface achievements_mongo_tiers {
    count: number;
    points: number;
}
interface achievements_mongo_rewards {
    type: number;
    id?: number;
    count?: number;
    region?: string;
}
interface achievements_mongo_bits {
    type: string;
    id?: number;
    text?: string;
}

@Entity()
export class achievements {
    @PrimaryColumn()
    @Index()
    id: number;

    @Column({nullable: true})
    icon?: string;
    @Column()
    name: string;
    @Column()
    description: string;
    @Column()
    requirement: string;
    @Column()
    locked_text: string;
    @Column()
    type: string;
    @Column({ type: "jsonb"})
    flags: string[];
    @Column({ type: "jsonb"})
    tiers: achievements_mongo_tiers[];
    @Column({nullable: true, type: "jsonb"})
    prerequisites?: number[];
    @Column({nullable: true, type: "jsonb"})
    rewards?: achievements_mongo_rewards[];
    @Column({nullable: true, type: "jsonb"})
    bits?: achievements_mongo_bits[];
    @Column({nullable: true})
    point_cap?: number;

    @Column()
    firstAdded: string;
    @Column({default: new Date().toISOString()})
    lastUpdated: string;
}


// this is an array of all the entities
export const entities = [
    achievements
];