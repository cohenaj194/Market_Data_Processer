let startTimer = Date.now();

const rp = require("request-promise-native");
const mongodb = require('mongodb').MongoClient;
const config = require('../config');
const patch = process.argv[2];

let ids = [];
let idsStr = [];
let updateArrayRecipes = [];

controller();
async function controller() {
    const client = await mongodb.connect(config.db.uri, {useNewUrlParser: true}).catch((err) => {console.log("error",err);process.exit(1)});
    const db = client.db(config.db.database);

    let idsDB = {};
    if (patch !== "true") {
        const idsDB0 = await db.collection("recipes").find({}).project({id: 1}).toArray().catch((err) => {console.log("error", err)});
        for (let i = 0; i < idsDB0.length; i++) {idsDB[idsDB0[i].id] = true}
    }else{
        await db.collection("recipes").deleteMany({id: {$gte: 0}});
    }

    await getIDs(idsDB);
    await getRecipes();
    if (updateArrayRecipes.length > 0) {
        console.log("info", "Recipes: Time taken to DB "+(Date.now() - startTimer)/1000 +"s");
        await db.collection("recipes").bulkWrite(updateArrayRecipes, {ordered: false}).catch((err) => {
            console.log("error", "settingRecipes: " + err)
        });
    }

    console.log("info", "Recipes: Time taken "+(Date.now() - startTimer)/1000 +"s");
    client.close();
}

async function getURL(url){
    return await rp(url)
        .then((result) => {
            return JSON.parse(result)
        })
        .catch((err) => {
            console.log(err);
            return []
        });
}

async function getIDs(idsDB){
	ids = await getURL("https://api.guildwars2.com/v2/recipes");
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
		tmp = await getURL("https://api.guildwars2.com/v2/recipes?ids="+idsStr[i]);
		for(let j=0;j<tmp.length;j++){
            updateArrayRecipes.push({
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