console.time("Info Days");

const	mongodb 	= require('mongodb').MongoClient;
const	config  	= require('../config');

console.log("info","Days: Current - Start");

mongodb.connect(config.db.uri, async (err, client) => {

    if (err) {
        logger.log("error", 'An error occurred while attempting to connect to MongoDB', err);
        process.exit(1)
    }
    const db = client.db(config.db.database);
    const idListRaw =  await db.collection("allInfo").find({marketable:true}).project({id:1}).sort({id:1}).toArray();

    var marketDataArrayDeletion = [];

    var twoDaysAgo = new Date();
    twoDaysAgo.setDate(twoDaysAgo.getDate() - 2);
    twoDaysAgo.setUTCHours(0, 0, 0, 0);

    for(var i=0;i<idListRaw.length;i++) {
        const id = idListRaw[i].id;

        var updateParameter3 = {
            updateOne:
                {
                    "filter": {"id": id - 0},
                    "update": {
                        $pull: {fiveMin: {deleteDate: {$lte: Date.parse(twoDaysAgo)}}}
                    },
                    "upsert": true
                }
        };
        marketDataArrayDeletion.push(updateParameter3);

    }

    var deletingDays = await db.collection("marketData").bulkWrite(marketDataArrayDeletion,{ ordered : false })
        .then(() => console.log("info","Days: Deleting - End"))
        .then(() => {return "ok";})
        .catch((err) => {console.log("error","deleteCurrentPrices: "+err); timerEnd()});


    if(deletingDays ==="ok"){
        timerEnd()
    }

    function timerEnd(){
        console.timeEnd("Info Days");
        client.close();
    }
});



