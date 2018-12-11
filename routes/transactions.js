const rp      	= require("request-promise-native");
const custom 	= require("silveress_custom");

module.exports = function(ctx) {
	const db     	= ctx.db;
    const server 	= ctx.server;

	server.post('/gw2/v1/transactions', async (req, res, next) => {
		// this will handle adding api keys for teh first time
        let key = req.header("apiKey");
        let password = req.header("password");
        let verification = await rp("https://api.guildwars2.com/v2/tokeninfo?access_token="+ key).then((result)=>{return JSON.parse(result);}).catch(()=>{console.log("err");return {error:"Invalid Key",permissions:[]};});
        if(typeof verification.error !== "undefined") {
            res.sendRaw(400, custom.beautifyJSON({error:verification.error},"human"),{'Content-Type': "application/json; charset=utf-8",'Access-Control-Allow-Origin':'*'});
            return;
        }
        if(verification.permissions.indexOf("account") === -1){
            res.sendRaw(400, custom.beautifyJSON({error:"Missing account permission"},"human"),{'Content-Type': "application/json; charset=utf-8",'Access-Control-Allow-Origin':'*'});
            return;
        }
        if(verification.permissions.indexOf("tradingpost") === -1 ){
            res.sendRaw(400, custom.beautifyJSON({error:"Missing tradingpost permission"},"human"),{'Content-Type': "application/json; charset=utf-8",'Access-Control-Allow-Origin':'*'});
            return;
        }

        let account = await rp("https://api.guildwars2.com/v2/account?access_token="+ key).then((result)=>{return JSON.parse(result);}).catch((err)=>{console.log("err");return {error:err};});
        if(typeof account.error !== "undefined") {
            res.sendRaw(400, custom.beautifyJSON({error:account.error},"human"),{'Content-Type': "application/json; charset=utf-8",'Access-Control-Allow-Origin':'*'});
            return;
        }

        let tmp = {};
        tmp.guid = account.id;
        tmp.accountID = account.name;
        tmp.apiKey = key;
        tmp.password = password;
        tmp.accountLevel = 1;

        db.collection("transactionAccounts")
            .updateOne({ guid: tmp.guid }, {$set: tmp , $setOnInsert: {
                    firstAdded: new Date().toISOString(),
                    nextUpdate: new Date(1).toISOString(),
                    lastUpdate: "",
                    firstRun: 0
            }}, { upsert: true })
            .then(() => {res.sendRaw(200, custom.beautifyJSON({success:"API key successfully added"},"human"),{'Content-Type': "application/json; charset=utf-8",'Access-Control-Allow-Origin':'*'})})
            .catch((err) => {console.log(err); res.sendRaw(400, custom.beautifyJSON({error:err},"human"),{'Content-Type': "application/json; charset=utf-8",'Access-Control-Allow-Origin':'*'})});

        next()
    });

    server.get('/gw2/v1/transactions/:sorting', async (req, res, next) => {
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
            res.sendRaw(400, custom.beautifyJSON({error:"invalid selection"},"human"),{'Content-Type': "application/json; charset=utf-8",'Access-Control-Allow-Origin':'*'});
            return;
        }

        let apiKey = req.header("apiKey");
        let password = req.header("password");
        let account = await rp("https://api.guildwars2.com/v2/account?access_token="+ apiKey).then((result)=>{return JSON.parse(result);}).catch((err)=>{console.log("err");return {error:err};});

        if(typeof account.error !== "undefined") {
            res.sendRaw(400, custom.beautifyJSON({error:account.error},"human"),{'Content-Type': "application/json; charset=utf-8",'Access-Control-Allow-Origin':'*'});
            return;
        }

        let verification = await db.collection("transactionAccounts").find( { guid: account.id,password:password }).project({ _id: 0}).toArray().catch(err => res.send(500, err));
        if(verification.length === 0){
            res.sendRaw(400, custom.beautifyJSON({error:"Invalid credentials"},"human"),{'Content-Type': "application/json; charset=utf-8",'Access-Control-Allow-Origin':'*'});
            return;
        }

        db.collection(collection).find( { user: verification[0].accountID }).project({ _id: 0,id:0}).toArray()
            .then((result) => {
                res.sendRaw(200, custom.beautifyJSON(result,beautify),{'Content-Type': "application/json; charset=utf-8"})})
            .catch(err => res.send(500, err));

        next()
    });
};