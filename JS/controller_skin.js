let startTimer = Date.now();

const rp = require("request-promise-native");
const mongodb = require('mongodb').MongoClient;
const config = require('../config');
const custom = require("silveress_custom");
const dataJson = require("../data");
const patch = process.argv[2];

let ids = [];
let idsStr = [];
let updateArrayItems = [];

controller();
async function controller() {
    const client = await mongodb.connect(config.db.uri, {useNewUrlParser: true}).catch((err) => {console.log("error",err);process.exit(1)});
    const db = client.db(config.db.database);
    await custom.logToDB(db, dataJson.logDB,"info","controller_skins","Start: "+(Date.now() - startTimer)/1000 +"s");
    await custom.logToDB(db, dataJson.logDB,"info","controller_skins","Patch: "+ patch);

    let idsDB = {};
    if (patch !== "true") {
        const idsDB0 = await db.collection("skins").find({}).project({id: 1}).toArray().catch((err) => {console.log("error", err)});
        for (let i = 0; i < idsDB0.length; i++) {idsDB[idsDB0[i].id] = true}
    }

    await getIDs(idsDB);
    await custom.logToDB(db, dataJson.logDB,"info","controller_skins","getIDs: "+(Date.now() - startTimer)/1000 +"s");

    await getRecipes();
    await custom.logToDB(db, dataJson.logDB,"info","controller_skins","getRecipes: "+(Date.now() - startTimer)/1000 +"s");

    if (updateArrayItems.length > 0) {
        console.log("info", "Skins: Time taken to DB "+(Date.now() - startTimer)/1000 +"s");
        await db.collection("skins").bulkWrite(updateArrayItems, {ordered: false}).catch((err) => {console.log("error", "settingSkins: " + err)});
    }

    await custom.logToDB(db, dataJson.logDB,"info","controller_skins","Finish: "+(Date.now() - startTimer)/1000 +"s");
    client.close();
}

async function getURL(url){return await rp(url).then((result) => {return JSON.parse(result)}).catch((err) => {console.log(err);return []});}

async function getIDs(idsDB){
	ids = await getURL("https://api.guildwars2.com/v2/skins");
    let tmp = [];
    for(let i=0;i<ids.length;i++){
        if(idsDB[ids[i]] !== true){
            if(tmp.length < 200){
                tmp.push(ids[i])
            }else{
                idsStr.push(tmp.join(","));
                tmp = [ids[i]]
            }
        }
    }
	if(tmp.length>0){idsStr.push(tmp.join(","))}
}

async function getRecipes(){
	let tmp = [];
	for(let i=0;i<idsStr.length;i++){
		tmp = await getURL("https://api.guildwars2.com/v2/skins?ids="+idsStr[i]);
		for(let j=0;j<tmp.length;j++){
            updateArrayItems.push({
                updateOne :
                    {
                        "filter" : { "id" : tmp[j].id },
                        "update" : {
                            $set: tmp[j],
                            $setOnInsert: {firstAdded: new Date().toISOString()}
                        },
                        "upsert" : true
                    }
            })
		}
	}
}