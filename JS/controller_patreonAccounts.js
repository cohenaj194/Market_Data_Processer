let startTimer = Date.now();

const rp = require("request-promise-native");
const mongodb = require('mongodb').MongoClient;
const config = require('../config');
const data = require('../data');

controller();
async function controller() {
    const client = await mongodb.connect(config.db.uri, {useNewUrlParser: true}).catch((err) => {console.log("error",err);process.exit(1)});
    const db = client.db(config.db.database);

    let url ="https://www.patreon.com/api/oauth2/v2/campaigns/"+data.patreon.page+"/members?fields%5Bmember%5D=email,lifetime_support_cents,currently_entitled_amount_cents,patron_status";
    let options = {uri: url, headers:{Authorization:"Bearer "+data.patreon.key}};
    let patreons = await rp(options).then((response)=> {return JSON.parse(response)} ).catch(err => console.log(err));

    let patreonList = patreons.data;
    console.log(patreons.data[0].attributes)
    for(let i=0;i<patreonList.length;i++){
        let email = patreonList[i].attributes.email;
        let patreonCurrent = patreonList[i].attributes.currently_entitled_amount_cents;
        let patreonLifetime = patreonList[i].attributes.lifetime_support_cents;
        let status = patreonList[i].attributes.patron_status;
        //if(status !== "active_patron"){continue;}
        let account = await db.collection("transactionAccounts").find({email:email}).project({_id: 0}).toArray().catch((err) => {console.log("error", err)});
        console.log(account)
        if(account.length ===0){continue;}
        let newTier = getAccountTierPerment(account[0].donation, patreonCurrent, patreonLifetime);
        // no need to do anything
        if(newTier === account[0].accountLevel){continue;}
        // update the tier
        // also set next update to now

        let tmp;
        if(newTier > account[0].accountLevel){
            tmp = {nextUpdate: new Date(1).toISOString()};

        }
        // update the tier
        // next time it is scraped it will update teh time accordly
        if(newTier < account[0].accountLevel){
            tmp = {};
        }
        tmp.accountLevel=newTier;
        tmp.donation=account[0].donation;
        tmp.donation.patreon = patreonLifetime;

        await db.collection("transactionAccounts").updateOne(
            {guid:account[0].guid},
            {$set: tmp},
            {upsert:true})
            .catch((err) => {console.log(err)});
    }


    console.log("info", "Build: Time taken "+(Date.now() - startTimer)/1000 +"s");
    client.close();
}


function getAccountTierPerment(donation, patreonCurrent, patreonLifetime){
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