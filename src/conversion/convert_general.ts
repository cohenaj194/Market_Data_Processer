import {Connection, Db} from "./main";
import {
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
} from "../config/db_entities"

// logging the messages for teh end
let end_messages = [];

export async function controller_convert(db: Db, pg:Connection){
    let timer = Date.now();

    let migrations = [
        ///* // these are working

        await convert_bulk_steam<All_Info>(db, pg, "allInfo", All_Info,"all_info", {id: {$ne: null}}, undefined, true),
        await convert_bulk_steam<Item>(db, pg,  "items",Item, "item", {id: {$ne: null}}, undefined, true),
        await convert_bulk_steam<Achievements>(db, pg, "achievements", Achievements,"achievements"),
        await convert_bulk_steam<Build>(db, pg, "build", Build,"build"),
        await convert_bulk_steam<Currencies>(db, pg, "currencies", Currencies,"currencies"),
        await convert_bulk_steam<Gem_Store_Catalog>(db, pg, "gemStoreCatalog", Gem_Store_Catalog,"gem_store_catalog"),
        await convert_bulk_steam<Gem_Store_Categories>(db, pg, "gemStoreCategories", Gem_Store_Categories,"gem_store_categories"),
        await convert_bulk_steam<Gem_Store_Index>(db, pg, "gemStoreIndex", Gem_Store_Index,"gem_store_index"),
        await convert_bulk_steam<Item_Stats>(db, pg, "itemStats", Item_Stats,"item_stats"),
        await convert_bulk_steam<Market_Total>(db, pg, "marketTotals", Market_Total,"market_total"),
        await convert_bulk_steam<Festivals>(db, pg, "misc_festivals", Festivals,"festivals"),

        await convert_bulk_steam<Raid_Marketable>(db, pg, "misc_raidMarketable", Raid_Marketable,"raid_marketable"),
        await convert_bulk_steam<Recipes>(db, pg, "recipes", Recipes,"recipes"),
        await convert_bulk_steam<Skins>(db, pg, "skins", Skins,"skins"),

        await convert_bulk_steam<Market_Minute>(db, pg, "marketDataArchiveTemp", Market_Minute,"market_minute",  {type: "minute"}, 400),
        await convert_bulk_steam<Market_Hour>(db, pg, "marketDataArchiveTemp", Market_Hour,"market_hour",  {type: "hour"}, 2000, true),
        // */

        await convert_bulk_steam_market(db, pg, "marketDataArchive", Market_Day,"market_day",  {}, 2000),
    ];

    await Promise.all(migrations).catch(err => console.log(err))

    let total_time =  (Date.now() - timer) / 1000;
    end_messages.push({migration: "Total", items: 0, time: total_time})

    console.table(end_messages)
}

function clean_up(object){
    for (const [key, value] of Object.entries(object)) {
        //console.log(`${key}: ${value}`);
        if (typeof value === "number"){
            if (isNaN(value)){
                object[key] = 0
            }
            if (value === Infinity){
                object[key] = 0
            }
            if (value === -Infinity){
                object[key] = 0
            }
        }
    }
    return object
}

async function convert_bulk_steam<T>(db: Db, pg:Connection, collection: string, table, message: string, filter = {}, limit: number = 100, clean: boolean = false){
    let timer = Date.now();

    const cursor = db.collection(collection).find(filter);

    let total = await cursor.count();
    let chunked_array: T[]  = [];
    let complete = 0;
    for await (const doc of cursor) {
        if (clean){
            chunked_array.push(clean_up(doc))
        }else{
            chunked_array.push(doc)
        }

        complete += 1;

        // handle the bulked values
        if (chunked_array.length === limit){
            await pg.createQueryBuilder()
                .insert()
                .into(table)
                .values(chunked_array)
                .execute()
                .catch((err) => {console.log(err)});

            chunked_array = []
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




class market_day_old_0 {
    id: string;
    date: string;
    itemID: number;
    count: number;

    buy_quantity_min: number;
    buy_quantity_max: number;
    buy_quantity_total: number;

    buy_price_min: number;
    buy_price_max: number;
    buy_price_total: number;

    buy_velocity: number;


    sell_quantity_min: number;
    sell_quantity_max: number;
    sell_quantity_total: number;

    sell_price_min: number;
    sell_price_max: number;
    sell_price_total: number;

    sell_velocity: number;
}


class market_day_old_1 extends market_day_old_0 {
    buy_listed: number;
    buy_delisted: number;
    buy_sold: number;
    buy_value: number;

    sell_listed: number;
    sell_delisted: number;
    sell_sold: number;
    sell_value: number;
}

class market_day_old_2 {
    id: string;
    date: string;
    itemID: number;
    count: number;

    buy_quantity_min: number;
    buy_quantity_max: number;
    buy_quantity_total: number;

    buy_price_min: number;
    buy_price_max: number;
    buy_price_total: number;

    sell_quantity_min: number;
    sell_quantity_max: number;
    sell_quantity_total: number;

    sell_price_min: number;
    sell_price_max: number;
    sell_price_total: number;
}



// this is exclusivly for market data
async function convert_bulk_steam_market(db: Db, pg:Connection, collection: string, table, message: string, filter = {}, limit: number = 100){
    //await pg.dropDatabase();


    let timer = Date.now();

    const cursor = db.collection(collection).find(filter);

    let total = await cursor.count();
    let chunked_array: Market_Day[]  = [];
    let complete = 0;
    for await (const doc of cursor) {
       // console.log(doc)
        let doc_new: Market_Day;

        // check if it is in the correct format
        if (typeof doc.buy_velocity !== "undefined"){
            if (typeof doc.buy_listed === "undefined"){
                // if buy_velocity then market_day_old_0
               // console.log("convert_market_day_old_0")
                doc_new = convert_market_day_old_0(doc as market_day_old_0)
            }else{
                // if also buy_listed tehn market_day_old_1
               // console.log("convert_market_day_old_1")
                doc_new = convert_market_day_old_1(doc as market_day_old_1)
            }
        } else {
            if (typeof doc.buy_count === "undefined"){
               // console.log("convert_market_day_old_1")
                doc_new = convert_market_day_old_2(doc as market_day_old_2)
            }else{
                // no processing
                //console.log("unchanged")
                doc_new = doc;
            }
        }
        //console.log(doc_new)
        // going to clean it regardless
        if (typeof doc_new.itemID !== "undefined"){
            chunked_array.push(clean_up(doc_new))
        }


        complete += 1;

        // handle the bulked values
        if (chunked_array.length === limit){
            await pg.createQueryBuilder()
                .insert()
                .into(Market_Day)
                .values(chunked_array)
                .onConflict(`("id") DO NOTHING`)
                .execute()
                .catch((err) => {console.log(err)});

            chunked_array = []
        }
    }

    // catch tail end
    await pg.createQueryBuilder()
        .insert()
        .into(Market_Day)
        .values(chunked_array)
        .onConflict(`("id") DO NOTHING`)
        .execute()
        .catch((err) => {console.log(err)});

    let total_time =  (Date.now() - timer) / 1000;

    // to be outputed when the indivual migration is finished
    console.log(`${message}: ${total} items in ${total_time}s`)

    // to be displayed at the end as a table
    end_messages.push({migration: message, items: total, time: total_time})
}

function convert_market_day_old_0 (old: market_day_old_0 ): Market_Day {
    let {
        count, date, id, itemID,

        buy_price_max, buy_price_min, buy_price_total,
        buy_quantity_max, buy_quantity_min, buy_quantity_total,
        buy_velocity,

        sell_price_max, sell_price_min, sell_price_total,
        sell_quantity_max, sell_quantity_min, sell_quantity_total, sell_velocity

    } = old;

    return {
        id: id,

        date: date,
        itemID: itemID,
        count: count,

        buy_count: count,
        buy_delisted: 0,
        buy_listed: 0,
        buy_price_avg: Math.round(buy_price_total/count),
        buy_price_max: buy_price_max,
        buy_price_min: buy_price_min,
        buy_price_stdev: 0,
        buy_quantity_avg: Math.round(buy_quantity_total/count),
        buy_quantity_max: buy_quantity_max,
        buy_quantity_min: buy_quantity_min,
        buy_quantity_stdev: 0,
        buy_sold: buy_velocity,
        buy_value: 0,

        sell_count: count,
        sell_delisted: 0,
        sell_delisted_value: 0,
        sell_listed: 0,
        sell_price_avg: Math.round(sell_price_total/count),
        sell_price_max: sell_price_max,
        sell_price_min: sell_price_min,
        sell_price_stdev: 0,
        sell_quantity_avg: Math.round(sell_quantity_total/count),
        sell_quantity_max: sell_quantity_max,
        sell_quantity_min: sell_quantity_min,
        sell_quantity_stdev: 0,
        sell_sold: sell_velocity,
        sell_value: 0
    };
}
function convert_market_day_old_1 (old: market_day_old_1 ): Market_Day {
    let {
        count, date, id, itemID,

        buy_price_max, buy_price_min, buy_price_total,
        buy_quantity_max, buy_quantity_min, buy_quantity_total,

        sell_price_max, sell_price_min, sell_price_total,
        sell_quantity_max, sell_quantity_min, sell_quantity_total,

        // specific for market_day_old_1
        buy_delisted, buy_listed, buy_sold, buy_value, sell_delisted, sell_listed, sell_sold, sell_value

    } = old;

    return {
        id: id,

        date: date,
        itemID: itemID,
        count: count,

        buy_count: count,
        buy_delisted: buy_delisted,
        buy_listed: buy_listed,
        buy_price_avg: Math.round(buy_price_total/count),
        buy_price_max: buy_price_max,
        buy_price_min: buy_price_min,
        buy_price_stdev: 0,
        buy_quantity_avg: Math.round(buy_quantity_total/count),
        buy_quantity_max: buy_quantity_max,
        buy_quantity_min: buy_quantity_min,
        buy_quantity_stdev: 0,
        buy_sold: buy_sold,
        buy_value: buy_value,

        sell_count: count,
        sell_delisted: sell_delisted,
        sell_delisted_value: 0,
        sell_listed: sell_listed,
        sell_price_avg: Math.round(sell_price_total/count),
        sell_price_max: sell_price_max,
        sell_price_min: sell_price_min,
        sell_price_stdev: 0,
        sell_quantity_avg: Math.round(sell_quantity_total/count),
        sell_quantity_max: sell_quantity_max,
        sell_quantity_min: sell_quantity_min,
        sell_quantity_stdev: 0,
        sell_sold: sell_sold,
        sell_value: sell_value
    };
}

function convert_market_day_old_2 (old: market_day_old_2 ): Market_Day {
    let {
        count, date, id, itemID,

        buy_price_max, buy_price_min, buy_price_total,
        buy_quantity_max, buy_quantity_min, buy_quantity_total,

        sell_price_max, sell_price_min, sell_price_total,
        sell_quantity_max, sell_quantity_min, sell_quantity_total,

    } = old;

    return {
        id: id,

        date: date,
        itemID: itemID,
        count: count,

        buy_count: count,
        buy_delisted: 0,
        buy_listed: 0,
        buy_price_avg: Math.round(buy_price_total/count),
        buy_price_max: buy_price_max,
        buy_price_min: buy_price_min,
        buy_price_stdev: 0,
        buy_quantity_avg: Math.round(buy_quantity_total/count),
        buy_quantity_max: buy_quantity_max,
        buy_quantity_min: buy_quantity_min,
        buy_quantity_stdev: 0,
        buy_sold: 0,
        buy_value: 0,

        sell_count: count,
        sell_delisted: 0,
        sell_delisted_value: 0,
        sell_listed: 0,
        sell_price_avg: Math.round(sell_price_total/count),
        sell_price_max: sell_price_max,
        sell_price_min: sell_price_min,
        sell_price_stdev: 0,
        sell_quantity_avg: Math.round(sell_quantity_total/count),
        sell_quantity_max: sell_quantity_max,
        sell_quantity_min: sell_quantity_min,
        sell_quantity_stdev: 0,
        sell_sold: 0,
        sell_value: 0,
    };
}