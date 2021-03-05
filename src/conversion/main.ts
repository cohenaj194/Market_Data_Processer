// this file is to manage the conversion

import {Connection, createConnection} from "typeorm";
import dotenv from 'dotenv'
import {liftDB, Db} from "../config/db"

import { controller_convert } from "./convert_general"
import { db_entities } from "../config/db_entities";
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
        entities: db_entities,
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

    await controller_convert(db, pg);

    await client.close()
    await pg.close();

}