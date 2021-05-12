import {MongoClient, Db, FilterQuery} from "mongodb"
import config from "./config";
import {indexes, collections} from "./db_setup";

import {Connection, createConnection, DeepPartial, EntityTarget  } from "typeorm";
import dotenv from 'dotenv'
import {db_entities} from "./db_entities";
import "reflect-metadata";
// load the config
dotenv.config();

export {Connection};


// mongodb stuff start here
export {MongoClient, Db}

// interfaces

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

export async function addItemBulk<T> (db: Db, collection: string,  dbArray: BulkArray<T>, location:Error = new Error()){
    if(!collection){return}
    for (let i = 0; i < dbArray.arrays + 1; i++) {
        if (dbArray[i].length > 0) {
            await db.collection(collection).bulkWrite(dbArray[i], { ordered: false }).catch((err) => console.log(collection, err,location))
        }
    }
}

export function dataToDbArray<T> (data:Array<Partial<T>>, limit:number= 25000, accessor:string = "id", setOnInsert?:Partial<T>): BulkArray<T> {
    let tmp: BulkArray<T> = { arrays: 0, 0: [] };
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
            logging: false,
            extra: {
                max: 50
            }
        }).catch(error => {
            console.log(error);
            process.exit(1)
        })
        console.timeEnd("Connecting to Database");
    }

    public async down(){
        await this.connection.close();
    }

    public async update_bulk<T>(repo: EntityTarget<T>, items: DeepPartial<T>[], limit: number = 100000, key:string = "id"){
        let repository = this.connection.getRepository(repo);

        let saving: DeepPartial<T>[] = [];
        for(let i=0;i< items.length;i++){
            saving.push(items[i])

            if(saving.length === limit){
                // save those items
                await repository.save(saving)
                    .catch(err=> console.log(err));

                // reset the bulker
                saving = [];
            }
        }
        // catch any that werent caught on teh alst loop
        await repository.save(saving)
            .catch(err=> console.log(err));
    }

    public async get_items<T>(repo: EntityTarget<T>, query: any, project?: string[], limit?: number):Promise<T[]>{
        let repository = this.connection.getRepository(repo);

        let find_options = {where: query}
        if (project){
            find_options["select"] = project
        }

        return await repository.find(find_options).catch(err=> {console.log(err); return []})
    }


    public async delete_items<T>(repo: EntityTarget<T>, query: any, project?: string[], limit: number = 1000000, key:string = "id"){
        // bulk delete items
        // find matching items
        // bulk up
        // enact bulk

        // let items:T[] = await pg.get_items(repo, find, ["id"], 1000000);
    }
}

interface Class_Type {
    new (...args: any[]): {};
}


export function Collection<T extends { new (...args: any[]): {} }>(constructor: T) {
    return class extends constructor {
        public collection: string = constructor.name;
    };
}

export interface MongoIndex {
    [propName: string]: number
}
export function Index(indexes: MongoIndex[] | string[]){
    let indexes_tmp: MongoIndex[] = [];

    for(let i=0;i<indexes.length;i++){
        let index_sub = indexes[i];
        if(typeof index_sub === "string"){
            indexes_tmp.push({
                [index_sub]: 1
            })
        }else{
            indexes_tmp.push(index_sub)
        }
    }

    return function <T extends { new (...args: any[]): {} }>(constructor: T) {
        return class extends constructor {
            public indexes: MongoIndex[] = indexes_tmp;
        };
    }
}

export interface UpdateOne<T>{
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
export interface DeleteOne<T>{
    deleteOne: {
        filter: {
            [propName: string]: any
        }
    };
}
export interface BulkArray<T>{
    arrays: number
    [propName: number]: (UpdateOne<T>| DeleteOne<T>)[]
}
interface Projection_Sort {
    [propName: string]: number
}
export class Mongo_Manager{
    // these are public to allow the ability to create custom functions on demend
    public db: Db;
    public client: MongoClient;
    private active: boolean = false;

    constructor(){}

    // management functions
    public async lift(index:boolean=false){
        console.time("Database: Total");
        console.time("Connecting to Database");
        this.client = await MongoClient.connect(config.db.uri, { useNewUrlParser: true, useUnifiedTopology: true }).catch(async(err) => {err.misc = "MongoDB failed to connect, exiting"; await console.log(err); process.exit(1) });
        this.db = this.client.db(config.db.database);
        console.timeEnd("Connecting to Database");

        // set the flag
        this.active = true;

        // these only run if the index.ts is run
        if(index){
            console.time("Database: Creating Collections/Indexes");
            await this.init_db();
            console.timeEnd("Database: Creating Collections/Indexes");
        }
        console.timeEnd("Database: Total");
    }

    public async down(){
        await this.client.close();
        // set the flag down
        this.active = false;
    }

    test_collection<T extends Class_Type> (collection: T | string): { collection_string: string, indexes: MongoIndex[] }{
        if(typeof collection === "string"){
            return {
                collection_string: collection,
                indexes: []
            }
        }

        try {
            let collection_test = new collection();

            return {
                collection_string: collection_test["collection"],
                indexes: collection_test["indexes"] || []
            }
        } catch{
            return {
                collection_string: "",
                indexes: []
            }
        }
    }

    // indexes/colelctions
    async init_db(){
        for(let i=0;i<db_entities.length;i++){
            let {collection_string, indexes} = this.test_collection(db_entities[i]);
            if (collection_string === ""){continue}

            // set up teh collection
            await this.db.createCollection(collection_string).catch(err => console.log(err));

            // then set up teh indexes
            for(let j=0;j<indexes.length;j++){
                await this.db.collection(collection_string).createIndex(indexes[j]).catch(err => console.log(err));
            }
        }
    }



    // this can handle all teh bulk processes
    async bulk<T>(collection: string, processed: BulkArray<T>, location:Error = new Error()){
        for (let i = 0; i < processed.arrays + 1; i++) {
            if (processed[i].length > 0) {
                await this.db.collection(collection).bulkWrite(processed[i], { ordered: false }).catch((err) => console.log(collection, err,location))
            }
        }
    }

    // takes an array of items, converts it to
    public bulk_update_array<T> (data:Array<Partial<T>>, limit:number= 25000, accessor:string = "id", setOnInsert?:Partial<T>): BulkArray<T> {
        let tmp: BulkArray<T> = { arrays: 0, 0: [] };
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

    public bulk_delete_array<T> (data:T[], limit: number = 1000000, accessor: string = "id"): BulkArray<T> {
        let tmp: BulkArray<T>  = { arrays: 0, 0: [] }

        for (let j = 0; j < data.length; j++) {
            let temp: DeleteOne<T> = {
                deleteOne: {
                    filter: {
                        [accessor]: data[j][accessor]
                    }
                }
            }

            if (tmp[tmp.arrays].length < limit) {
                tmp[tmp.arrays].push(temp)
            } else {
                tmp.arrays += 1
                tmp[tmp.arrays] = [temp]
            }
        }
        return tmp
    }

    // bulk update a lot of indivual items
    public async update_bulk<T extends Class_Type>(collection: T | string, items: Partial<T>[], limit: number = 100000, accessor:string = "id"){
        // check if the db is initialised
        if(!this.active){return}

        // first check the collection
        let {collection_string} = this.test_collection(collection)
        if (collection_string === ""){return}


        // take the data
        // bulk it

        let processed = this.bulk_update_array(items, limit, accessor);

        // save it
        await this.bulk(collection_string, processed)
    }

    // ive found that I can go OOM if the quantity of items to delete is too big.
    // this si a workaround
    public async delete_bulk<T extends Class_Type>(collection: T | string, query: FilterQuery<T>, accessor:string = "id", limit: number = 100000){
        if(!this.active){return}

        // first check the collection
        let {collection_string} = this.test_collection(collection)
        if (collection_string === ""){return}

        let items_to_delete = await this.get_items(collection, query, [accessor]);

        let processed = this.bulk_delete_array(items_to_delete, limit, accessor);

        // delete them it
        await this.bulk(collection_string, processed)
    }

    // I really like just passing it in an array of strings and tehn generating teh projection
    process_project(project?: string[]): Projection_Sort{
        if(!project){
            return {
                _id: 0
            }
        }
        let tmp: Projection_Sort = {}
        for(let i=0;i<project.length;i++){
            tmp[project[i]] = 1;
        }
        return tmp;
    }

    public async get_items<T extends Class_Type>(collection: T | string, query: FilterQuery<T>, project?: string[], limit:number=0, skip:number=0, sort: Projection_Sort = {}):Promise<T[]>{
        if(!this.active){return []}

        // first check the collection
        let {collection_string} = this.test_collection(collection);
        if (collection_string === ""){return []}

        let projection = this.process_project(project);

        return this.db
            .collection(collection_string)
            .find(query)
            .project(projection)
            .skip(skip)
            .limit(limit)
            .sort(sort)
            .toArray()

            .catch((err) => {console.log(err);return []});

    }
}