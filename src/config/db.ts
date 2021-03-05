import {MongoClient, Db} from "mongodb"
import config from "./config";
import {indexes, collections} from "./db_setup";

import {Connection, createConnection, EntityTarget} from "typeorm";
import dotenv from 'dotenv'
import { db_entities } from "./db_entities";
import "reflect-metadata";
// load the config
dotenv.config();

export {Connection};


// mongodb stuff start here
export {MongoClient, Db}

// interfaces
interface UpdateOne<T>{
    updateOne: {
        filter: {
            [propName: string]: any
        }
        update: {
            $set: Partial<T>
            $setOnInsert?: Partial<T>
        }
        upsert: boolean
    }
}
interface DataToDbArray<T>{
    arrays: number
    [propName: number] : UpdateOne<T>[]
}
export interface LiftDb {
    db: Db,
    client: MongoClient
}

export async function liftDB (index:boolean=false): Promise<LiftDb>{
    console.time("Connecting to Database");
    let client = await MongoClient.connect(config.db.uri, { useNewUrlParser: true, useUnifiedTopology: true }).catch(async(err) => {err.misc = "MongoDB failed to connect, exiting"; await console.log(err); process.exit(1) });
    let db = client.db(config.db.database);
    console.timeEnd("Connecting to Database");

    // these only run if the index.ts is run
    if(index){
        console.time("Creating: Collections");
        await collections(db);
        console.timeEnd("Creating: Collections");

        console.time("Creating: Indexes");
        await indexes(db);
        console.timeEnd("Creating: Indexes");
    }

    return {db, client}
}

export async function addItem<T>(db: Db, collection:string, item:Partial<T>, field:string = "id"){
    if(!collection){return}
    let find = {
        [field]: item[field]
    }
    return await db.collection(collection).updateOne(find, {$set: item}, {upsert: true})
}

export async function addItemBulk<T> (db: Db, collection: string,  dbArray: DataToDbArray<T>, location:Error = new Error()){
    if(!collection){return}
    for (let i = 0; i < dbArray.arrays + 1; i++) {
        if (dbArray[i].length > 0) {
            await db.collection(collection).bulkWrite(dbArray[i], { ordered: false }).catch((err) => console.log(collection, err,location))
        }
    }
}

export function dataToDbArray<T> (data:Array<Partial<T>>, limit:number= 25000, accessor:string = "id", setOnInsert?:Partial<T>): DataToDbArray<T> {
    let tmp: DataToDbArray<T> = { arrays: 0, 0: [] };
    for (let j = 0; j < data.length; j++) {
        let temp: UpdateOne<T> = {
            updateOne: {
                filter:{
                    [accessor]: data[j][accessor]
                },
                update: {
                    $set: data[j]
                },
                upsert: true
            }
        };

        if (setOnInsert) {
            temp.updateOne.update["$setOnInsert"] = setOnInsert
        }
        if (tmp[tmp.arrays].length < limit) {
            tmp[tmp.arrays].push(temp)
        } else {
            tmp.arrays += 1;
            tmp[tmp.arrays] = [temp]
        }
    }
    return tmp
}


export async function deleteItem(db: Db, collection:string, item:string, field:string = "id"){
    if(!collection){return}
    let find = {};
    find[field] = item;
    return await db.collection(collection).deleteOne(find);
}
export async function deleteItems (db: Db, collection:string, deletionQuery:object) {
    await db.collection(collection).deleteMany(deletionQuery)
}

export async function getItems<T>(db: Db, collection:string,find:object = {}, project:object = {_id:0}, skip:number=0, limit:number =0,sort:object = {}):Promise<Array<T>>{
    if(!collection){return []}
    return db.collection(collection).find(find).project(project).skip(skip).limit(limit).sort(sort).toArray().catch((err) => {console.log(err);return []})
}

// new postgres functions start here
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


export class PG_Manager{
    private connection: Connection;

    constructor(){}

    public async lift(){
        console.time("Connecting to Database");
        this.connection = await createConnection({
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
        console.timeEnd("Connecting to Database");
    }

    public async down(){
        await this.connection.close();
    }

    public async update_bulk<T>(repo: EntityTarget<T>, items: T[], limit: number = 100000){
        let repository = this.connection.getRepository(repo);

        let saving: T[] = [];
        for(let i=0;i< items.length;i++){
            saving.push(items[i])

            if(saving.length === limit){
                // save those items
                await repository.save(items)
                    .catch(err=> console.log(err));

                // reset the bulker
                saving = [];
            }
        }
        // catch any that werent caught on teh alst loop
        await repository.save(items)
            .catch(err=> console.log(err));
    }


}