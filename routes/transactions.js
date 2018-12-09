const rp      	= require("request-promise-native");
const custom 	= require("silveress_custom");

module.exports = function(ctx) {
	const db     	= ctx.db;
    const server 	= ctx.server;

	server.post('/gw2/v1/transactions', async (req, res, next) => {
		// this will handle adding api keys for teh first time
        let data = req.body;
        let verification = await rp("https://api.guildwars2.com/v2/tokeninfo?access_token="+ data.key).then((result)=>{return JSON.parse(result);}).catch(()=>{console.log("err");return {error:"Invalid Key",permissions:[]};});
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

        let account = await rp("https://api.guildwars2.com/v2/account?access_token="+ data.key).then((result)=>{return JSON.parse(result);}).catch((err)=>{console.log("err");return {error:err};});
        if(typeof account.error !== "undefined") {
            res.sendRaw(400, custom.beautifyJSON({error:account.error},"human"),{'Content-Type': "application/json; charset=utf-8",'Access-Control-Allow-Origin':'*'});
            return;
        }

        let tmp = {};
        tmp.guid = account.id;
        tmp.accountID = account.name;
        tmp.apiKey = data.key;
        tmp.password = data.password;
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
};