console.time("Info Days");

const	mongodb 	= require('mongodb').MongoClient;
const	config  	= require('../config');

console.log("info","Days: Current - Start");

mongodb.connect(config.db.uri, async (err, db) => {

    if (err) {
        logger.log("error", 'An error occurred while attempting to connect to MongoDB', err);
        process.exit(1)
    }

    const idListRaw =  await db.collection("allInfo").find({marketable:true}).project({id:1}).sort({id:1}).toArray();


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
            .catch((err) => {console.log("error","addCurrentPrices: "+err); timerEnd()});
    }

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

        dataDump.week_buy_min = 999999999999;
        dataDump.week_buy_max = 0;
        dataDump.week_sell_min = 999999999999;
        dataDump.week_sell_max = 0;
        dataDump.week_buy_quantity_min = 999999999999;
        dataDump.week_buy_quantity_max = 0;
        dataDump.week_sell_quantity_min = 999999999999;
        dataDump.week_sell_quantity_max = 0;
        dataDump.week_buy_total = 0;
        dataDump.week_sell_total = 0;
        dataDump.week_buy_quantity_total = 0;
        dataDump.week_sell_quantity_total = 0;

        dataDump.month_buy_min = 999999999999;
        dataDump.month_buy_max = 0;
        dataDump.month_sell_min = 999999999999;
        dataDump.month_sell_max = 0;
        dataDump.month_buy_quantity_min = 999999999999;
        dataDump.month_buy_quantity_max = 0;
        dataDump.month_sell_quantity_min = 999999999999;
        dataDump.month_sell_quantity_max = 0;
        dataDump.month_buy_total = 0;
        dataDump.month_sell_total = 0;
        dataDump.month_buy_quantity_total = 0;
        dataDump.month_sell_quantity_total = 0;

        dataDump.year_buy_min = 999999999999;
        dataDump.year_buy_max = 0;
        dataDump.year_sell_min = 999999999999;
        dataDump.year_sell_max = 0;
        dataDump.year_buy_quantity_min = 999999999999;
        dataDump.year_buy_quantity_max = 0;
        dataDump.year_sell_quantity_min = 999999999999;
        dataDump.year_sell_quantity_max = 0;
        dataDump.year_buy_total = 0;
        dataDump.year_sell_total = 0;
        dataDump.year_buy_quantity_total = 0;
        dataDump.year_sell_quantity_total = 0;



        var weekCount = 0;
        var monthCount = 0;
        var yearCount = 0;


        for (ii = 0; ii < data.length; ii++) {
            if (data[ii].date >= oneWeekAgo) {
                weekCount++;

                if (data[ii].buy_price_min < dataDump.week_buy_min) {
                    dataDump.week_buy_min = data[ii].buy_price_min
                }
                if (data[ii].buy_price_max > dataDump.week_buy_max) {
                    dataDump.week_buy_max = data[ii].buy_price_max
                }
                if (data[ii].sell_price_min < dataDump.week_sell_min) {
                    dataDump.week_sell_min = data[ii].sell_price_min
                }
                if (data[ii].sell_price_max > dataDump.week_sell_max) {
                    dataDump.week_sell_max = data[ii].sell_price_max
                }
                if (data[ii].buy_quantity_min < dataDump.week_buy_quantity_min) {
                    dataDump.week_buy_quantity_min = data[ii].buy_quantity_min
                }
                if (data[ii].buy_quantity_max > dataDump.week_buy_quantity_max) {
                    dataDump.week_buy_quantity_max = data[ii].buy_quantity_max
                }
                if (data[ii].sell_quantity_min < dataDump.week_sell_quantity_min) {
                    dataDump.week_sell_quantity_min = data[ii].sell_quantity_min
                }
                if (data[ii].sell_quantity_max > dataDump.week_sell_quantity_max) {
                    dataDump.week_sell_quantity_max = data[ii].sell_quantity_max
                }

                dataDump.week_buy_total = dataDump.week_buy_total + data[ii].buy_price_total;
                dataDump.week_sell_total = dataDump.week_sell_total + data[ii].sell_price_total;
                dataDump.week_buy_quantity_total = dataDump.week_buy_quantity_total + data[ii].buy_quantity_total;
                dataDump.week_sell_quantity_total = dataDump.week_sell_quantity_total + data[ii].sell_quantity_total;
            }

            if (data[ii].date >= oneMonthAgo) {
                monthCount++;

                if (data[ii].buy_price_min < dataDump.month_buy_min) {
                    dataDump.month_buy_min = data[ii].buy_price_min
                }
                if (data[ii].buy_price_max > dataDump.month_buy_max) {
                    dataDump.month_buy_max = data[ii].buy_price_max
                }
                if (data[ii].sell_price_min < dataDump.month_sell_min) {
                    dataDump.month_sell_min = data[ii].sell_price_min
                }
                if (data[ii].sell_price_max > dataDump.month_sell_max) {
                    dataDump.month_sell_max = data[ii].sell_price_max
                }
                if (data[ii].buy_quantity_min < dataDump.month_buy_quantity_min) {
                    dataDump.month_buy_quantity_min = data[ii].buy_quantity_min
                }
                if (data[ii].buy_quantity_max > dataDump.month_buy_quantity_max) {
                    dataDump.month_buy_quantity_max = data[ii].buy_quantity_max
                }
                if (data[ii].sell_quantity_min < dataDump.month_sell_quantity_min) {
                    dataDump.month_sell_quantity_min = data[ii].sell_quantity_min
                }
                if (data[ii].sell_quantity_max > dataDump.month_sell_quantity_max) {
                    dataDump.month_sell_quantity_max = data[ii].sell_quantity_max
                }

                dataDump.month_buy_total = dataDump.month_buy_total + data[ii].buy_price_total;
                dataDump.month_sell_total = dataDump.month_sell_total + data[ii].sell_price_total;
                dataDump.month_buy_quantity_total = dataDump.month_buy_quantity_total + data[ii].buy_quantity_total;
                dataDump.month_sell_quantity_total = dataDump.month_sell_quantity_total + data[ii].sell_quantity_total;
            }

            if (data[ii].date >= oneYearAgo) {
                yearCount++;

                if (data[ii].buy_price_min < dataDump.year_buy_min) {
                    dataDump.year_buy_min = data[ii].buy_price_min
                }
                if (data[ii].buy_price_max > dataDump.year_buy_max) {
                    dataDump.year_buy_max = data[ii].buy_price_max
                }
                if (data[ii].sell_price_min < dataDump.year_sell_min) {
                    dataDump.year_sell_min = data[ii].sell_price_min
                }
                if (data[ii].sell_price_max > dataDump.year_sell_max) {
                    dataDump.year_sell_max = data[ii].sell_price_max
                }
                if (data[ii].buy_quantity_min < dataDump.year_buy_quantity_min) {
                    dataDump.year_buy_quantity_min = data[ii].buy_quantity_min
                }
                if (data[ii].buy_quantity_max > dataDump.year_buy_quantity_max) {
                    dataDump.year_buy_quantity_max = data[ii].buy_quantity_max
                }
                if (data[ii].sell_quantity_min < dataDump.year_sell_quantity_min) {
                    dataDump.year_sell_quantity_min = data[ii].sell_quantity_min
                }
                if (data[ii].sell_quantity_max > dataDump.year_sell_quantity_max) {
                    dataDump.year_sell_quantity_max = data[ii].sell_quantity_max
                }

                dataDump.year_buy_total = dataDump.year_buy_total + data[ii].buy_price_total;
                dataDump.year_sell_total = dataDump.year_sell_total + data[ii].sell_price_total;
                dataDump.year_buy_quantity_total = dataDump.year_buy_quantity_total + data[ii].buy_quantity_total;
                dataDump.year_sell_quantity_total = dataDump.year_sell_quantity_total + data[ii].sell_quantity_total;
            }
        }

        dataDump.week_sell_avg = (dataDump.week_buy_total / weekCount).toFixed(2) - 0;
        dataDump.week_buy_avg = (dataDump.week_sell_total / weekCount).toFixed(2) - 0;
        dataDump.week_buy_quantity_avg = (dataDump.week_buy_quantity_total / weekCount).toFixed(2) - 0;
        dataDump.week_sell_quantity_avg = (dataDump.week_sell_quantity_total / weekCount).toFixed(2) - 0;

        dataDump.month_sell_avg = (dataDump.month_buy_total / monthCount).toFixed(2) - 0;
        dataDump.month_buy_avg = (dataDump.month_sell_total / monthCount).toFixed(2) - 0;
        dataDump.month_buy_quantity_avg = (dataDump.month_buy_quantity_total / monthCount).toFixed(2) - 0;
        dataDump.month_sell_quantity_avg = (dataDump.month_sell_quantity_total / monthCount).toFixed(2) - 0;

        dataDump.year_sell_avg = (dataDump.year_buy_total / yearCount).toFixed(2) - 0;
        dataDump.year_buy_avg = (dataDump.year_sell_total / yearCount).toFixed(2) - 0;
        dataDump.year_buy_quantity_avg = (dataDump.year_buy_quantity_total / yearCount).toFixed(2) - 0;
        dataDump.year_sell_quantity_avg = (dataDump.year_sell_quantity_total / yearCount).toFixed(2) - 0;

        delete dataDump.week_buy_total;
        delete dataDump.week_sell_total;
        delete dataDump.week_buy_quantity_total;
        delete dataDump.week_sell_quantity_total;

        delete dataDump.month_buy_total;
        delete dataDump.month_sell_total;
        delete dataDump.month_buy_quantity_total;
        delete dataDump.month_sell_quantity_total;

        delete dataDump.year_buy_total;
        delete dataDump.year_sell_total;
        delete dataDump.year_buy_quantity_total;
        delete dataDump.year_sell_quantity_total;

        dataDump.lastStatsUpdate = new Date().toISOString();

        return dataDump;
    }

    function timerEnd(){
        console.timeEnd("Info Days");
        db.close();
    }
});



