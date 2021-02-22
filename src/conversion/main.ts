// this file is to manage the conversion

import {Connection, createConnection} from "typeorm";
import dotenv from 'dotenv'
import {liftDB, Db} from "../config/db"

import {
    convert_achievements,
    convert_all_info,
    convert_build,
    convert_currencies,
    convert_gem_store_catalog,
    convert_gem_store_categories, convert_gem_store_index, convert_item, convert_item_stats
} from "./convert_general"
import { entities } from "./entities";
import "reflect-metadata";

export {Connection, Db};


dotenv.config();
export async function liftDB_postgresql(): Promise<Connection>{
    return await createConnection({
        name: new Date().toISOString(),
        type: "postgres",
        host: process.env.db_host,
        port: parseInt(process.env.db_port) || 5432,
        username: process.env.POSTGRES_USER,
        password: process.env.POSTGRES_PASSWORD,
        database: process.env.POSTGRES_DB,
        entities: entities,
        synchronize: true,
        logging: false
    }).catch(error => {
        console.log(error);
        process.exit(1)
    })
}



main().then(() => console.log("Complete")).catch((err) => console.log(err))
async function main () {
    // lift up mongo
    let {db, client} = await liftDB()
    let pg = await liftDB_postgresql();

    //await convert_achievements(db, pg);
    //await convert_all_info(db, pg);
    //await convert_build(db, pg);
    //await convert_currencies(db, pg);
    //await convert_gem_store_catalog(db, pg);
    //await convert_gem_store_categories(db, pg);
    //await convert_gem_store_index(db, pg);
    //await convert_item_stats(db, pg);
    await convert_item(db, pg);

    await client.close()
    await pg.close();

}