const rp = require("request-promise-native");
const custom = require("silveress_custom");
const bcrypt = require('bcrypt');
const data = require("../data");
let saltRounds = data.hashing;

module.exports = function(ctx) {
    const db     	= ctx.db;
    const server 	= ctx.server;

    server.get('/gw2/v1/website/login', async (req, res, next) => {
        let user = req.header("user");
        let password = req.header("password");

        let verification = await db.collection("accounts").find({user: user}).project({ _id: 0, password:1}).toArray().catch(err => res.send(500, err));

        let tmp = {};
        if(verification.length === 0){
            if(typeof password === "undefined"){
                res.sendRaw(401, custom.beautifyJSON({result:"error",error:"Please set a password"},"human"),{'Content-Type': "application/json; charset=utf-8"});
                return;
            }
            console.log(password,saltRounds);
            // this username does not exist
            tmp.user = user;
            tmp.password = await bcrypt.hash(password, saltRounds);
            tmp.accountLevel = 1;
            tmp.firstAdded = new Date().toISOString();
            tmp.donation = {private: 0, patreon: 0, custom:0};
            tmp.gameAccounts = {};
            tmp.email = "";
        }
        if(verification.length === 1){
            const match = await bcrypt.compare(password, verification[0].password);
            if(!match){
                res.sendRaw(401, custom.beautifyJSON({result:"error",error:"Invalid credentials"},"human"),{'Content-Type': "application/json; charset=utf-8"});
                return;
            }
        }

        let session  = await createUniqueSession(db, user, req);
        db.collection("accounts")
            .updateOne(
                { user: user },
                { $set: tmp},
                { upsert: true }
            )
            .then(() => {res.sendRaw(200, custom.beautifyJSON({result:"success",session:session},"min"),{'Content-Type': "application/json; charset=utf-8"})})
            .catch((err) => {console.log(err); res.sendRaw(400, custom.beautifyJSON({error:err},"human"),{'Content-Type': "application/json; charset=utf-8"})});

        next()
    });

    server.get('/gw2/v1/website/account', async (req, res, next) => {
        let session = await verifySession(db, req.header("session"), req);
        if(session.result === "error"){
            // session does not exist
            res.sendRaw(401, custom.beautifyJSON({result:"error",error:"Invalid session"},"human"),{'Content-Type': "application/json; charset=utf-8"});
            return;
        }
        let user = session.success;

        let verification = await db.collection("accounts").find({user: user}).project({ _id: 0,password:0, firstAdded:0}).toArray().catch(err => res.send(500, err));
        if(verification.length === 0 || verification.length > 1){
            // user does not exist, or somehow multiple users
            res.sendRaw(401, custom.beautifyJSON({result:"error",error:"Invalid user"},"human"),{'Content-Type': "application/json; charset=utf-8"});
            return;
        }
        let account = verification[0];
        res.sendRaw(200, custom.beautifyJSON({result:"success",account:account},"human"),{'Content-Type': "application/json; charset=utf-8"});
        next()
    });

    server.post('/gw2/v1/website/account/:sorting', async (req, res, next) => {
        let sorting = req.params.sorting.toString();
        let session = await verifySession(db, req.header("session"), req);
        if(session.result === "error"){
            // session does not exist
            res.sendRaw(401, custom.beautifyJSON({result:"error",error:"Invalid session"},"human"),{'Content-Type': "application/json; charset=utf-8"});
            return;
        }
        let user = session.success;

        let verification = await db.collection("accounts").find({user: user}).project({ _id: 0,password:0, firstAdded:0}).toArray().catch(err => res.send(500, err));
        if(verification.length === 0 || verification.length > 1){
            // user does not exist, or somehow multiple users
            res.sendRaw(401, custom.beautifyJSON({result:"error",error:"Invalid user"},"human"),{'Content-Type': "application/json; charset=utf-8"});
            return;
        }
        let account = verification[0];
        let tmp = {};
        if(sorting === "email"){
            tmp.email = req.header("email")
        }
        if(sorting === "password"){
            tmp.password = await bcrypt.hash(req.header("password"), saltRounds)
        }
        if(sorting === "apiKey"){
            tmp.gameAccounts = account.gameAccounts;
            let temp = {};
            let key = req.header("apiKey");
            let permissions = await rp("https://api.guildwars2.com/v2/tokeninfo?access_token="+ key).then((result)=>{return JSON.parse(result);}).catch(()=>{console.log("err");return {error:"Invalid Key",permissions:[]};});
            if(typeof permissions.error !== "undefined") {
                res.sendRaw(400, custom.beautifyJSON({result:"error",error:permissions.error},"human"),{'Content-Type': "application/json; charset=utf-8"});
                return;
            }
            // required for history
            if(permissions.permissions.indexOf("account") === -1){
                res.sendRaw(400, custom.beautifyJSON({result:"error",error:"Missing account permission"},"human"),{'Content-Type': "application/json; charset=utf-8"});
                return;
            }
            // required for history
            if(permissions.permissions.indexOf("tradingpost") === -1 ){
                res.sendRaw(400, custom.beautifyJSON({result:"error",error:"Missing tradingpost permission"},"human"),{'Content-Type': "application/json; charset=utf-8"});
                return;
            }

            let gw2Account = await rp("https://api.guildwars2.com/v2/account?access_token="+ key).then((result)=>{return JSON.parse(result);}).catch((err)=>{console.log("err");return {error:err};});
            if(typeof gw2Account.error !== "undefined") {
                res.sendRaw(400, custom.beautifyJSON({error:gw2Account.error},"human"),{'Content-Type': "application/json; charset=utf-8"});
                return;
            }
            temp.key = key;
            temp.permissions = permissions.permissions;

            let transactionsExist = await db.collection("transactionManager").find({id: gw2Account.name}).project({ _id: 0,accountLevel:1,firstRun:1}).toArray().catch(err => res.send(500, err));
            let accountLevelTmp = 1;
            if(account.accountLevel > accountLevelTmp){
                accountLevelTmp = account.accountLevel;
            }

            let set = {
                apiKey: key
            };
            let setOnInsert = {
                id: gw2Account.name,
                firstAdded: new Date().toISOString(),
                nextUpdate: new Date(1).toISOString(),
                lastUpdate:"",
                lastScrape: ""
            };

            if(transactionsExist.length !==0){
                if(transactionsExist[0].accountLevel > accountLevelTmp){
                    set.accountLevel = transactionsExist[0].accountLevel;
                }
                if(transactionsExist[0].firstRun > 2){
                    set.firstRun = 2;
                }
            }else{
                setOnInsert.firstRun = 0;
                setOnInsert.accountLevel = 1;
            }

            await db.collection("transactionManager")
                .updateOne(
                    { id: gw2Account.name },
                    { $set: set, $setOnInsert: setOnInsert},
                    { upsert: true }
                )
                .catch((err) => {console.log(err)});

            tmp.gameAccounts[gw2Account.name] = temp;
        }

        if(sorting === "deleteKey"){
            let deletingKey = req.header("apiKey");

            let gw2Account = await rp("https://api.guildwars2.com/v2/account?access_token="+ deletingKey).then((result)=>{return JSON.parse(result);}).catch((err)=>{console.log("err");return {error:err};});
            if(typeof gw2Account.error !== "undefined") {
                res.sendRaw(400, custom.beautifyJSON({error:gw2Account.error},"human"),{'Content-Type': "application/json; charset=utf-8"});
                return;
            }
            tmp.gameAccounts = account.gameAccounts;
            delete tmp.gameAccounts[gw2Account.name];
            await db.collection("transactionManager")
                .updateOne(
                    { id: gw2Account.name },
                    { $set: {firstRun: 3}},
                    { upsert: true }
                )
                .catch((err) => {console.log(err)});
        }

        if(sorting === "deleteSessions"){}else{}

        if(Object.keys(tmp).length >0){
            await  db.collection("accounts").updateOne({ user: user }, { $set: tmp}, { upsert: true }).catch((err) => {console.log(err)});
        }
        res.sendRaw(200, custom.beautifyJSON({result:"success"},"human"),{'Content-Type': "application/json; charset=utf-8"});
        next()
    });
};

async function createUniqueSession(db, user, req){
    let randoString = [...Array(145)].map(()=>(~~(Math.random()*36)).toString(36)).join('');
    let existing = await db.collection("accounts_sessions").find({session: randoString}).project({ _id: 0}).toArray().catch(err => console.log(500, err));
    if(existing.length >1){
        randoString = await createUniqueSession(db, user, req);
    }
    let tmp = {};
    tmp.session = randoString;
    tmp.user = user;
    tmp.firstAccessed = new Date().toISOString();
    tmp.lastAccessed = new Date().toISOString();
    tmp.logins = 1;
    tmp.userAgentInitial = req.headers['user-agent'];
    tmp.userAgent = req.headers['user-agent'];
    tmp.ip = req.headers['x-forwarded-for'];

    await db.collection("accounts_sessions").updateOne({ session: randoString}, { $set: tmp}, { upsert: true }).catch(err => console.log(500, err));

    return randoString;
}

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