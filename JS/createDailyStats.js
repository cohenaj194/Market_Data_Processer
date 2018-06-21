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
    //const resultAfterDays2 = await db.collection("marketDataArchive").find({}).sort({id:1}).toArray();
   // var days2= resultAfterDays2[0].days;
   // console.log(days2)

    var marketDataArray = [];
    var marketDataArrayDeletion = [];
    //for(var i=0;i<1;i++){
    for(var i=0;i<idListRaw.length;i++) {
        const id = idListRaw[i].id;
        const result = await db.collection("marketData").find({id: id}).toArray();
        if(result.length > 0){
            const currentItem = result[0];

            var todayMidnight = new Date();
            todayMidnight.setUTCHours(0, 0, 0, 0);
            var twoDaysAgo = new Date();
            twoDaysAgo.setDate(twoDaysAgo.getDate() - 2);
            twoDaysAgo.setUTCHours(0, 0, 0, 0);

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
                var updateParameter = {
                    updateOne:
                        {
                            "filter": {"id": currentItem.id - 0},
                            "update": {
                                $setOnInsert: {id: currentItem.id - 0},
                                $addToSet: {days: {$each: dayArray}}
                            },
                            "upsert": true
                        }
                };

                marketDataArray.push(updateParameter);

            }

            var updateParameter3 = {
                updateOne:
                    {
                        "filter": {"id": currentItem.id - 0},
                        "update": {
                            $pull: {fiveMin: {deleteDate: {$lte: Date.parse(twoDaysAgo)}}}
                        },
                        "upsert": true
                    }
            };
            marketDataArrayDeletion.push(updateParameter3);
        }
    }
    //console.log(JSON.stringify(marketDataArray))
    db.collection("marketData").createIndex( { "id": 1 } );

    var settingDays = await db.collection("marketDataArchive").bulkWrite(marketDataArray,{ ordered : false })
        .then(() => console.log("info","Days: Current - End"))
        .then(() => {return "ok";})
        .catch((err) => {console.log("error","addCurrentPrices: "+err); timerEnd()});

    if(settingDays ==="ok"){
        var deletingDays = await db.collection("marketData").bulkWrite(marketDataArrayDeletion,{ ordered : false })
            .then(() => console.log("info","Days: Deleting - End"))
            .then(() => {return "ok";})
            .catch((err) => {console.log("error","deleteCurrentPrices: "+err); timerEnd()});
    }
  // var  deletingDays ="ok";
    if(deletingDays ==="ok"){
        const resultAfterDays = await db.collection("marketDataArchive").find({}).sort({id:1}).toArray();

        var currentDate = new Date();

        var oneDayAgo = new Date();
        oneDayAgo.setDate(currentDate.getDate() - 1);
        oneDayAgo = oneDayAgo.toISOString();

        var oneWeekAgo = new Date();
        oneWeekAgo.setDate(currentDate.getDate() - 7);
        oneWeekAgo = oneWeekAgo.toISOString();

        var oneMonthAgo = new Date();
        oneMonthAgo.setMonth(currentDate.getMonth() - 1);
        oneMonthAgo = oneMonthAgo.toISOString();

        var oneYearAgo = new Date();
        oneYearAgo.setFullYear(currentDate.getFullYear() - 1);
        oneYearAgo = oneYearAgo.toISOString();


        var updateMainOutput = [];
        for(i=0;i<resultAfterDays.length;i++){
            const id = resultAfterDays[i].id;
            var days = resultAfterDays[i].days;


            var processed = "notDone";
            if(typeof days !== "undefined") {
                processed = processStats(days, currentDate, oneDayAgo, oneWeekAgo, oneMonthAgo, oneYearAgo, id);
            }


            var updateParameter2 = {
                updateOne:
                    {
                        "filter": {"id": processed.id-0},
                        "update" : {$set: processed},
                        "upsert" : true
                    }
            };
            updateMainOutput.push(updateParameter2);
        }

        db.collection("allInfo").bulkWrite(updateMainOutput,{ ordered : false })
            .then(() => console.log("info","Days: Main - End " + i))
            .then(() => {return "okMain";})
            .then(() => timerEnd())
            .catch((err) => {console.log("error","addCurrentPrices: "+err); timerEnd()});
    }

    function processStats(data,currentDate,oneDayAgo,oneWeekAgo,oneMonthAgo,oneYearAgo,id) {
        var dataDump = {};

        dataDump.id = id;

        dataDump.week_buy = [];
        dataDump.week_sell = [];
        dataDump.week_buy_quantity = [];
        dataDump.week_sell_quantity = [];
        dataDump.week_buy_velocity =[];
        dataDump.week_sell_velocity =[];

        dataDump.week_buy_avg = [];
        dataDump.week_sell_avg = [];
        dataDump.week_buy_quantity_avg = [];
        dataDump.week_sell_quantity_avg = [];

        dataDump.month_buy = [];
        dataDump.month_sell = [];
        dataDump.month_buy_quantity = [];
        dataDump.month_sell_quantity = [];
        dataDump.month_buy_velocity =[];
        dataDump.month_sell_velocity =[];

        dataDump.month_buy_avg = [];
        dataDump.month_sell_avg = [];
        dataDump.month_buy_quantity_avg = [];
        dataDump.month_sell_quantity_avg = [];

        dataDump.year_buy = [];
        dataDump.year_sell = [];
        dataDump.year_buy_quantity = [];
        dataDump.year_sell_quantity = [];
        dataDump.year_buy_velocity =[];
        dataDump.year_sell_velocity =[];

        dataDump.year_buy_avg = [];
        dataDump.year_sell_avg = [];
        dataDump.year_buy_quantity_avg = [];
        dataDump.year_sell_quantity_avg = [];


        for (ii = 0; ii < data.length; ii++) {
            if (data[ii].date >= oneWeekAgo) {
                dataDump.week_buy.push(data[ii].buy_price_min);
                dataDump.week_sell.push(data[ii].sell_price_min);
                dataDump.week_buy_quantity.push(data[ii].buy_quantity_min);
                dataDump.week_sell_quantity.push(data[ii].sell_quantity_min);

                dataDump.week_buy.push(data[ii].buy_price_max);
                dataDump.week_sell.push(data[ii].sell_price_max);
                dataDump.week_buy_quantity.push(data[ii].buy_quantity_max);
                dataDump.week_sell_quantity.push(data[ii].sell_quantity_max);

                dataDump.week_buy_avg.push(data[ii].buy_price_total/data[ii].count);
                dataDump.week_sell_avg.push(data[ii].sell_price_total/data[ii].count);
                dataDump.week_buy_quantity_avg.push(data[ii].buy_quantity_total/data[ii].count);
                dataDump.week_sell_quantity_avg.push(data[ii].sell_quantity_total/data[ii].count);

                if(!isNaN(data[ii].buy_velocity)){
                    dataDump.week_buy_velocity.push(data[ii].buy_velocity);
                }
                if(!isNaN(data[ii].sell_velocity)){
                    dataDump.week_sell_velocity.push(data[ii].sell_velocity);
                }
            }

            if (data[ii].date >= oneMonthAgo) {
                dataDump.month_buy.push(data[ii].buy_price_min);
                dataDump.month_sell.push(data[ii].sell_price_min);
                dataDump.month_buy_quantity.push(data[ii].buy_quantity_min);
                dataDump.month_sell_quantity.push(data[ii].sell_quantity_min);

                dataDump.month_buy.push(data[ii].buy_price_max);
                dataDump.month_sell.push(data[ii].sell_price_max);
                dataDump.month_buy_quantity.push(data[ii].buy_quantity_max);
                dataDump.month_sell_quantity.push(data[ii].sell_quantity_max);

                dataDump.month_buy_avg.push(data[ii].buy_price_total/data[ii].count);
                dataDump.month_sell_avg.push(data[ii].sell_price_total/data[ii].count);
                dataDump.month_buy_quantity_avg.push(data[ii].buy_quantity_total/data[ii].count);
                dataDump.month_sell_quantity_avg.push(data[ii].sell_quantity_total/data[ii].count);

                if(!isNaN(data[ii].buy_velocity)){
                    dataDump.month_buy_velocity.push(data[ii].buy_velocity);
                }
                if(!isNaN(data[ii].sell_velocity)){
                    dataDump.month_sell_velocity.push(data[ii].sell_velocity);
                }
            }

            if (data[ii].date >= oneYearAgo) {
                dataDump.year_buy.push(data[ii].buy_price_min);
                dataDump.year_sell.push(data[ii].sell_price_min);
                dataDump.year_buy_quantity.push(data[ii].buy_quantity_min);
                dataDump.year_sell_quantity.push(data[ii].sell_quantity_min);

                dataDump.year_buy.push(data[ii].buy_price_max);
                dataDump.year_sell.push(data[ii].sell_price_max);
                dataDump.year_buy_quantity.push(data[ii].buy_quantity_max);
                dataDump.year_sell_quantity.push(data[ii].sell_quantity_max);

                dataDump.year_buy_avg.push(data[ii].buy_price_total/data[ii].count);
                dataDump.year_sell_avg.push(data[ii].sell_price_total/data[ii].count);
                dataDump.year_buy_quantity_avg.push(data[ii].buy_quantity_total/data[ii].count);
                dataDump.year_sell_quantity_avg.push(data[ii].sell_quantity_total/data[ii].count);

                if(!isNaN(data[ii].buy_velocity)){
                    dataDump.year_buy_velocity.push(data[ii].buy_velocity);
                }
                if(!isNaN(data[ii].sell_velocity)){
                    dataDump.year_sell_velocity.push(data[ii].sell_velocity);
                }
            }
        }

        dataDump.week_buy_min =  Math.min.apply(null, dataDump.week_buy);
        dataDump.week_buy_max =  Math.max.apply(null, dataDump.week_buy);
        dataDump.week_sell_min =  Math.min.apply(null, dataDump.week_sell);
        dataDump.week_sell_max =  Math.max.apply(null, dataDump.week_sell);
        dataDump.week_buy_quantity_min =  Math.min.apply(null, dataDump.week_buy_quantity);
        dataDump.week_buy_quantity_max =  Math.max.apply(null, dataDump.week_buy_quantity);
        dataDump.week_buy_quantity_min =  Math.min.apply(null, dataDump.week_buy_quantity);
        dataDump.week_buy_quantity_max =  Math.max.apply(null, dataDump.week_buy_quantity);
        dataDump.week_buy_avg = arrayAvg(dataDump.week_buy_avg);
        dataDump.week_sell_avg = arrayAvg(dataDump.week_sell_avg);
        dataDump.week_buy_quantity_avg = arrayAvg(dataDump.week_buy_quantity_avg);
        dataDump.week_sell_quantity_avg = arrayAvg(dataDump.week_sell_quantity_avg);
        dataDump.week_buy_velocity = arrayAvg(dataDump.week_buy_velocity);
        dataDump.week_sell_velocity = arrayAvg(dataDump.week_sell_velocity);
        delete dataDump.week_buy;
        delete dataDump.week_sell;
        delete dataDump.week_buy_quantity;
        delete dataDump.week_sell_quantity;

        dataDump.month_buy_min =  Math.min.apply(null, dataDump.month_buy);
        dataDump.month_buy_max =  Math.max.apply(null, dataDump.month_buy);
        dataDump.month_sell_min =  Math.min.apply(null, dataDump.month_sell);
        dataDump.month_sell_max =  Math.max.apply(null, dataDump.month_sell);
        dataDump.month_buy_quantity_min =  Math.min.apply(null, dataDump.month_buy_quantity);
        dataDump.month_buy_quantity_max =  Math.max.apply(null, dataDump.month_buy_quantity);
        dataDump.month_buy_quantity_min =  Math.min.apply(null, dataDump.month_buy_quantity);
        dataDump.month_buy_quantity_max =  Math.max.apply(null, dataDump.month_buy_quantity);
        dataDump.month_buy_avg = arrayAvg(dataDump.month_buy_avg);
        dataDump.month_sell_avg = arrayAvg(dataDump.month_sell_avg);
        dataDump.month_buy_quantity_avg = arrayAvg(dataDump.month_buy_quantity_avg);
        dataDump.month_sell_quantity_avg = arrayAvg(dataDump.month_sell_quantity_avg);
        dataDump.month_buy_velocity = arrayAvg(dataDump.month_buy_velocity);
        dataDump.month_sell_velocity = arrayAvg(dataDump.month_sell_velocity);
        delete dataDump.month_buy;
        delete dataDump.month_sell;
        delete dataDump.month_buy_quantity;
        delete dataDump.month_sell_quantity;

        dataDump.year_buy_min =  Math.min.apply(null, dataDump.year_buy);
        dataDump.year_buy_max =  Math.max.apply(null, dataDump.year_buy);
        dataDump.year_sell_min =  Math.min.apply(null, dataDump.year_sell);
        dataDump.year_sell_max =  Math.max.apply(null, dataDump.year_sell);
        dataDump.year_buy_quantity_min =  Math.min.apply(null, dataDump.year_buy_quantity);
        dataDump.year_buy_quantity_max =  Math.max.apply(null, dataDump.year_buy_quantity);
        dataDump.year_buy_quantity_min =  Math.min.apply(null, dataDump.year_buy_quantity);
        dataDump.year_buy_quantity_max =  Math.max.apply(null, dataDump.year_buy_quantity);
        dataDump.year_buy_avg = arrayAvg(dataDump.year_buy_avg);
        dataDump.year_sell_avg = arrayAvg(dataDump.year_sell_avg);
        dataDump.year_buy_quantity_avg = arrayAvg(dataDump.year_buy_quantity_avg);
        dataDump.year_sell_quantity_avg = arrayAvg(dataDump.year_sell_quantity_avg);
        dataDump.year_buy_velocity = arrayAvg(dataDump.year_buy_velocity);
        dataDump.year_sell_velocity = arrayAvg(dataDump.year_sell_velocity);
        delete dataDump.year_buy;
        delete dataDump.year_sell;
        delete dataDump.year_buy_quantity;
        delete dataDump.year_sell_quantity;

        dataDump.lastStatsUpdate = new Date().toISOString();
        return dataDump;
    }

    function arrayAvg(arr) {
        return arr.reduce((a, b) => a + b, 0) / arr.length;
    }

    function timerEnd(){
        console.timeEnd("Info Days");
        db.close();
    }
});



