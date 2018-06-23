console.time("Info Days");

const	mongodb 	= require('mongodb').MongoClient;
const	config  	= require('../config');
const   StatsArray  = require('stats-array');

console.log("info","Days: Current - Start");

mongodb.connect(config.db.uri, async (err, client) => {

    if (err) {
        logger.log("error", 'An error occurred while attempting to connect to MongoDB', err);
        process.exit(1)
    }
    const db = client.db(config.db.database);
    const idListRaw =  await db.collection("allInfo").find({marketable:true}).project({id:1,lastSmallUpdate:1}).toArray();

    var now =  Date.parse(new Date());
    var oneDayAgo = new Date();
    oneDayAgo.setDate(oneDayAgo.getDate() - 1);
    oneDayAgo = Date.parse(oneDayAgo.toISOString());

    var sortedIDs = idListRaw.sort(function(a, b) {
        var nameA = a.lastSmallUpdate;
        var nameB = b.lastSmallUpdate;
        if (nameA < nameB) {
            return -1;
        }
        if (nameA > nameB) {
            return 1;
        }
        return 0;
    });

    var updateArray = [];
    //for(var i=0;i<1;i++){
    for(var i=0;i<(sortedIDs.length/24);i++){
       // console.log(i + "/"+(sortedIDs.length/24))

        const id = sortedIDs[i].id;
        const itemDaily = await db.collection("marketData").find({id:id}).toArray();
        if(typeof itemDaily[0] !== "undefined" && typeof itemDaily[0].fiveMin !== "undefined") {
            var dataSnapshots = itemDaily[0].fiveMin;
            var data = {
                id: id,
                day_buy: [],
                day_sell: [],
                day_buy_quantity: [],
                day_sell_quantity: [],
                sell_velocity:0,
                buy_velocity:0
            };

            dataSnapshots.sort(function (a, b) {
                return a.deleteDate - b.deleteDate;
            });

            for (ii = 0; ii < dataSnapshots.length; ii++) {
                const infoDate = dataSnapshots[ii].deleteDate;
                if (oneDayAgo < infoDate && infoDate < now) {
                    data.day_buy.push(dataSnapshots[ii].buy_price);
                    data.day_sell.push(dataSnapshots[ii].sell_price);
                    data.day_buy_quantity.push(dataSnapshots[ii].buy_quantity);
                    data.day_sell_quantity.push(dataSnapshots[ii].sell_quantity);

                    if(typeof dataSnapshots[ii-1] !== "undefined") {
                        if (dataSnapshots[ii].sell_quantity < dataSnapshots[ii - 1].sell_quantity) {
                            data.sell_velocity = data.sell_velocity + (dataSnapshots[ii - 1].sell_quantity - dataSnapshots[ii].sell_quantity)
                        }
                        if (dataSnapshots[ii].buy_quantity < dataSnapshots[ii - 1].buy_quantity) {
                            data.buy_velocity = data.buy_velocity + (dataSnapshots[ii - 1].buy_quantity - dataSnapshots[ii].buy_quantity)
                        }
                    }

                }
            }

            data.day_buy_min = data.day_buy.min();
            data.day_buy_max = data.day_buy.max();
            data.day_buy_avg = data.day_buy.mean();
            data.day_buy_stdev = data.day_buy.stdDeviation();

            data.day_sell_min = data.day_sell.min();
            data.day_sell_max = data.day_sell.max();
            data.day_sell_avg = data.day_sell.mean();
            data.day_sell_stdev = data.day_sell.stdDeviation();

            data.day_buy_quantity_min = data.day_buy_quantity.min();
            data.day_buy_quantity_max = data.day_buy_quantity.max();
            data.day_buy_quantity_avg = data.day_buy_quantity.mean();
            data.day_buy_quantity_stdev = data.day_buy_quantity.stdDeviation();

            data.day_sell_quantity_min = data.day_sell_quantity.min();
            data.day_sell_quantity_max = data.day_sell_quantity.max();
            data.day_sell_quantity_avg = data.day_sell_quantity.mean();
            data.day_sell_quantity_stdev = data.day_sell_quantity.stdDeviation();
            data.lastSmallUpdate = new Date().toISOString();

            delete data.day_buy;
            delete data.day_sell;
            delete data.day_buy_quantity;
            delete data.day_sell_quantity;


            var updateParameter = {
                updateOne:
                    {
                        "filter": {"id": id},
                        "update": {$set: data},
                        "upsert": true
                    }
            };
            updateArray.push(updateParameter);
        }
    }

    db.collection("allInfo").bulkWrite(updateArray,{ ordered : false })
        .then(() => console.log("info","Prices: Current - End"))
        .then(() => {return "okMain";})
        .then(() => timerEnd())
        .catch((err) => {console.log("error","addCurrentPrices: "+err); timerEnd()});

    function timerEnd(){
        console.timeEnd("Info Days");
        client.close();
    }
});



