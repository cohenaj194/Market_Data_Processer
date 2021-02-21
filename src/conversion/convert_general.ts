import {Connection, Db} from "./main";
import {achievements, all_info} from "./entities"
import {getItems} from "../config/db"
import {chunkArray} from "../JS/functions"


export async function convert_achievements(db: Db, pg:Connection){
    // should be able to bulk get and dump
    let items = await getItems<achievements>(db, "achievements", {});


    await pg.createQueryBuilder()
        .insert()
        .into(achievements)
        .values(items)
        .execute()
}

export async function convert_all_info(db: Db, pg:Connection){
    // should be able to bulk get and dump
    let items = await getItems<all_info>(db, "allInfo", {});

    // chunk it up
    let chunked = chunkArray<all_info>(items, 1000);
    for (let i=0;i< chunked.length;i++){
        let items_sub = chunked[i];

        await pg.createQueryBuilder()
            .insert()
            .into(all_info)
            .values(items_sub)
            .execute()
    }




}
