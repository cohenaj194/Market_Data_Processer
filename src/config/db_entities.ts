import {Column, Entity, Index, PrimaryColumn} from "typeorm";
import "reflect-metadata";


interface Achievements_Mongo_Tiers {
    count: number;
    points: number;
}
interface Achievements_Mongo_Rewards {
    type: number;
    id?: number;
    count?: number;
    region?: string;
}
interface Achievements_Mongo_Bits {
    type: string;
    id?: number;
    text?: string;
}

@Entity()
export class Achievements {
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
    tiers: Achievements_Mongo_Tiers[];
    @Column({nullable: true, type: "jsonb"})
    prerequisites?: number[];
    @Column({nullable: true, type: "jsonb"})
    rewards?: Achievements_Mongo_Rewards[];
    @Column({nullable: true, type: "jsonb"})
    bits?: Achievements_Mongo_Bits[];
    @Column({nullable: true})
    point_cap?: number;

    @Column({default: new Date().toISOString()})
    firstAdded?: string;
    @Column({default: new Date().toISOString()})
    lastUpdate: string;
}


export class Cutoff {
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


export class All_Info_Snatch_It {
    buy: number;
    sell: number;
    quantity: number;
}
export class All_Info_Snipe_It {
    buyMin: number;
    buyMax: number;
    quantity: number;
    avgBuyPrice: number;
    sellPrice: number;
}

@Entity()
export class All_Info {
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

    charm?: string;
    upgrade1?: number;
    upgrade2?: number;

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

    // these two are for recording when the Item was first/last seen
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
    snatchIt: All_Info_Snatch_It;
    @Column({nullable: true, type: "jsonb"})
    snipeIt?: All_Info_Snipe_It;

    @Column({nullable: true, type: "bigint"})
    buy_listings?: number;
    @Column({nullable: true, type: "bigint"})
    buy_price?: number;
    @Column({nullable: true, type: "bigint"})
    buy_quantity?: number;

    @Column({nullable: true, type: "jsonb"})
    buy_cutoff_price?: Cutoff;
    @Column({nullable: true, type: "jsonb"})
    sell_cutoff_price?: Cutoff;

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
export class Build {
    @PrimaryColumn()
    id: number;
    @Column({default: new Date().toISOString()})
    iso: string;
    @Column({ type: "bigint", default: Date.now()})
    epoch: number;
}

@Entity()
export class Currencies {
    @PrimaryColumn()
    id: number;
    @Column()
    description: string;
    @Column({default: new Date().toISOString()})
    firstAdded?: string;
    @Column()
    icon: string;
    @Column({default: new Date().toISOString()})
    lastUpdate: string;
    @Column()
    name: string;
    @Column()
    order: number;
}

export class gem_store_catalog_categoryLifespans_items {
    start: string;
    end: string;
}

export class gem_store_catalog_categoryLifespans {
    [propName: string]: gem_store_catalog_categoryLifespans_items[]
}

export class gem_store_catalog_categoryLifespans_old {
    category: string;
    start: string;
    end: string;
}

export class gem_store_catalog_contents {
    disablePreview: boolean;
    guid: string;
    quantity: number;
}
export class gem_store_catalog_passwords {
    [propName: string]: string
}
@Entity()
export class Gem_Store_Catalog {
    @PrimaryColumn()
    uuid: string;
    @Column()
    blurb: string
    @Column({type: "jsonb", default: []})
    categories?: string[]

    @Column({type: "jsonb", default: []})
    categoriesOld?: string[];

    @Column({type: "jsonb", default: {}})
    categoryLifespans?: gem_store_catalog_categoryLifespans;

    @Column({type: "jsonb", default: []})
    categoryLifespansOld?: gem_store_catalog_categoryLifespans_old[];

    @Column({nullable: true})
    contentGuid: string;

    @Column({type: "jsonb", nullable: true})
    contents?: gem_store_catalog_contents[];

    @Column({nullable: true})
    dataId?: number;

    @Column()
    description: string;

    @Column({type: "jsonb"})
    excludedFeatures: number[];

    @Column({default: new Date().toISOString()})
    firstAdded?: string;

    @Column({nullable: true})
    gemPrice?: number;

    @Column({nullable: true})
    gemStoreBannerItem?: string;

    @Column({nullable: true})
    giftable?: boolean;

    @Column({nullable: true})
    hide?: boolean;

    @Column()
    imageHash: string;

    @Column({nullable: true})
    itemGuid?: string;

    @Column({nullable: true})
    latestEndDate?: string;
    @Column({nullable: true})
    latestStartDate?: string;

    @Column()
    name: string;

    @Column({type: "jsonb", nullable: true})
    passwords?: gem_store_catalog_passwords;

    @Column({nullable: true})
    randomchance?: boolean

    @Column({type: "jsonb"})
    requiredFeatures: number[];

    @Column()
    requirementMissing: string;

    @Column({nullable: true})
    returning?: boolean;

    @Column({nullable: true})
    sku?: number;

    @Column()
    type: string;
}

export class gem_store_categories_childLifespans_element{
    start: string;
    end: string;
}
export class gem_store_categories_childLifespans {
    [propName: string]: gem_store_categories_childLifespans_element[] | undefined;
}

export class gem_store_categories_featuredItemLifespan {
    [propName: string]: gem_store_categories_childLifespans_element[] | undefined;
}

@Entity()
export class Gem_Store_Categories {
    @PrimaryColumn()
    uuid: string;

    @Column()
    addendum: string;

    @Column({type: "jsonb"})
    childCategories: string[];

    @Column({nullable: true, type: "jsonb"})
    childLifespans?: gem_store_categories_childLifespans

    @Column()
    description: string;

    @Column()
    displayname: string;


    @Column({nullable: true, type: "jsonb"})
    featuredItemLifespan?: gem_store_categories_featuredItemLifespan

    @Column({type: "jsonb"})
    featuredItems: string[];

    @Column({default: new Date().toISOString()})
    firstAdded?: string;

    @Column()
    name: string;

    @Column({type: "jsonb"})
    parentCategories: string[];
}

@Entity()
export class Gem_Store_Index {
    @PrimaryColumn()
    build: number;

    @Column({type: "jsonb"})
    items: string[];
}

export class item_stats_attributes {
    attribute: string;
    multiplier: number;
    value: number;
}

@Entity()
export class Item_Stats {
    @PrimaryColumn()
    id: number;

    @Column({type: "jsonb"})
    attributes: item_stats_attributes[];

    @Column({default: new Date().toISOString()})
    firstAdded?: string;

    @Column({default: new Date().toISOString()})
    lastUpdate: string;

    @Column()
    name: string;
}

export class item_upgrades {
    item_id: number;
    upgrade: string;
}

@Entity()
export class Item {
    @PrimaryColumn()
    id: number;

    @Column()
    chat_link: string;

    @Column({nullable: true})
    default_skin?: number;

    @Column({nullable: true})
    description?: string;

    @Column({nullable: true})
    description_de?: string;
    @Column({nullable: true})
    description_es?: string;
    @Column({nullable: true})
    description_fr?: string;


    // not going to map this out entirely
    @Column({nullable: true, type: "jsonb"})
    details?: any;

    @Column({default: new Date().toISOString()})
    firstAdded?: string;
    @Column({default: new Date().toISOString()})
    lastUpdate?: string;

    @Column({ type: "jsonb"})
    flags: string[];

    @Column({ type: "jsonb"})
    game_types: string[];

    @Column({nullable: true})
    icon?: string;

    @Column()
    level: number;

    @Column()
    name: string;

    @Column({nullable: true})
    name_de?: string;
    @Column({nullable: true})
    name_es?: string;
    @Column({nullable: true})
    name_fr?: string;

    @Column()
    rarity: string;

    @Column({ type: "jsonb"})
    restrictions: string[];

    @Column()
    type: string;

    @Column({nullable: true, type: "jsonb"})
    upgrades_from: item_upgrades[];
    @Column({nullable: true, type: "jsonb"})
    upgrades_into: item_upgrades[];

    @Column()
    vendor_value: number;
}

// leave marketdata stuff till the end

// marketDataArchive


// this is what it looks like just after obtaining the data
@Entity()
export class Market_Minute {
    // this is a combination of date and id
    @PrimaryColumn()
    id: string;
    @Column()
    @Index()
    date: string;

    @Column({ type: "bigint" })
    @Index()
    deleteDate: number;
    @Column()
    iso: string;
    @Column()
    @Index()
    itemID: number;
    @Column()
    lastUpdate: string;

    // all ones here are the same type
    //@Column()
    //type: string;

    @Column({nullable: true})
    buy_listings: number;
    @Column({nullable: true})
    buy_price: number;
    @Column({nullable: true})
    buy_quantity: number;

    @Column("jsonb")
    buy_cutoff_price_before: Cutoff;
    @Column("jsonb")
    buy_cutoff_price_after: Cutoff;
    @Column("jsonb")
    buy_cutoff_qty_before: Cutoff;
    @Column("jsonb")
    buy_cutoff_qty_after: Cutoff;




    @Column({nullable: true})
    sell_listings: number;
    @Column({nullable: true})
    sell_price: number;
    @Column({nullable: true})
    sell_quantity: number;

    @Column("jsonb")
    sell_cutoff_price_before: Cutoff;
    @Column("jsonb")
    sell_cutoff_price_after: Cutoff;
    @Column("jsonb")
    sell_cutoff_qty_before: Cutoff;
    @Column("jsonb")
    sell_cutoff_qty_after: Cutoff;

}

// almost final step, fairly simple one in comparion to the enxt one
export abstract class Market_Base {
    // this is a combination of date and id, same asa the minute above
    @PrimaryColumn()
    id: string;
    @Column()
    @Index()
    date: string;

    //@Column({ type: "bigint" })
    //@Index()
    //deleteDate: number;
    @Column()
    @Index()
    itemID: number;
    // all ones here are the same type
    //@Column()
    //type: string;
    count: number;


    @Column()
    buy_count: number;
    @Column()
    buy_delisted: number;
    @Column()
    buy_listed: number;
    @Column()
    buy_price_avg: number;
    @Column()
    buy_price_max: number;
    @Column()
    buy_price_min: number;
    @Column({type: "float"})
    buy_price_stdev: number;
    @Column()
    buy_quantity_avg: number;
    @Column()
    buy_quantity_max: number;
    @Column()
    buy_quantity_min: number;
    @Column({type: "float"})
    buy_quantity_stdev: number;
    @Column()
    buy_sold: number;
    @Column({ type: "bigint" })
    buy_value: number;



    @Column()
    sell_count: number;
    @Column()
    sell_delisted: number;
    @Column({ type: "bigint" })
    sell_delisted_value: number;
    @Column()
    sell_listed: number;
    @Column()
    sell_price_avg: number;
    @Column()
    sell_price_max: number;
    @Column()
    sell_price_min: number;
    @Column({type: "float"})
    sell_price_stdev: number;
    @Column()
    sell_quantity_avg: number;
    @Column()
    sell_quantity_max: number;
    @Column()
    sell_quantity_min: number;
    @Column({type: "float"})
    sell_quantity_stdev: number;
    @Column()
    sell_sold: number;
    @Column({ type: "bigint" })
    sell_value: number;
}

// this is exactly the same as the abvse
@Entity()
export class Market_Hour extends Market_Base {
    // this is only on the hour one
    @Column({ type: "bigint" })
    @Index()
    deleteDate: number;
}

@Entity()
@Index(["itemID", "date"])
export class Market_Day extends Market_Base {}
// marketDataArchiveTemp

// this is the totals for the entire market
@Entity()
export class Market_Total {
    @PrimaryColumn()
    date: string;
    @Column()
    count: number;

    @Column()
    buy_delisted: number;
    @Column()
    buy_listed: number;
    @Column()
    buy_sold: number;
    @Column({type: "bigint"})
    buy_value: number;

    @Column()
    sell_delisted: number;
    @Column({type: "bigint"})
    sell_delisted_value: number;
    @Column()
    sell_listed: number;
    @Column()
    sell_sold: number;
    @Column({type: "bigint"})
    sell_value: number;
}

@Entity()
export class Festivals {
    @PrimaryColumn()
    row: number;
    @Column()
    year: number;
    @Column()
    festival: string;
    @Column()
    start: string;
    @Column()
    end: string;
    @Column()
    type: string;
    @Column()
    id: number;
    @Column({type: "float"})
    quantity: number;
}

@Entity()
export class Raid_Marketable {
    @PrimaryColumn()
    row: number;

    @Column()
    cost: number;
    @Column()
    currency: string;
    @Column()
    gold: number;
    @Column()
    id: number;
}


export class Recipes_Guild_Ingredients {
    count: number;
    upgrade_id: number;
}
export class Recipes_Ingredients {
    count: number;
    item_id: number;
}
@Entity()
export class Recipes {
    @PrimaryColumn()
    id: number;

    @Column({nullable: true})
    achievement_id?: number;

    @Column({nullable: true})
    chat_link?: string;

    @Column({type: "jsonb"})
    disciplines: string[];


    @Column({default: new Date().toISOString()})
    firstAdded?: string;
    @Column({default: new Date().toISOString()})
    lastUpdate?: string;

    @Column({nullable: true, type: "jsonb"})
    flags?: string[];

    @Column({nullable: true, type: "jsonb"})
    guild_ingredients?: Recipes_Guild_Ingredients[];

    @Column({type: "jsonb"})
    ingredients: Recipes_Ingredients[];

    @Column({nullable: true})
    min_rating?: number;

    @Column({nullable: true})
    name?: string;

    @Column({type: "float"})
    output_item_count: number;

    @Column()
    output_item_id: number;

    @Column({nullable: true})
    output_upgrade_id?: number;

    @Column({nullable: true})
    time_to_craft_ms?: number;

    @Column()
    type: string;
}

// rust style
class skins_details_dye_slots_default {
    color_id: number;
    material: string;
}
class skins_details_dye_slots_overrides {
    [propName: string]:skins_details_dye_slots_default[]
}
class skins_details_dye_slots {
    default: skins_details_dye_slots_default[];
    overrides: skins_details_dye_slots_overrides;
}
class skins_details {
    damage_type?: string;
    dye_slots?: skins_details_dye_slots;
}

@Entity()
export class Skins {
    @PrimaryColumn()
    id: number;

    @Column({nullable: true})
    description?: string;

    @Column({nullable: true, type: "jsonb"})
    details?: skins_details;

    @Column({type: "jsonb"})
    flags: string[];

    @Column({nullable: true})
    icon?: string;

    @Column()
    name: string;

    @Column()
    rarity: string;

    @Column({type: "jsonb"})
    restrictions: string[];

    @Column()
    type: string;

    @Column({default: new Date().toISOString()})
    firstAdded?: string;
    @Column({default: new Date().toISOString()})
    lastUpdate?: string;
}

// this is an array of all the entities
export const db_entities = [
    Achievements,
    All_Info,
    Build,
    Currencies,
    Gem_Store_Catalog,
    Gem_Store_Categories,
    Gem_Store_Index,
    Item_Stats,
    Item,

    Market_Total,
    Festivals,
    Raid_Marketable,
    Recipes,
    Skins,


    Market_Minute,
    Market_Hour,
    Market_Day
];