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
    festivals, raid_marketable, recipes, skins, market_minute
} from "./entities"
import {getItems} from "../config/db"
import {chunkArray} from "../JS/functions"

// logging the messages for teh end
let end_messages = [];

export async function controller_convert(db: Db, pg:Connection){
    let timer = Date.now();

    let migrations = [
        /* // these are working

        await convert_clean<all_info>(db, pg, "allInfo",all_info, "all_info", {id: {$ne: null}}),
        await convert_clean<item>(db, pg, "items",item, "item", {id: {$ne: null}}),
        await convert_bulk_steam<achievements>(db, pg, "achievements", achievements,"achievements"),
        await convert_bulk_steam<build>(db, pg, "build", build,"build"),
        await convert_bulk_steam<currencies>(db, pg, "currencies", currencies,"currencies"),
        await convert_bulk_steam<gem_store_catalog>(db, pg, "gemStoreCatalog", gem_store_catalog,"gem_store_catalog"),
        await convert_bulk_steam<gem_store_categories>(db, pg, "gemStoreCategories", gem_store_categories,"gem_store_categories"),
        await convert_bulk_steam<gem_store_index>(db, pg, "gemStoreIndex", gem_store_index,"gem_store_index"),
        await convert_bulk_steam<item_stats>(db, pg, "itemStats", item_stats,"item_stats"),
        await convert_bulk_steam<market_total>(db, pg, "marketTotals", market_total,"market_total"),
        await convert_bulk_steam<festivals>(db, pg, "misc_festivals", festivals,"festivals"),

        await convert_bulk_steam<raid_marketable>(db, pg, "misc_raidMarketable", raid_marketable,"raid_marketable"),
        await convert_bulk_steam<recipes>(db, pg, "recipes", recipes,"recipes"),
        await convert_bulk_steam<skins>(db, pg, "skins", skins,"skins"),

        await convert_bulk_steam<market_minute>(db, pg, "marketDataArchiveTemp", market_minute,"market_minute",  {type: "minute"}, 400),

         */
    ];

    Promise.all(migrations).catch(err => console.log(err))

    let total_time =  (Date.now() - timer) / 1000;
    end_messages.push({migration: "Total", items: 0, time: total_time})

    console.table(end_messages)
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

async function convert_clean<T>(db: Db, pg:Connection, collection: string,table, message: string,  find = {}, limit = 100){
    let timer = Date.now();
    // should be able to bulk get and dump
    let items = await getItems<T>(db, collection, find);

    // chunk it up
    let chunked = chunkArray<T>(items, limit);
    for (let i=0;i< chunked.length;i++){
        let items_sub = chunked[i];
        items_sub.map(item => clean(item))
        await pg.createQueryBuilder()
            .insert()
            .into(table)
            .values(items_sub)
            .execute()
            .catch((err) => {console.log(err)});
    }

    let total_time =  (Date.now() - timer) / 1000;

    // to be outputed when the indivual migration is finished
    console.log(`${message}: ${items.length} items in ${total_time}s`)

    // to be displayed at the end as a table
    end_messages.push({migration: message, items: items.length, time: total_time})
}

async function convert_bulk_steam<T>(db: Db, pg:Connection, collection: string, table, message: string, filter = {}, limit = 100){
    let timer = Date.now();

    const cursor = db.collection(collection).find(filter);

    let total = await cursor.count();
    let chunked_array: T[]  = [];
    let complete = 0;
    for await (const doc of cursor) {
        chunked_array.push(doc)
        complete += 1;

        // handle the bulked values
        if (chunked_array.length === limit){
            await pg.createQueryBuilder()
                .insert()
                .into(table)
                .values(chunked_array)
                .execute()
                .catch((err) => {console.log(err)});

            chunked_array = [];
        }
    }

    // catch tail end
    await pg.createQueryBuilder()
        .insert()
        .into(table)
        .values(chunked_array)
        .execute()
        .catch((err) => {console.log(err)});

    let total_time =  (Date.now() - timer) / 1000;

    // to be outputed when the indivual migration is finished
    console.log(`${message}: ${total} items in ${total_time}s`)

    // to be displayed at the end as a table
    end_messages.push({migration: message, items: total, time: total_time})
}