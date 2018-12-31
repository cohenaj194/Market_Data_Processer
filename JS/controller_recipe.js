let startTimer = Date.now();

const rp = require("request-promise-native");
const mongodb = require('mongodb').MongoClient;
const config = require('../config');
const custom = require("silveress_custom");
const dataJson = require("../data");

let patch = process.argv[2];
patch = "true";
let ids = [];
let idsStr = [];
let updateArrayRecipes = [];

controller();
async function controller() {
    const client = await mongodb.connect(config.db.uri, {useNewUrlParser: true}).catch((err) => {console.log("error",err);process.exit(1)});
    const db = client.db(config.db.database);
    await custom.logToDB(db, dataJson.logDB,"info","controller_recipe","Start: "+(Date.now() - startTimer)/1000 +"s");
    await custom.logToDB(db, dataJson.logDB,"info","controller_recipe","Patch: "+ patch);

    let idsDB = {};
    if (patch !== "true") {
        const idsDB0 = await db.collection("recipes").find({}).project({id: 1}).toArray().catch((err) => {console.log("error", err)});
        for (let i = 0; i < idsDB0.length; i++) {idsDB[idsDB0[i].id] = true}
    }else{
        await db.collection("recipes").deleteMany({id: {$gte: 0}});
    }

    await getIDs(idsDB);
    await custom.logToDB(db, dataJson.logDB,"info","controller_recipe","getIDs: "+(Date.now() - startTimer)/1000 +"s");

    await getRecipes();
    await custom.logToDB(db, dataJson.logDB,"info","controller_recipe","getRecipes: "+(Date.now() - startTimer)/1000 +"s");

    if (updateArrayRecipes.length > 0) {
        await db.collection("recipes").bulkWrite(updateArrayRecipes, {ordered: false}).catch((err) => {console.log("error", "settingRecipes: " + err)});
    }
    await custom.logToDB(db, dataJson.logDB,"info","controller_recipe","Finish: "+(Date.now() - startTimer)/1000 +"s");
    client.close();
}

async function getURL(url){return await rp(url).then((result) => {return JSON.parse(result)}).catch((err) => {console.log(err);return []});}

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
            tmp[j].csv = {};
            tmp[j].csv.ingredients = {};
            if(typeof tmp[j].disciplines !== "undefined"){
                tmp[j].csv.disciplines = tmp[j].disciplines.join(",");
            }
            if(typeof tmp[j].flags !== "undefined"){
                tmp[j].csv.flags = tmp[j].flags.join(",");
            }
            if(typeof tmp[j].ingredients !== "undefined"){
                for(let k=0;k<tmp[j].ingredients.length;k++){
                    tmp[j].csv.ingredients[k+1] = {id:tmp[j].ingredients[k].item_id,quantity:tmp[j].ingredients[k].count};
                }
            }
            tmp[j].lastUpdated = new Date().toISOString();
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