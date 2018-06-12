console.time("moveDB");

const	mongodb 	= require('mongodb').MongoClient;
const	config  	= require('../config');



mongodb.connect(config.db.uri, async (err, db) => {

    if (err) {
        logger.log("error", 'An error occurred while attempting to connect to MongoDB', err);
        process.exit(1)
    }


    const result = await db.collection("baseInfo2").find({}).sort({id:1}).toArray()


    var marketDataArray = [];

    for(var i=0; i< result.length; i++) {
        var updateParameter = {
            updateOne:
                {
                    "filter": {"id": result[i].id - 0},
                    "update": {
                        $set: {id:result[i].id - 0},
                        $addToSet: {fiveMin: {$each: result[i].data}}
                        },
                    "upsert": true
                }
        };

        marketDataArray.push(updateParameter);
    }


    db.collection("marketData").createIndex( { "id": 1 } );
    db.collection("marketData").bulkWrite(marketDataArray,{ ordered : false })
        .then(() => console.log("info","Prices: Current - End"))
        .then(() => timerEnd())
        .catch(err => console.log("error","addCurrentPrices: "+err));


    function timerEnd(){
        console.timeEnd("moveDB");
        db.close();
    }
});



