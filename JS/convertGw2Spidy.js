const   mysql       = require('promise-mysql2');
const	mongodb 	= require('mongodb').MongoClient;
const	config  	= require('../config');
const	logger  	= require('../logger');
let     database    = config.db.database;

let     startTimer  = Date.now();

mongodb.connect(config.db.uri, async(err, client) => {
    if (err) {
        console.log("error", 'An error occurred while attempting to connect to MongoDB', err);
        process.exit(1)
    }
    const db = client.db(database);
    db.collection("gw2spidy").createIndex({"id": 1});

    let mySqlConnection = await mysql.createConnection({
        host: 'localhost',
        user: 'root',
        password: 'westwood',
        database: 'gw2spidy'
    });

    let cutoff = new Date("2018-06-13T00:00:00.000Z");

    let ids0 = await mySqlConnection.query('SELECT  `data_id` FROM `gw2spidy`.`item` WHERE tp_name <> ""').then(([rows, fields]) => {
        return rows;
    }).catch((err) => {
        errorHandler(err, mySqlConnection)
    });

    let ids = [];

    for (let i = 0; i < ids0.length; i++) {
        ids.push(ids0[i].data_id)
    }


    let updateArray = [];
    for(let i=0;i<ids.length;i++){
        let updateParameter = {
            updateOne :
                {
                    "filter" : { "id" : ids[i] -0 },
                    "update" : {
                        $set: {id:ids[i] -0},
                        $setOnInsert: {
                            firstAdded: new Date().toISOString(),
                            lastUpdate: new Date().toISOString(),
                            lastHourlyUpdate:new Date(1).toISOString(),
                            lastStatsUpdate:new Date(1).toISOString()

                        }
                    },
                    "upsert" : true
                }
        };
        updateArray.push(updateParameter)
    }

    await db.collection("allInfo").bulkWrite(updateArray,{ ordered : false })
        .then(() => console.log("info","IDs: Update - End"))
        .catch(err => console.log("error","IDs: "+err));


    //let ids = [19721];

    for (let i = 0; i < ids.length; i++) {
        let timeSinceStart = Date.now() - startTimer;
        let timePerItem = timeSinceStart/i;
        let eta = (ids.length -i) * timePerItem;
        let etaMin = (eta)/60000;
        console.log(i + "/" + ids.length + "\t Elapsed:"+  (timeSinceStart)/1000 + "s \t ETA:" + (eta)/1000 +"s \t ETA Min: " + etaMin);
        let id = ids[i];
        let mergedResult = [];

        let buyResult = await mySqlConnection.query('SELECT * FROM `gw2spidy`.`buy_listing` WHERE item_id=' + id).then(([rows, fields]) => {return rows;}).catch((err) => {errorHandler(err, connection)});
        let sellResult = await mySqlConnection.query('SELECT * FROM `gw2spidy`.`sell_listing` WHERE item_id=' + id).then(([rows, fields]) => {return rows;}).catch((err) => {errorHandler(err, connection)});

        for (let ii = 0; ii < buyResult.length; ii++) {
            let id = buyResult[ii].item_id;
            let dateTime = new Date(buyResult[ii].listing_datetime);
            let sellResultLookup = findMatch(id, sellResult);
            let tmp = {};
            tmp.id = id;
            tmp.marketable = true;
            tmp.buy_quantity = buyResult[ii].quantity;
            tmp.buy_price = buyResult[ii].unit_price;
            tmp.sell_quantity = sellResultLookup.quantity;
            tmp.sell_price = sellResultLookup.price;
            tmp.lastUpdate = dateTime.toISOString();
            tmp.deleteDate = Date.now();

            if (dateTime.getTime() < cutoff.getTime()) {
                mergedResult.push(tmp);
            }
        }
        let marketDataArray = [];
        let updateParameter = {
            updateOne:
                {
                    "filter": {"id": id},
                    "update": {
                        $set: {id:id,fiveMin:mergedResult}
                    },
                    "upsert": true
                }
        };
        marketDataArray.push(updateParameter);

        await db.collection("gw2spidy").bulkWrite(marketDataArray, {ordered: false}).catch(err => console.log("error", "addCurrentPrices: " + err));

    }

    mySqlConnection.end();

});


function errorHandler(err,connection){
    console.log(err);
    connection.end();
}

function findMatch(id,array){
    let result = {
        price:0,
        quantity:0
    };

    for(let iii=0;iii<array.length;iii++){
        if(array[iii].item_id === id){
            result.price = array[iii].unit_price;
            result.quantity = array[iii].quantity;
            return result;
        }
    }
    return result;
}