let startTimer = Date.now();

const rp = require("request-promise-native");
const mongodb = require('mongodb').MongoClient;
const config = require('../config');
const data = require('../data');
const custom = require("silveress_custom");

controller();
async function controller() {
    const client = await mongodb.connect(config.db.uri, {useNewUrlParser: true}).catch((err) => {console.log("error",err);process.exit(1)});
    const db = client.db(config.db.database);
    await custom.logToDB(db, data.logDB,"info","controller_accounts","Start: "+(Date.now() - startTimer)/1000 +"s");

    await custom.logToDB(db, data.logDB,"info","controller_accounts","setPatreonInfo: "+(Date.now() - startTimer)/1000 +"s");
    await setPatreonInfo (db);

    await custom.logToDB(db, data.logDB,"info","controller_accounts","setPrivateInfo: "+(Date.now() - startTimer)/1000 +"s");
    await setPrivateInfo (db);

    await custom.logToDB(db, data.logDB,"info","controller_accounts","setCustomInfo: "+(Date.now() - startTimer)/1000 +"s");
    await setCustomInfo (db);

    await custom.logToDB(db, data.logDB,"info","controller_accounts","setAccountsLevel: "+(Date.now() - startTimer)/1000 +"s");
    await setAccountsLevel(db);

    await custom.logToDB(db, data.logDB,"info","controller_accounts","Finish: "+(Date.now() - startTimer)/1000 +"s");
    console.log("info", "Patreon: Time taken "+(Date.now() - startTimer)/1000 +"s");
    client.close();
}

function getAccountTierPermanent(donation, patreonCurrent, patreonLifetime){
    let tier;

    // Figure out tier from current cents
    let monthly = patreonCurrent/100;

    if(monthly ===0){
        tier = 1
    }
    if(0 < monthly && monthly <=1){
        tier = 2
    }
    if(1 < monthly){
        tier = 3
    }

    let total = donation.private + (patreonLifetime/100);
    if(total >= 12 && total < 24){
        tier = 2
    }
    if(total >= 24 ){
        tier = 3
    }

    if(typeof donation.custom !== "undefined"){
        if(donation.custom > tier){
            tier = donation.custom;
        }
    }
    return tier;
}

async function setCustomInfo (db){
    let accounts = await db.collection("accounts").find({"donation.custom":{$gt:0}}).project({_id: 0}).toArray().catch((err) => {console.log("error", err)});

    for(let i=0;i<accounts.length;i++){
        let account = accounts[i];
        if(account.donation.custom > account.accountLevel){
            await db.collection("accounts").updateOne({user:account.user}, {$set: {accountLevel:account.donation.custom}}, {upsert:true}).catch((err) => {console.log(err)});
        }
    }
}

async function setPrivateInfo (db){
    let accounts = await db.collection("accounts").find({"donation.private":{$gt:0}}).project({_id: 0}).toArray().catch((err) => {console.log("error", err)});

    for(let i=0;i<accounts.length;i++){
        let account = accounts[i];
        let privateLevel = getAccountTierPermanent(accounts[i].donation, 0, 0);
        if(privateLevel > account.accountLevel){
            await db.collection("accounts").updateOne({user:account.user}, {$set: {accountLevel:privateLevel}}, {upsert:true}).catch((err) => {console.log(err)});
        }
    }
}

async function setPatreonInfo (db){
    let url ="https://www.patreon.com/api/oauth2/v2/campaigns/"+data.patreon.page+"/members?fields%5Bmember%5D=email,lifetime_support_cents,currently_entitled_amount_cents,patron_status";
    let options = {uri: url, headers:{Authorization:"Bearer "+data.patreon.key}};
    let patreons = await rp(options).then((response)=> {return JSON.parse(response)} ).catch(err => console.log(err));
    let patreonList = patreons.data;
    for(let i=0;i<patreonList.length;i++){
        let email = patreonList[i].attributes.email;
        let patreonCurrent = patreonList[i].attributes.currently_entitled_amount_cents;
        let patreonLifetime = patreonList[i].attributes.lifetime_support_cents;

        let accounts = await db.collection("accounts").find({email:email}).project({_id: 0}).toArray().catch((err) => {console.log("error", err)});
        // no account of that email
        if(accounts.length ===0){continue;}
        // account exists, calculate new tier
        let account = accounts[0];
        let newTier = getAccountTierPermanent(account.donation, patreonCurrent, patreonLifetime);
        // tier the same, no change
        if(newTier === account.accountLevel){continue;}

        let tmp = {};
        tmp.accountLevel = newTier;
        tmp.donation = account.donation;
        tmp.donation.patreon = patreonLifetime;

        await db.collection("accounts").updateOne({user:account.user}, {$set: tmp}, {upsert:true}).catch((err) => {console.log(err)});
    }
}

async function setAccountsLevel(db){
    let allTransactionAccountsRaw = await db.collection("transactionManager").find({firstRun:{$eq:2}}).toArray().catch((err) => {console.log("error", err)});
    let allTransactionAccounts = {};

    let allGameIDS = [];
    for(let i=0;i<allTransactionAccountsRaw.length;i++){
        allTransactionAccounts[allTransactionAccountsRaw[i].id] = allTransactionAccountsRaw[i];
        allTransactionAccounts[allTransactionAccountsRaw[i].id]._accountLevel = allTransactionAccounts[allTransactionAccountsRaw[i].id].accountLevel;
        allTransactionAccounts[allTransactionAccountsRaw[i].id].accountLevel = 0;
        allTransactionAccounts[allTransactionAccountsRaw[i].id].changed = false;
        allGameIDS.push(allTransactionAccountsRaw[i].id);
    }

    let allAccounts = await db.collection("accounts").find({}).project({_id: 0}).toArray().catch((err) => {console.log("error", err)});

    for(let i=0;i<allAccounts.length;i++){
        let userAccount = allAccounts[i];
        let gameIDs = Object.keys(userAccount.gameAccounts);

        for(let j=0;j<gameIDs.length;j++){
			if(typeof allTransactionAccounts[gameIDs[j]] !== "undefined"){
				if(userAccount.accountLevel === allTransactionAccounts[gameIDs[j]]._accountLevel){
					continue;
				}

				if(userAccount.accountLevel > allTransactionAccounts[gameIDs[j]].accountLevel){
					allTransactionAccounts[gameIDs[j]].accountLevel = userAccount.accountLevel;
					allTransactionAccounts[gameIDs[j]].changed = true;
				}
			}
        }
    }

    let update = {arrays:0,0:[]};
    for(let i=0;i<allGameIDS.length;i++){
        if(!allTransactionAccounts[allGameIDS[i]].changed){
            continue;
        }

        // change nothing
        if(allTransactionAccounts[allGameIDS[i]]._accountLevel === allTransactionAccounts[allGameIDS[i]].accountLevel){
            continue;
        }

        let tmp = {accountLevel: allTransactionAccounts[allGameIDS[i]].accountLevel};
        // level went up
        if(allTransactionAccounts[allGameIDS[i]].accountLevel > allTransactionAccounts[allGameIDS[i]]._accountLevel){
            let nextUpdate = new Date(allTransactionAccounts[allGameIDS[i]].nextUpdate);
            nextUpdate.setHours(nextUpdate.getHours()-75);
            tmp.nextUpdate = nextUpdate.toISOString();
        }

        let updateParameter = {
            updateOne: {
                "filter": {id: allGameIDS[i]},
                "update": {$set: tmp},
                "upsert": true
            }
        };

        let limit = 20000;
        if (update[update.arrays].length < limit) {
            update[update.arrays].push(updateParameter)
        } else {
            update.arrays += 1;
            update[update.arrays] = [updateParameter]
        }

    }

    for(let i=0;i<update.arrays+1;i++){
        if (update[i].length > 0) {
            await db.collection("transactionManager").bulkWrite(update[i], {ordered: false}).catch((err) => {console.log("error", "settingItems: " + err)});
        }
    }
}