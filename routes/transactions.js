const custom = require("silveress_custom");

module.exports = function(ctx) {
	const db     	= ctx.db;
    const server 	= ctx.server;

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
            res.sendRaw(400, custom.beautifyJSON({error:"invalid selection"},"human"),{'Content-Type': "application/json; charset=utf-8"});
            return;
        }

        let session = await verifySession(db, req.header("session"), req);
        if(session.result === "error"){
            // session does not exist
            res.sendRaw(401, custom.beautifyJSON({result:"error",error:"Invalid session"},"human"),{'Content-Type': "application/json; charset=utf-8"});
            return;
        }
        let user = session.success;
        let accountID = req.header("accountID");

        let verification = await db.collection("accounts").find({user: user}).toArray().catch(err => res.send(500, err));
        // Checks if user exists
        if(verification.length === 0 || verification.length > 1){
            // user does not exist, or somehow multiple users
            res.sendRaw(401, custom.beautifyJSON({result:"error",error:"Invalid user"},"human"),{'Content-Type': "application/json; charset=utf-8"});
            return;
        }
        let account = verification[0];

        // checks if they have access to the game account
        if(typeof account.gameAccounts[accountID] === "undefined"){
            res.sendRaw(401, custom.beautifyJSON({result:"error",error:"No access to this account"},"human"),{'Content-Type': "application/json; charset=utf-8"});
            return;
        }

        let zeroed = new Date(new Date().setUTCHours(0, 0, 0, 0));
        let sixMonths = new Date().setDate(zeroed.getDate() - 183);
        sixMonths = new Date(sixMonths).toISOString();
        let twelveMonths = new Date().setDate(zeroed.getDate() - 365);
        twelveMonths = new Date(twelveMonths).toISOString();


        let find;
        if(account.accountLevel === 3){
            find = { user: accountID }
        }
        if(account.accountLevel === 2){
            find = { user: accountID, date:{$gte:twelveMonths} }
        }
        if(account.accountLevel === 1){
            find = { user: accountID, date:{$gte:sixMonths} }
        }

        let historyAccount = await db.collection("transactionManager").find({id: accountID}).project({ _id: 0,firstRun:0, apiKey:0}).toArray().catch(err => res.send(500, err));
        if(historyAccount.length === 0 || historyAccount.length > 1){
            // user does not exist, or somehow multiple users
            res.sendRaw(401, custom.beautifyJSON({result:"error",error:"Invalid user"},"human"),{'Content-Type': "application/json; charset=utf-8"});
            return;
        }

        db.collection(collection).find(find).project({ _id: 0,id:0}).toArray()
            .then((result) => {
                res.sendRaw(200, custom.beautifyJSON({account:historyAccount[0],result:result},beautify),{'Content-Type': "application/json; charset=utf-8"})})
            .catch(err => res.send(500, err));

        next()
    });
};

async function verifySession(db, session, req){
    let existing = await db.collection("accounts_sessions").find({session: session}).project({ _id: 0}).toArray().catch(err => console.log(500, err));
    let result = {};

    if(existing.length >1){
        result.result = "success";
        result.success = existing[0].user;

        let tmp = {};
        tmp.lastAccessed = new Date().toISOString();
        tmp.logins = existing[0].logins + 1;
        tmp.userAgent = req.headers['user-agent'];
        tmp.ip = req.headers['x-forwarded-for'];
        await db.collection("accounts_sessions").updateOne({ session: session}, { $set: tmp}, { upsert: true }).catch(err => console.log(500, err));

    }else{
        result.result = "error";
        result.error = "Invalid Session";
    }
    return result;
}