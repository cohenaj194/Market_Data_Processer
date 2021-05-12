// this file is to manage the conversion
import {DB_Manager} from "../config/db"
import { controller_convert } from "./convert_general"

main().then(() => console.log("Complete")).catch((err) => console.log(err))
async function main () {
    let dbManager = new DB_Manager();
    await dbManager.lift(true)

    // converting from old mongo to new mongo
    await controller_convert(dbManager);

   // await client.close()
   await dbManager.down();

}