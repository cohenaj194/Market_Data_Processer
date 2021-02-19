import {Connection, Db} from "./main";
import {achievements} from "./entities"
import {getItems} from "../config/db"


export async function convert_achievements(db: Db, pg:Connection){
    // should be able to bulk get and dump
    let items = await getItems<achievements>(db, "achievements", {});


    await pg.createQueryBuilder()
        .insert()
        .into(achievements)
        .values(items)
        .execute()
}
