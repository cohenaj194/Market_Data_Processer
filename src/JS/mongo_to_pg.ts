import {Column, Connection, createConnection, Entity, PrimaryColumn} from "typeorm";
import dotenv from 'dotenv'
import {liftDB, addItemBulk, dataToDbArray, getItems} from "../config/db"
import "reflect-metadata";
import {chunkArray} from "./functions";

dotenv.config();
export async function liftDB_postgresql(): Promise<Connection>{
    //console.log(process.env)
    return await createConnection({
        name: new Date().toISOString(),
        type: "postgres",
        host: process.env.db_host,
        port: parseInt(process.env.db_port) || 5432,
        username: process.env.POSTGRES_USER,
        password: process.env.POSTGRES_PASSWORD,
        database: process.env.POSTGRES_DB,
        entities: [MarketDataArchiveTemp_Min],
        synchronize: true,
        logging: false
    }).catch(error => {
        console.log(error);
        process.exit(1)
    })
}


// add mroe later
export class Cutoff {
    0: number;
    0.0005: number;
    0.001: number;
    0.005: number;
    0.01: number;
    0.015: number;
    0.02: number;
    0.05: number;
    0.1: number;
    0.2: number;
    0.25: number;
    0.3: number;
    0.4: number;
    0.5: number;
}



@Entity()
export class MarketDataArchiveTemp_Min {
    // https://fallout.fandom.com/wiki/Fallout_76_legendary_effects
    @PrimaryColumn()
    id: string;

    @Column()
    date: string;

    @Column({ type: "bigint" })
    deleteDate: number;
    @Column()
    iso: string;
    @Column()
    itemID: number;
    @Column()
    lastUpdate: string;
    @Column()
    type: string;

    @Column({nullable: true})
    buy_listings: number;
    @Column({nullable: true})
    buy_price: number;
    @Column({nullable: true})
    buy_quantity: number;

    @Column("json")
    buy_cutoff_price_before: Cutoff;
    @Column("json")
    buy_cutoff_price_after: Cutoff;
    @Column("json")
    buy_cutoff_qty_before: Cutoff;
    @Column("json")
    buy_cutoff_qty_after: Cutoff;




    @Column({nullable: true})
    sell_listings: number;
    @Column({nullable: true})
    sell_price: number;
    @Column({nullable: true})
    sell_quantity: number;

    @Column("json")
    sell_cutoff_price_before: Cutoff;
    @Column("json")
    sell_cutoff_price_after: Cutoff;
    @Column("json")
    sell_cutoff_qty_before: Cutoff;
    @Column("json")
    sell_cutoff_qty_after: Cutoff;
}



interface AllInfo {
    id: number
}

// read from mongo, write to postgress

function chunks (ids: number[]):Array<Array<number>>{
    let output = [];


    return output;
}


controller().then(() => console.log("Complete")).catch((err) => console.log(err))
async function controller () {
    // lift up mongo
    let {db, client} = await liftDB()
    let pg = await liftDB_postgresql();

    let ids: number[] = await getItems<AllInfo>(db, "allInfo", { marketable: true }, { id: 1 }).then(results => results.map(item => item.id)).catch(err => {console.log(err); return []});

    console.log(ids[0], typeof ids[0])

    let complete = 0;

    let idChunked = chunkArray (ids, 500)
    for(let i=0;i<idChunked.length;i++){
        let promises = idChunked[i].map(async (id) => {

            let itemData: MarketDataArchiveTemp_Min[] = await db.collection("marketDataArchiveTemp").find({ itemID: id, type:"minute"}).toArray().catch((err) => {console.log(err);return []})
            await pg.createQueryBuilder()
                .insert()
                .into(MarketDataArchiveTemp_Min)
                .values(itemData)
                .execute();

            complete +=1;
            console.log(`Complete: ${complete}/${ids.length} Latest: ${id}`);
        })

        await Promise.all(promises)
    }



    await client.close()

}