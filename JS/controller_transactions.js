let startTimer = Date.now();

const rp = require("request-promise-native");
const mongodb = require('mongodb').MongoClient;
const config = require('../config');

let updateArrayItemDataBuy = {arrays:0,0:[]};
let updateArrayItemDataSell= {arrays:0,0:[]};

async function getURL(url){return await rp(url).then((result) => {return JSON.parse(result)}).catch((err) => {console.log(err);return []});}

controller();
async function controller() {
    const client = await mongodb.connect(config.db.uri, {useNewUrlParser: true}).catch((err) => {console.log("error",err);process.exit(1)});
    const db = client.db(config.db.database);

    // get all accounts with a next update older than now, excludes new accounts
    let accounts = await db.collection("transactionAccounts").find({nextUpdate:{$lte:new Date().toISOString()},firstRun:{$eq:2}}).toArray().catch((err) => {console.log("error", err)});
    console.log("info", "Transactions: Time taken to accounts "+(Date.now() - startTimer)/1000 +"s");
    await getTransacations(accounts, db, false);

    // This picks up all teh new accounts
    let newAccounts = await db.collection("transactionAccounts").find({nextUpdate:{$lte:new Date().toISOString()},firstRun:{$eq:0}}).toArray().catch((err) => {console.log("error", err)});
    console.log("info", "Transactions: Time taken to newAccounts "+(Date.now() - startTimer)/1000 +"s");
    await getTransacations(newAccounts, db, true);


    console.log("info", "Transactions: Time taken to DB_Buy "+(Date.now() - startTimer)/1000 +"s");
    for(let i=0;i<updateArrayItemDataBuy.arrays+1;i++){
        if (updateArrayItemDataBuy[i].length > 0) {
            await db.collection("transactionBuy").bulkWrite(updateArrayItemDataBuy[i], {ordered: false}).catch((err) => {console.log("error", "settingItems: " + err)});
        }
    }
    console.log("info", "Transactions: Time taken to DB_Sell "+(Date.now() - startTimer)/1000 +"s");
    for(let i=0;i<updateArrayItemDataSell.arrays+1;i++){
        if (updateArrayItemDataSell[i].length > 0) {
            await db.collection("transactionSell").bulkWrite(updateArrayItemDataSell[i], {ordered: false}).catch((err) => {console.log("error", "settingItems: " + err)});
        }
    }

    console.log("info", "Transactions: Time taken "+(Date.now() - startTimer)/1000 +"s");
    client.close();
}
async function processTransactions(account,type){
    let tmp = {};
    let lastDate = account.lastUpdate;
    let start = 1;

    let temp = [];
    let initial = await rp({uri:"https://api.guildwars2.com/v2/commerce/transactions/history/"+type+"?page_size=200&page=0&access_token="+ account.apiKey, resolveWithFullResponse: true}).catch((err) => {console.log(err);return []});

    let initialData = JSON.parse(initial.body);
    for(let j=0;j<initialData.length;j++){
        if(lastDate <= initialData[j].purchased){
            temp.push(initialData[j]);
        }
    }
    if(temp.length < initialData.length){
        start = initial.headers["x-page-total"];
    }

    for(let j=start;j<initial.headers["x-page-total"];j++){
        let page = await getURL("https://api.guildwars2.com/v2/commerce/transactions/history/"+type+"?page_size=200&page="+j+"&access_token="+ account.apiKey);
        let counter = 0;
        for(let k=0;k<page.length;k++){
            if(lastDate <= page[k].purchased){
                temp.push(page[k]);
                counter++
            }
        }
        if(counter < page.length){
            break;
        }
    }

    tmp.latestDate = initialData[0].purchased;
    tmp.data = temp;
    return tmp;
}

async function getTransacations(accounts, db, newAccount){
	for(let i=0;i<accounts.length;i++) {
	    if(newAccount){
	        // 1 means it is being processed and it wont be caught up in teh next db sweep
            await db.collection("transactionAccounts").updateOne({guid: accounts[i].guid}, {$set: {firstRun: 1}}, {upsert: true}).catch((err) => {console.log("error", "settingItems: " + err)});
        }

        let buyData = await processTransactions(accounts[i], "buys");
        let sellData = await processTransactions(accounts[i], "sells");

        let firstDate = "";
        if (sellData.latestDate < buyData.latestDate) {
            firstDate = sellData.latestDate
        } else {
            firstDate = buyData.latestDate
        }

        for (let j = 0; j < buyData.data.length; j++) {
            buyData.data[j].user = accounts[i].accountID;
            let updateParameter = {
                updateOne: {
                    "filter": {"id": buyData.data[j].id},
                    "update": {$set: buyData.data[j]},
                    "upsert": true
                }
            };
            if (updateArrayItemDataBuy[updateArrayItemDataBuy.arrays].length < 25000) {
                updateArrayItemDataBuy[updateArrayItemDataBuy.arrays].push(updateParameter)
            } else {
                updateArrayItemDataBuy.arrays += 1;
                updateArrayItemDataBuy[updateArrayItemDataBuy.arrays] = [updateParameter]
            }
        }
        for (let j = 0; j < sellData.data.length; j++) {
            sellData.data[j].user = accounts[i].accountID;
            let updateParameter = {
                updateOne: {
                    "filter": {"id": sellData.data[j].id},
                    "update": {$set: sellData.data[j]},
                    "upsert": true
                }
            };
            if (updateArrayItemDataSell[updateArrayItemDataSell.arrays].length < 25000) {
                updateArrayItemDataSell[updateArrayItemDataSell.arrays].push(updateParameter)
            } else {
                updateArrayItemDataSell.arrays += 1;
                updateArrayItemDataSell[updateArrayItemDataSell.arrays] = [updateParameter]
            }
        }

        // Sets teh vars for scraping, what time to go back to as well as what time to do the next scrape.
        // Also flags it as done first run
        await db.collection("transactionAccounts")
            .updateOne({guid: accounts[i].guid}, {$set: {lastUpdate: firstDate,nextUpdate: getNextUpdate(accounts[i].accountLevel,newAccount),firstRun:2}}, {upsert: true})
            .catch((err) => {console.log("error", "settingItems: " + err)});
    }
}

function getNextUpdate(level, newAccount){
    let now = new Date();

    switch (level) {
        case 1: now.setHours(now.getHours()+1); break;
        default: now.setHours(now.getHours()+24);
    }
    if(newAccount){
        // when first added it randomises the time it is called for teh future
        now.setMinutes(Math.floor(Math.random() * 59));
    }

    return now.toISOString();
}