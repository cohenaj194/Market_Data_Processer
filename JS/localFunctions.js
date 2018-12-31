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
    if(existing.length >0){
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

module.exports.createUniqueSession = createUniqueSession;
module.exports.verifySession = verifySession;