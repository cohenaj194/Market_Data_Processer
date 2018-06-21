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
    const idListRaw =  await db.collection("allInfo").find({marketable:true})
        .project({id:1,lastStatsUpdate:1})
        .toArray();

    var todayMidnight = new Date();
    todayMidnight.setUTCHours(0, 0, 0, 0);
    var twoDaysAgo = new Date();
    twoDaysAgo.setDate(twoDaysAgo.getDate() - 2);
    twoDaysAgo.setUTCHours(0, 0, 0, 0);

    var sortedIDs = idListRaw.sort(function(a, b) {
        var nameA = a.lastStatsUpdate;
        var nameB = b.lastStatsUpdate;
        if (nameA < nameB) {
            return -1;
        }
        if (nameA > nameB) {
            return 1;
        }
        return 0;
    });

    for(var i=0;i<(sortedIDs.length/24);i++) {
        const id = sortedIDs[i].id;

        db.collection("allInfo").update({id: id},{ $set: { lastStatsUpdate: new Date().toISOString() } },{upsert: true});

        const result = await db.collection("marketData").find({id: id}).toArray();
        if(result.length > 0){
            const currentItem = result[0];
            var dayArray = [];

            for (var ii = 0; ii < currentItem.fiveMin.length; ii++) {
                var itemDate = currentItem.fiveMin[ii].lastUpdate;

                if (typeof itemDate !== "undefined") {
                    itemDate = new Date(itemDate);
                    itemDate.setUTCHours(0, 0, 0, 0);

                    const constDate = itemDate.toISOString();
                    var objIndex = dayArray.findIndex((item => item.date === constDate));

                    if (objIndex !== -1 && constDate !== todayMidnight.toISOString()) {
                        dayArray[objIndex].count = dayArray[objIndex].count + 1;
                        dayArray[objIndex].buy_quantity_total = dayArray[objIndex].buy_quantity_total + currentItem.fiveMin[ii].buy_quantity;
                        dayArray[objIndex].buy_price_total = dayArray[objIndex].buy_price_total + currentItem.fiveMin[ii].buy_price;
                        dayArray[objIndex].sell_quantity_total = dayArray[objIndex].sell_quantity_total + currentItem.fiveMin[ii].sell_quantity;
                        dayArray[objIndex].sell_price_total = dayArray[objIndex].sell_price_total + currentItem.fiveMin[ii].sell_price;

                        dayArray[objIndex].buy_quantity_max = (dayArray[objIndex].buy_quantity_max >= currentItem.fiveMin[ii].buy_quantity) ? dayArray[objIndex].buy_quantity_max : currentItem.fiveMin[ii].buy_quantity;
                        dayArray[objIndex].buy_price_max = (dayArray[objIndex].buy_price_max >= currentItem.fiveMin[ii].buy_price) ? dayArray[objIndex].buy_price_max : currentItem.fiveMin[ii].buy_price;
                        dayArray[objIndex].sell_quantity_max = (dayArray[objIndex].sell_quantity_max >= currentItem.fiveMin[ii].sell_quantity) ? dayArray[objIndex].sell_quantity_max : currentItem.fiveMin[ii].sell_quantity;
                        dayArray[objIndex].sell_price_max = (dayArray[objIndex].sell_price_max >= currentItem.fiveMin[ii].sell_price) ? dayArray[objIndex].sell_price_max : currentItem.fiveMin[ii].sell_price;

                        dayArray[objIndex].buy_quantity_min = (dayArray[objIndex].buy_quantity_min <= currentItem.fiveMin[ii].buy_quantity) ? dayArray[objIndex].buy_quantity_min : currentItem.fiveMin[ii].buy_quantity;
                        dayArray[objIndex].buy_price_min = (dayArray[objIndex].buy_price_min <= currentItem.fiveMin[ii].buy_price) ? dayArray[objIndex].buy_price_min : currentItem.fiveMin[ii].buy_price;
                        dayArray[objIndex].sell_quantity_min = (dayArray[objIndex].sell_quantity_min <= currentItem.fiveMin[ii].sell_quantity) ? dayArray[objIndex].sell_quantity_min : currentItem.fiveMin[ii].sell_quantity;
                        dayArray[objIndex].sell_price_min = (dayArray[objIndex].sell_price_min <= currentItem.fiveMin[ii].sell_price) ? dayArray[objIndex].sell_price_min : currentItem.fiveMin[ii].sell_price;


                        if(currentItem.fiveMin[ii].sell_quantity < currentItem.fiveMin[ii-1].sell_quantity){
                            dayArray[objIndex].sell_velocity = dayArray[objIndex].sell_velocity + (currentItem.fiveMin[ii-1].sell_quantity - currentItem.fiveMin[ii].sell_quantity)
                        }
                        if(currentItem.fiveMin[ii].buy_quantity < currentItem.fiveMin[ii-1].buy_quantity){
                            dayArray[objIndex].buy_velocity = dayArray[objIndex].buy_velocity + (currentItem.fiveMin[ii-1].buy_quantity - currentItem.fiveMin[ii].buy_quantity)
                        }

                    }

                    if (objIndex === -1 && constDate !== todayMidnight.toISOString()) {
                        var tmp = {};
                        tmp.id = id;
                        tmp.date = constDate;
                        // tmp.deleteDate              = new Date(constDate);
                        tmp.count = 1;
                        tmp.buy_quantity_total = currentItem.fiveMin[ii].buy_quantity;
                        tmp.buy_price_total = currentItem.fiveMin[ii].buy_price;
                        tmp.sell_quantity_total = currentItem.fiveMin[ii].sell_quantity;
                        tmp.sell_price_total = currentItem.fiveMin[ii].sell_price;

                        tmp.buy_quantity_max = currentItem.fiveMin[ii].buy_quantity;
                        tmp.buy_price_max = currentItem.fiveMin[ii].buy_price;
                        tmp.sell_quantity_max = currentItem.fiveMin[ii].sell_quantity;
                        tmp.sell_price_max = currentItem.fiveMin[ii].sell_price;

                        tmp.buy_quantity_min = currentItem.fiveMin[ii].buy_quantity;
                        tmp.buy_price_min = currentItem.fiveMin[ii].buy_price;
                        tmp.sell_quantity_min = currentItem.fiveMin[ii].sell_quantity;
                        tmp.sell_price_min = currentItem.fiveMin[ii].sell_price;

                        tmp.sell_velocity = 0;
                        tmp.buy_velocity = 0;

                        dayArray.push(tmp);
                    }
                }
            }

            if (dayArray.length > 0) {
                db.collection("marketDataArchive").update(
                    {id:id},
                    {
                        $setOnInsert: {id: id},
                        $addToSet: {days: {$each: dayArray}}
                     },
                    {upsert: true}
                    )
                    .catch((err)=>{console.log("error",err); timerEnd();}) ;
                }
            }
        }

    timerEnd();
    function timerEnd(){
        console.timeEnd("Info Days");
        client.close();
    }
});



