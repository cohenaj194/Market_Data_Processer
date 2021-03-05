// this file is to manage the conversion

import {
    liftDB, Db,
    liftDB_postgresql, Connection
} from "../config/db"
import { controller_convert } from "./convert_general"

export {Connection, Db};



main().then(() => console.log("Complete")).catch((err) => console.log(err))
async function main () {
    // lift up mongo
    let {db, client} = await liftDB()
    let pg = await liftDB_postgresql();

    await controller_convert(db, pg);

    await client.close()
    await pg.close();

}