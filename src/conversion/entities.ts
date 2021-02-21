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
    lastUpdate: string;
}


export class all_info_market_cutoff {
    "0": number;
    "0.0005": number;
    "0.001": number;
    "0.005": number;
    "0.01": number;
    "0.015": number;
    "0.02": number;
    "0.05": number;
    "0.1": number;
    "0.2": number;
    "0.25": number;
    "0.3": number;
    "0.4": number;
    "0.5": number;
}


export class all_info_snatch_it{
    buy: number;
    sell: number;
    quantity: number;
}
export class all_info_snipe_it{
    buyMin: number;
    buyMax: number;
    quantity: number;
    avgBuyPrice: number;
    sellPrice: number;
}

@Entity()
export class all_info {
    // always available
    @PrimaryColumn()
    id: number;

    // flags for it, originally an array but expanded out
    @Column({default: false})
    AccountBindOnUse?: boolean;
    @Column({default: false})
    AccountBound?: boolean;
    @Column({default: false})
    DeleteWarning?: boolean;
    @Column({default: false})
    NoSalvage?: boolean;
    @Column({default: false})
    NoSell?: boolean;

    @Column({default: false})
    SoulBindObUse?: boolean;
    @Column({default: false})
    NoMysticForge?: boolean;
    @Column({default: false})
    SoulBindOnAcquire?: boolean;
    @Column({default: false})
    NoUnderwater?: boolean;


    // generated from teh above
    @Column({default: "None"})
    binding?: string;

    // if entry comes from the market then only id is known
    @Column({nullable: true})
    chat_link?: string;
    @Column({nullable: true})
    description?: string;
    @Column({nullable: true})
    img?: string;
    @Column({nullable: true})
    img_official?: string;
    @Column({nullable: true})
    level?: number;
    @Column({nullable: true})
    @Index()
    name?: string;
    @Column({nullable: true})
    rarity?: string;
    @Column({nullable: true})
    type?: string;
    @Column({nullable: true})
    vendor_value?: number;
    @Column({nullable: true})
    weaponType?: string;
    @Column({nullable: true})
    default_skin?: number;
    @Column({nullable: true})
    statID?: number;
    @Column({nullable: true})
    statName?: string;

    @Column({nullable: true})
    weight?: string;

    // these two are for recording when the item was first/last seen
    @Column({default: new Date().toISOString()})
    @Index()
    firstAdded?: string;
    @Column({default: new Date().toISOString()})
    lastUpdate: string;

    // tp stuff
    @Column({default: false})
    @Index()
    marketable?: boolean;

    ////////////////////////////
    ////////////////////////////
    // market data stuff
    ////////////////////////////
    ////////////////////////////

    @Column({nullable: true, type: "bigint"})
    sell_listings?: number;
    @Column({nullable: true, type: "bigint"})
    sell_price?: number;
    @Column({nullable: true, type: "bigint"})
    sell_quantity?: number;

    @Column({nullable: true})
    profit?: number;
    @Column({nullable: true, type: "float"})
    roi?: number;

    @Column({nullable: true, type: "jsonb"})
    snatchIt: all_info_snatch_it;
    @Column({nullable: true, type: "jsonb"})
    snipeIt: all_info_snipe_it;

    @Column({nullable: true, type: "bigint"})
    buy_listings?: number;
    @Column({nullable: true, type: "bigint"})
    buy_price?: number;
    @Column({nullable: true, type: "bigint"})
    buy_quantity?: number;

    @Column({nullable: true, type: "jsonb"})
    buy_cutoff_price?: all_info_market_cutoff;
    @Column({nullable: true, type: "jsonb"})
    sell_cutoff_price?: all_info_market_cutoff;

    @Column({nullable: true, type: "bigint"})
    "12m_buy_delisted"?: number;
    @Column({nullable: true, type: "bigint"})
    "12m_buy_listed"?: number;
    @Column({nullable: true, type: "bigint"})
    "12m_buy_sold"?: number;
    @Column({nullable: true, type: "bigint"})
    "12m_buy_value"?: number;
    @Column({nullable: true, type: "bigint"})
    "12m_buy_price_avg"?: number;
    @Column({nullable: true, type: "bigint"})
    "12m_buy_price_max"?: number;
    @Column({nullable: true, type: "bigint"})
    "12m_buy_price_min"?: number;
    @Column({nullable: true, type: "bigint"})
    "12m_buy_quantity_avg"?: number;
    @Column({nullable: true, type: "bigint"})
    "12m_buy_quantity_max"?: number;
    @Column({nullable: true, type: "bigint"})
    "12m_buy_quantity_min"?: number;

    @Column({nullable: true, type: "bigint"})
    "12m_sell_delisted"?: number;
    @Column({nullable: true, type: "bigint"})
    "12m_sell_listed"?: number;
    @Column({nullable: true, type: "bigint"})
    "12m_sell_sold"?: number;
    @Column({nullable: true, type: "bigint"})
    "12m_sell_value"?: number;
    @Column({nullable: true, type: "bigint"})
    "12m_sell_delisted_value"?: number;
    @Column({nullable: true, type: "bigint"})
    "12m_sell_price_avg"?: number;
    @Column({nullable: true, type: "bigint"})
    "12m_sell_price_max"?: number;
    @Column({nullable: true, type: "bigint"})
    "12m_sell_price_min"?: number;
    @Column({nullable: true, type: "bigint"})
    "12m_sell_quantity_avg"?: number;
    @Column({nullable: true, type: "bigint"})
    "12m_sell_quantity_max"?: number;
    @Column({nullable: true, type: "bigint"})
    "12m_sell_quantity_min"?: number;

    @Column({nullable: true, type: "bigint"})
    "3m_buy_delisted"?: number;
    @Column({nullable: true, type: "bigint"})
    "3m_buy_listed"?: number;
    @Column({nullable: true, type: "bigint"})
    "3m_buy_sold"?: number;
    @Column({nullable: true, type: "bigint"})
    "3m_buy_value"?: number;
    @Column({nullable: true, type: "bigint"})
    "3m_buy_price_avg"?: number;
    @Column({nullable: true, type: "bigint"})
    "3m_buy_price_max"?: number;
    @Column({nullable: true, type: "bigint"})
    "3m_buy_price_min"?: number;
    @Column({nullable: true, type: "bigint"})
    "3m_buy_quantity_avg"?: number;
    @Column({nullable: true, type: "bigint"})
    "3m_buy_quantity_max"?: number;
    @Column({nullable: true, type: "bigint"})
    "3m_buy_quantity_min"?: number;

    @Column({nullable: true, type: "bigint"})
    "3m_sell_delisted"?: number;
    @Column({nullable: true, type: "bigint"})
    "3m_sell_listed"?: number;
    @Column({nullable: true, type: "bigint"})
    "3m_sell_sold"?: number;
    @Column({nullable: true, type: "bigint"})
    "3m_sell_value"?: number;
    @Column({nullable: true, type: "bigint"})
    "3m_sell_delisted_value"?: number;
    @Column({nullable: true, type: "bigint"})
    "3m_sell_price_avg"?: number;
    @Column({nullable: true, type: "bigint"})
    "3m_sell_price_max"?: number;
    @Column({nullable: true, type: "bigint"})
    "3m_sell_price_min"?: number;
    @Column({nullable: true, type: "bigint"})
    "3m_sell_quantity_avg"?: number;
    @Column({nullable: true, type: "bigint"})
    "3m_sell_quantity_max"?: number;
    @Column({nullable: true, type: "bigint"})
    "3m_sell_quantity_min"?: number;

    @Column({nullable: true, type: "bigint"})
    "1m_buy_delisted"?: number;
    @Column({nullable: true, type: "bigint"})
    "1m_buy_listed"?: number;
    @Column({nullable: true, type: "bigint"})
    "1m_buy_sold"?: number;
    @Column({nullable: true, type: "bigint"})
    "1m_buy_value"?: number;
    @Column({nullable: true, type: "bigint"})
    "1m_buy_price_avg"?: number;
    @Column({nullable: true, type: "bigint"})
    "1m_buy_price_max"?: number;
    @Column({nullable: true, type: "bigint"})
    "1m_buy_price_min"?: number;
    @Column({nullable: true, type: "bigint"})
    "1m_buy_quantity_avg"?: number;
    @Column({nullable: true, type: "bigint"})
    "1m_buy_quantity_max"?: number;
    @Column({nullable: true, type: "bigint"})
    "1m_buy_quantity_min"?: number;

    @Column({nullable: true, type: "bigint"})
    "1m_sell_delisted"?: number;
    @Column({nullable: true, type: "bigint"})
    "1m_sell_listed"?: number;
    @Column({nullable: true, type: "bigint"})
    "1m_sell_sold"?: number;
    @Column({nullable: true, type: "bigint"})
    "1m_sell_value"?: number;
    @Column({nullable: true, type: "bigint"})
    "1m_sell_delisted_value"?: number;
    @Column({nullable: true, type: "bigint"})
    "1m_sell_price_avg"?: number;
    @Column({nullable: true, type: "bigint"})
    "1m_sell_price_max"?: number;
    @Column({nullable: true, type: "bigint"})
    "1m_sell_price_min"?: number;
    @Column({nullable: true, type: "bigint"})
    "1m_sell_quantity_avg"?: number;
    @Column({nullable: true, type: "bigint"})
    "1m_sell_quantity_max"?: number;
    @Column({nullable: true, type: "bigint"})
    "1m_sell_quantity_min"?: number;

    @Column({nullable: true, type: "bigint"})
    "7d_buy_delisted"?: number;
    @Column({nullable: true, type: "bigint"})
    "7d_buy_listed"?: number;
    @Column({nullable: true, type: "bigint"})
    "7d_buy_sold"?: number;
    @Column({nullable: true, type: "bigint"})
    "7d_buy_value"?: number;
    @Column({nullable: true, type: "bigint"})
    "7d_buy_price_avg"?: number;
    @Column({nullable: true, type: "bigint"})
    "7d_buy_price_max"?: number;
    @Column({nullable: true, type: "bigint"})
    "7d_buy_price_min"?: number;
    @Column({nullable: true, type: "bigint"})
    "7d_buy_quantity_avg"?: number;
    @Column({nullable: true, type: "bigint"})
    "7d_buy_quantity_max"?: number;
    @Column({nullable: true, type: "bigint"})
    "7d_buy_quantity_min"?: number;

    @Column({nullable: true, type: "bigint"})
    "7d_sell_delisted"?: number;
    @Column({nullable: true, type: "bigint"})
    "7d_sell_listed"?: number;
    @Column({nullable: true, type: "bigint"})
    "7d_sell_sold"?: number;
    @Column({nullable: true, type: "bigint"})
    "7d_sell_value"?: number;
    @Column({nullable: true, type: "bigint"})
    "7d_sell_delisted_value"?: number;
    @Column({nullable: true, type: "bigint"})
    "7d_sell_price_avg"?: number;
    @Column({nullable: true, type: "bigint"})
    "7d_sell_price_max"?: number;
    @Column({nullable: true, type: "bigint"})
    "7d_sell_price_min"?: number;
    @Column({nullable: true, type: "bigint"})
    "7d_sell_quantity_avg"?: number;
    @Column({nullable: true, type: "bigint"})
    "7d_sell_quantity_max"?: number;
    @Column({nullable: true, type: "bigint"})
    "7d_sell_quantity_min"?: number;


    @Column({nullable: true, type: "bigint"})
    "2d_buy_delisted"?: number;
    @Column({nullable: true, type: "bigint"})
    "2d_buy_listed"?: number;
    @Column({nullable: true, type: "bigint"})
    "2d_buy_sold"?: number;
    @Column({nullable: true, type: "bigint"})
    "2d_buy_value"?: number;
    @Column({nullable: true, type: "bigint"})
    "2d_buy_price_avg"?: number;
    @Column({nullable: true, type: "bigint"})
    "2d_buy_price_max"?: number;
    @Column({nullable: true, type: "bigint"})
    "2d_buy_price_min"?: number;
    @Column({nullable: true, type: "bigint"})
    "2d_buy_quantity_avg"?: number;
    @Column({nullable: true, type: "bigint"})
    "2d_buy_quantity_max"?: number;
    @Column({nullable: true, type: "bigint"})
    "2d_buy_quantity_min"?: number;

    @Column({nullable: true, type: "bigint"})
    "2d_sell_delisted"?: number;
    @Column({nullable: true, type: "bigint"})
    "2d_sell_listed"?: number;
    @Column({nullable: true, type: "bigint"})
    "2d_sell_sold"?: number;
    @Column({nullable: true, type: "bigint"})
    "2d_sell_value"?: number;
    @Column({nullable: true, type: "bigint"})
    "2d_sell_delisted_value"?: number;
    @Column({nullable: true, type: "bigint"})
    "2d_sell_price_avg"?: number;
    @Column({nullable: true, type: "bigint"})
    "2d_sell_price_max"?: number;
    @Column({nullable: true, type: "bigint"})
    "2d_sell_price_min"?: number;
    @Column({nullable: true, type: "bigint"})
    "2d_sell_quantity_avg"?: number;
    @Column({nullable: true, type: "bigint"})
    "2d_sell_quantity_max"?: number;
    @Column({nullable: true, type: "bigint"})
    "2d_sell_quantity_min"?: number;

    @Column({nullable: true, type: "bigint"})
    "1d_buy_delisted"?: number;
    @Column({nullable: true, type: "bigint"})
    "1d_buy_listed"?: number;
    @Column({nullable: true, type: "bigint"})
    "1d_buy_sold"?: number;
    @Column({nullable: true, type: "bigint"})
    "1d_buy_value"?: number;
    @Column({nullable: true, type: "bigint"})
    "1d_buy_price_avg"?: number;
    @Column({nullable: true, type: "bigint"})
    "1d_buy_price_max"?: number;
    @Column({nullable: true, type: "bigint"})
    "1d_buy_price_min"?: number;
    @Column({nullable: true, type: "bigint"})
    "1d_buy_quantity_avg"?: number;
    @Column({nullable: true, type: "bigint"})
    "1d_buy_quantity_max"?: number;
    @Column({nullable: true, type: "bigint"})
    "1d_buy_quantity_min"?: number;

    @Column({nullable: true, type: "bigint"})
    "1d_sell_delisted"?: number;
    @Column({nullable: true, type: "bigint"})
    "1d_sell_listed"?: number;
    @Column({nullable: true, type: "bigint"})
    "1d_sell_sold"?: number;
    @Column({nullable: true, type: "bigint"})
    "1d_sell_value"?: number;
    @Column({nullable: true, type: "bigint"})
    "1d_sell_delisted_value"?: number;
    @Column({nullable: true, type: "bigint"})
    "1d_sell_price_avg"?: number;
    @Column({nullable: true, type: "bigint"})
    "1d_sell_price_max"?: number;
    @Column({nullable: true, type: "bigint"})
    "1d_sell_price_min"?: number;
    @Column({nullable: true, type: "bigint"})
    "1d_sell_quantity_avg"?: number;
    @Column({nullable: true, type: "bigint"})
    "1d_sell_quantity_max"?: number;
    @Column({nullable: true, type: "bigint"})
    "1d_sell_quantity_min"?: number;



}


@Entity()
export class build {
    @PrimaryColumn()
    id: number;
    @Column()
    iso: string;
    @Column({ type: "bigint"})
    epoch: number;
}

@Entity()
export class currencies {
    @PrimaryColumn()
    id: number;
    @Column()
    description: string;
    @Column()
    firstAdded: string;
    @Column()
    icon: string;
    @Column({default: new Date().toISOString()})
    lastUpdate: string;
    @Column()
    name: string;
    @Column()
    order: number;
}

// this is an array of all the entities
export const entities = [
    achievements,
    all_info,
    build,
    currencies
];