import {Connection, Db} from "./main";
import {
    achievements,
    all_info,
    build,
    currencies,
    gem_store_catalog,
    gem_store_categories,
    gem_store_index,
    item_stats,
    item,
    market_total,
    festivals, raid_marketable, recipes, skins
} from "./entities"
import {getItems} from "../config/db"
import {chunkArray} from "../JS/functions"

export async function controller_convert(db: Db, pg:Connection){
    //await convert_achievements(db, pg);
    //await convert_all_info(db, pg);
    //await convert_build(db, pg);
    //await convert_currencies(db, pg);
    //await convert_gem_store_catalog(db, pg);
    //await convert_gem_store_categories(db, pg);
    //await convert_gem_store_index(db, pg);
    //await convert_item_stats(db, pg);
    //await convert_item(db, pg);
    //await convert_market_total(db, pg)
    //await convert_festivals(db, pg);
    //await convert_raid_marketable(db, pg);
    //await convert_recipes(db, pg);
    //await convert_skins(db, pg);
}

async function convert_achievements(db: Db, pg:Connection){
    // should be able to bulk get and dump
    let items = await getItems<achievements>(db, "achievements", {});


    await pg.createQueryBuilder()
        .insert()
        .into(achievements)
        .values(items)
        .execute()
}

async function convert_all_info(db: Db, pg:Connection){
    // should be able to bulk get and dump
    let items = await getItems<all_info>(db, "allInfo", {});

    // chunk it up
    let chunked = chunkArray<all_info>(items, 100);
    for (let i=0;i< chunked.length;i++){
        let items_sub = chunked[i];
        items_sub.map(item => clean(item))
        await pg.createQueryBuilder()
            .insert()
            .into(all_info)
            .values(items_sub)
            .execute()
    }




}


function clean(object){
    for (const [key, value] of Object.entries(object)) {
        //console.log(`${key}: ${value}`);
        if (typeof value === "number"){
            if (isNaN(value)){
                delete object[key]
            }
            if (value === Infinity){
                delete object[key]
            }
            if (value === -Infinity){
                delete object[key]
            }
        }
    }
    return object
}

async function convert_build(db: Db, pg:Connection){
    // should be able to bulk get and dump
    let items = await getItems<build>(db, "build", {});


    await pg.createQueryBuilder()
        .insert()
        .into(build)
        .values(items)
        .execute()
}

async function convert_currencies(db: Db, pg:Connection){
    // should be able to bulk get and dump
    let items = await getItems<currencies>(db, "currencies", {});


    await pg.createQueryBuilder()
        .insert()
        .into(currencies)
        .values(items)
        .execute()
}


async function convert_gem_store_catalog(db: Db, pg:Connection){
    // should be able to bulk get and dump
    let items = await getItems<gem_store_catalog>(db, "gemStoreCatalog", {});


    await pg.createQueryBuilder()
        .insert()
        .into(gem_store_catalog)
        .values(items)
        .execute()
        .catch(() => {})
}

async function convert_gem_store_categories(db: Db, pg:Connection){
    // should be able to bulk get and dump
    let items = await getItems<gem_store_categories>(db, "gemStoreCategories", {});


    await pg.createQueryBuilder()
        .insert()
        .into(gem_store_categories)
        .values(items)
        .execute()
        .catch(() => {})
}

async function convert_gem_store_index(db: Db, pg:Connection){
    // should be able to bulk get and dump
    let items = await getItems<gem_store_index>(db, "gemStoreIndex", {});


    await pg.createQueryBuilder()
        .insert()
        .into(gem_store_index)
        .values(items)
        .execute()
        .catch(() => {})
}

async function convert_item_stats(db: Db, pg:Connection){
    // should be able to bulk get and dump
    let items = await getItems<item_stats>(db, "itemStats", {});


    await pg.createQueryBuilder()
        .insert()
        .into(item_stats)
        .values(items)
        .execute()
        .catch(() => {})
}

async function convert_item(db: Db, pg:Connection){
    // should be able to bulk get and dump
    let items = await getItems<item>(db, "items", {});

    // chunk it up
    let chunked = chunkArray<item>(items, 100);
    for (let i=0;i< chunked.length;i++){
        let items_sub = chunked[i];
        items_sub.map(item => clean(item))
        await pg.createQueryBuilder()
            .insert()
            .into(item)
            .values(items_sub)
            .execute()
    }
}


async function convert_market_total(db: Db, pg:Connection){
    // should be able to bulk get and dump
    let items = await getItems<market_total>(db, "marketTotals", {});


    await pg.createQueryBuilder()
        .insert()
        .into(market_total)
        .values(items)
        .execute()
        .catch(() => {})
}

async function convert_festivals(db: Db, pg:Connection){
    // should be able to bulk get and dump
    let items = await getItems<festivals>(db, "misc_festivals", {});

    await pg.createQueryBuilder()
        .insert()
        .into(festivals)
        .values(items)
        .execute()
        .catch(() => {})
}

async function convert_raid_marketable(db: Db, pg:Connection){
    // should be able to bulk get and dump
    let items = await getItems<raid_marketable>(db, "misc_raidMarketable", {});

    await pg.createQueryBuilder()
        .insert()
        .into(raid_marketable)
        .values(items)
        .execute()
        .catch(() => {})
}

async function convert_recipes(db: Db, pg:Connection){
    // should be able to bulk get and dump
    let items = await getItems<recipes>(db, "recipes", {});

    // chunk it up
    let chunked = chunkArray<recipes>(items, 100);
    for (let i=0;i< chunked.length;i++){
        await pg.createQueryBuilder()
            .insert()
            .into(recipes)
            .values(chunked[i])
            .execute()
            .catch(() => {})
    }
}

async function convert_skins(db: Db, pg:Connection){
    // should be able to bulk get and dump
    let items = await getItems<skins>(db, "skins", {});

    // chunk it up
    let chunked = chunkArray<skins>(items, 100);
    for (let i=0;i< chunked.length;i++){
        await pg.createQueryBuilder()
            .insert()
            .into(skins)
            .values(chunked[i])
            .execute()
            .catch(() => {})
    }
}