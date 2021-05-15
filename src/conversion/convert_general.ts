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
import {DB_Manager} from "../config/db";

// logging the messages for teh end
let end_messages = [];

export async function controller_convert(dbManager: DB_Manager){
    let timer = Date.now();

    let migrations = [
        ///* // these are working

        await convert_bulk_stream(dbManager, "allInfo", All_Info, "id", {id: {$ne: null}}),
        await convert_bulk_stream(dbManager, "items",Item, "id",  {id: {$ne: null}}),

        await convert_bulk_stream(dbManager, "achievements", Achievements),
        await convert_bulk_stream(dbManager, "build", Build),
        await convert_bulk_stream(dbManager, "currencies", Currencies),
        await convert_bulk_stream(dbManager, "gemStoreCatalog", Gem_Store_Catalog, "uuid"),
        await convert_bulk_stream(dbManager, "gemStoreCategories", Gem_Store_Categories, "uuid"),
        await convert_bulk_stream(dbManager, "gemStoreIndex", Gem_Store_Index, "uuid"),
        await convert_bulk_stream(dbManager, "itemStats", Item_Stats),
        await convert_bulk_stream(dbManager, "marketTotals", Market_Total, "date"),
        await convert_bulk_stream(dbManager, "misc_festivals", Festivals, "row"),

        await convert_bulk_stream(dbManager, "misc_raidMarketable", Raid_Marketable, "row"),
        await convert_bulk_stream(dbManager, "recipes", Recipes),
        await convert_bulk_stream(dbManager, "skins", Skins),

        await convert_bulk_stream(dbManager, "marketDataArchiveTemp", Market_Minute,  "id", {type: "minute"}, 400),
        await convert_bulk_stream(dbManager, "marketDataArchiveTemp", Market_Hour,  "id", {type: "hour"},  400),
        // */

        await convert_bulk_steam_market(dbManager, "marketDataArchive", Market_Day,  {}, "id", 400),
    ];

    await Promise.all(migrations).catch(err => console.log(err))

    let total_time =  (Date.now() - timer) / 1000;
    end_messages.push({migration: "Total", items: 0, time: total_time})

    console.table(end_messages)
}

async function convert_bulk_stream<T>(dbManager: DB_Manager, collection: string, collection_new: new () => T, accessor: string = "id", filter = {},  limit: number = 100){
    let timer = Date.now();

    const cursor = dbManager.db.collection(collection).find(filter);

    let total = await cursor.count();
    let chunked_array: T[]  = [];
    let complete = 0;
    for await (const doc of cursor) {
        // no need to copy this over
        delete doc["_id"]

        chunked_array.push(doc)

        complete += 1;

        // handle the bulked values
        if (chunked_array.length === limit){
            await dbManager.update_bulk(collection_new, chunked_array, undefined, accessor);

            // reset the array again
            chunked_array = [];
        }
    }

    // catch tail end
    await dbManager.update_bulk(collection_new, chunked_array, undefined, accessor);

    let total_time =  (Date.now() - timer) / 1000;

    let message = new collection_new()["collection"]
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
async function convert_bulk_steam_market(dbManager: DB_Manager, collection: string, collection_new: new () => Market_Day, filter = {}, accessor: string = "id", limit: number = 100){
    //await dbManager.dropDatabase();


    let timer = Date.now();

    const cursor = dbManager.db.collection(collection).find(filter);

    let total = await cursor.count();
    let chunked_array: Market_Day[]  = [];
    let complete = 0;
    for await (const doc of cursor) {
        // no need to copy this over
        delete doc["_id"]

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
            chunked_array.push(doc)
        }


        complete += 1;

        // handle the bulked values
        if (chunked_array.length === limit){
            await dbManager.update_bulk(collection_new, chunked_array, undefined, accessor);

            chunked_array = []
        }
    }

    // catch tail end
    await dbManager.update_bulk(collection_new, chunked_array, undefined, accessor);

    let total_time =  (Date.now() - timer) / 1000;

    let message = new collection_new()["collection"]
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