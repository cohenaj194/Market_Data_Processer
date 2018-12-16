const rp = require("request-promise-native");
const custom = require("silveress_custom");
const bcrypt = require('bcrypt');
const data = require("../data");
let saltRounds = data.hashing;

module.exports = function(ctx) {
	const db     	= ctx.db;
    const server 	= ctx.server;

	server.post('/gw2/v1/transactions', async (req, res, next) => {
		// this will handle adding api keys for teh first time
        let key = req.header("apiKey");
        let password = req.header("password");
        let email = req.header("email");
        let verification = await rp("https://api.guildwars2.com/v2/tokeninfo?access_token="+ key).then((result)=>{return JSON.parse(result);}).catch(()=>{console.log("err");return {error:"Invalid Key",permissions:[]};});
        if(typeof verification.error !== "undefined") {
            res.sendRaw(400, custom.beautifyJSON({error:verification.error},"human"),{'Content-Type': "application/json; charset=utf-8"});
            return;
        }
        if(verification.permissions.indexOf("account") === -1){
            res.sendRaw(400, custom.beautifyJSON({error:"Missing account permission"},"human"),{'Content-Type': "application/json; charset=utf-8"});
            return;
        }
        if(verification.permissions.indexOf("tradingpost") === -1 ){
            res.sendRaw(400, custom.beautifyJSON({error:"Missing tradingpost permission"},"human"),{'Content-Type': "application/json; charset=utf-8"});
            return;
        }

        let account = await rp("https://api.guildwars2.com/v2/account?access_token="+ key).then((result)=>{return JSON.parse(result);}).catch((err)=>{console.log("err");return {error:err};});
        if(typeof account.error !== "undefined") {
            res.sendRaw(400, custom.beautifyJSON({error:account.error},"human"),{'Content-Type': "application/json; charset=utf-8"});
            return;
        }

        let existingAccount = await db.collection("transactionAccounts").find( { guid: account.id}).project({ _id: 0, email:1, password:1}).toArray().catch(err => res.send(500, err));
        if(existingAccount.length >0){
            const match = await bcrypt.compare(password, existingAccount[0].password);
            if(existingAccount[0].email !== email && match){
                res.sendRaw(401, custom.beautifyJSON({error:"Unauthorised"},"human"),{'Content-Type': "application/json; charset=utf-8"});
                return;
            }
        }
        let tmp = {};
        tmp.guid = account.id;
        tmp.accountID = account.name;
        tmp.apiKey = key;
        tmp.password = await bcrypt.hash(password, saltRounds);
        tmp.email = email;

        db.collection("transactionAccounts")
            .updateOne(
                { guid: tmp.guid },
                {
                    $set: tmp ,
                    $setOnInsert: {
                        accountLevel:1,
                        firstAdded: new Date().toISOString(),
                        lastUpdate:"",
                        nextUpdate: new Date(1).toISOString(),
                        lastScrape: "",
                        firstRun: 0,
                        donation: {private: 0, patreon: 0}
                    }
                    },
                { upsert: true }
                )
            .then(() => {res.sendRaw(200, custom.beautifyJSON({success:"API key successfully added"},"human"),{'Content-Type': "application/json; charset=utf-8"})})
            .catch((err) => {console.log(err); res.sendRaw(400, custom.beautifyJSON({error:err},"human"),{'Content-Type': "application/json; charset=utf-8"})});

        next()
    });

    server.get('/gw2/v1/transactions/:sorting/:random', async (req, res, next) => {
        let sorting = req.params.sorting.toString().toLowerCase();
        let	beautify  = req.query.beautify || "human";

        let collection = "";
        if(sorting === "buy"){
            collection = "transactionBuyCompacted"
        }
        if(sorting === "sell"){
            collection = "transactionSellCompacted"
        }
        if(collection === ""){
            res.sendRaw(400, custom.beautifyJSON({error:"invalid selection"},"human"),{'Content-Type': "application/json; charset=utf-8"});
            return;
        }

        let apiKey = req.header("apiKey");
        let password = req.header("password");
        let account = await rp("https://api.guildwars2.com/v2/account?access_token="+ apiKey).then((result)=>{return JSON.parse(result);}).catch((err)=>{console.log("err");return {error:err};});

        if(typeof account.error !== "undefined") {
            res.sendRaw(400, custom.beautifyJSON({error:account.error},"human"),{'Content-Type': "application/json; charset=utf-8"});
            return;
        }

        let verification = await db.collection("transactionAccounts").find( { guid: account.id}).project({ _id: 0,accountLevel:1, nextUpdate:1, lastUpdate:1, accountID:1, password:1 }).toArray().catch(err => res.send(500, err));
        if(verification.length === 0){
            res.sendRaw(400, custom.beautifyJSON({error:"Invalid credentials"},"human"),{'Content-Type': "application/json; charset=utf-8"});
            return;
        }
        if(verification.length > 0){
            if(typeof verification[0].password === "undefined"){
                res.sendRaw(400, custom.beautifyJSON({error:"Invalid credentials"},"human"),{'Content-Type': "application/json; charset=utf-8"});
                return;
            }
            const match = await bcrypt.compare(password, verification[0].password);
            if(!match){
                res.sendRaw(400, custom.beautifyJSON({error:"Invalid credentials"},"human"),{'Content-Type': "application/json; charset=utf-8"});
                return;
            }
            if(match){
                delete verification[0].password;
            }
        }

        let zeroed = new Date(new Date().setUTCHours(0, 0, 0, 0));
        let sixMonths = new Date().setDate(zeroed.getDate() - 183);
        sixMonths = new Date(sixMonths).toISOString();
        let twelveMonths = new Date().setDate(zeroed.getDate() - 365);
        twelveMonths = new Date(twelveMonths).toISOString();


        let find;
        if(verification[0].accountLevel === 3){
            find = { user: verification[0].accountID }
        }
        if(verification[0].accountLevel === 2){
            find = { user: verification[0].accountID, date:{$gte:twelveMonths} }
        }
        if(verification[0].accountLevel === 1){
            find = { user: verification[0].accountID, date:{$gte:sixMonths} }
        }

        db.collection(collection).find(find).project({ _id: 0,id:0}).toArray()
            .then((result) => {
                res.sendRaw(200, custom.beautifyJSON({account:verification[0],result:result},beautify),{'Content-Type': "application/json; charset=utf-8"})})
            .catch(err => res.send(500, err));

        next()
    });
};