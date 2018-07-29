let startTimer = Date.now();

const	mongodb 	= require('mongodb').MongoClient;
const	config  	= require('../config');
const	logger  	= require('../logger');
const   statsFunc   = require('stats-array');

let divider = 1;
let now =  Date.parse(new Date());
let todayMidnight = new Date();
todayMidnight.setUTCHours(0, 0, 0, 0);
let oneDayAgo = new Date();
oneDayAgo.setDate(oneDayAgo.getDate() - 1);
oneDayAgo = Date.parse(oneDayAgo.toISOString());
let twoDaysAgo = new Date();
twoDaysAgo.setDate(twoDaysAgo.getDate() - 2);
twoDaysAgo.setUTCHours(0, 0, 0, 0);

mongodb.connect(config.db.uri, async (err, client) => {

    if (err) {
        logger.bulkLogger("error", 'An error occurred while attempting to connect to MongoDB: ' + err);
        process.exit(1)
    }
    const db = client.db(config.db.database);
    const idListRaw =  await db.collection("allInfo").find({marketable:true}).project({id:1,lastStatsUpdate:1}).toArray().catch((err)=>{logger.bulkLogger("error",err)});
    let sortedIDs = idListRaw.sort(function(a, b) { let nameA = a.lastStatsUpdate; let nameB = b.lastStatsUpdate; if (nameA < nameB) { return -1; } if (nameA > nameB) {return 1;} return 0;});
//console.log(sortedIDs)
    sortedIDs = [{id: 19721,lastStatsUpdate: '2018-07-28T13:27:24.245Z' }];

    db.collection("marketDataArchiveNew").createIndex( { "id": 1 ,date:1} );

    //await convert(client,db, sortedIDs, divider);
    await compression(client,db, sortedIDs, divider);
    //await cleanup(client, db, sortedIDs, divider);
    //await smallStats (client, db, sortedIDs, divider);
    //await createOverallStats (client, db, sortedIDs, divider);

    timerEnd(client);
});

function timerEnd(client){
    logger.bulkLogger("info", "Days: Time taken "+(Date.now() - startTimer)/1000 +"s");
    client.close();
}
async function convert(client, db, sortedIDs, divider) {
    for (let i = 0; i < Math.floor(sortedIDs.length / divider); i++) {
        let timeSinceStart = Date.now() - startTimer;
        let timePerItem = timeSinceStart/i;
        let eta = (sortedIDs.length -i) * timePerItem;
        let etaMin = (eta)/60000;
        console.log(i + "/" + sortedIDs.length + "\t Elapsed:"+  (timeSinceStart)/1000 +"s \t ETA:"+ (eta)/1000 +"s \t ETA Min: " + etaMin +"\t ETA Hrs: "+ etaMin/60 );
        const id = sortedIDs[i].id;
        const result = await db.collection("marketDataArchive").find({id: id}).toArray().catch((err) => {logger.bulkLogger("error", err)})
        //console.log(result)
        if (result.length > 0) {
            let id = result[0].id;
            let days = result[0].days;
            let marketDataMove = [];
            for(let j=0;j<days.length;j++){
                let day = days[j];
                let date = day.date;
                day.id = id;

                let updateParameter = {
                    updateOne:
                        {
                            "filter": {id: id, date: date},
                            "update": day,
                            "upsert": true
                        }
                };
                marketDataMove.push(updateParameter);
            }
            await db.collection("marketDataArchiveNew").bulkWrite(marketDataMove, {ordered: false}).catch((err) => {logger.bulkLogger("error", "deleteCurrentPrices: " + err);timerEnd(client);});
        }
    }
}
async function compression(client, db, sortedIDs, divider) {
    let dailyTotals = [];

    for (let i = 0; i < Math.floor(sortedIDs.length / divider); i++) {
        let timeSinceStart = Date.now() - startTimer;
        let timePerItem = timeSinceStart/i;
        let eta = (sortedIDs.length -i) * timePerItem;
        let etaMin = (eta)/60000;
        console.log(i + "/" + sortedIDs.length + "\t Elapsed:"+  (timeSinceStart)/1000 + "s \t ETA:" + (eta)/1000 +"s \t ETA Min: " + etaMin);
        
        const id = sortedIDs[i].id;
        const result = await db.collection("marketData").find({id: id}).project({_id: 0, fiveMin: 1, id: 1}).toArray().catch((err) => {logger.bulkLogger("error", err)});

        if (result.length > 0) {
            const currentItem = result[0];
            let dayArray = [];
			if(typeof currentItem.fiveMin !== "undefined"){
				for (let ii = 0; ii < currentItem.fiveMin.length; ii++) {
					let itemDate = currentItem.fiveMin[ii].lastUpdate;

					if (typeof itemDate !== "undefined") {
						itemDate = new Date(itemDate);
						itemDate.setUTCHours(0, 0, 0, 0);

						const constDate = itemDate.toISOString();

                        if(constDate !== todayMidnight.toISOString()) {
                            let objIndex = dayArray.findIndex((item => item.date === constDate));
                            let temp = {sold: 0, bought: 0};

                            if (objIndex !== -1) {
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


                                if (currentItem.fiveMin[ii].sell_quantity < currentItem.fiveMin[ii - 1].sell_quantity) {
                                    temp.sold = currentItem.fiveMin[ii - 1].sell_quantity - currentItem.fiveMin[ii].sell_quantity;

                                }
                                if (currentItem.fiveMin[ii].buy_quantity < currentItem.fiveMin[ii - 1].buy_quantity) {
                                    temp.bought = currentItem.fiveMin[ii - 1].buy_quantity - currentItem.fiveMin[ii].buy_quantity;
                                }

                                dayArray[objIndex].sell_velocity = dayArray[objIndex].sell_velocity + (temp.sold);
                                dayArray[objIndex].buy_velocity = dayArray[objIndex].buy_velocity + (temp.bought);

                                dayArray[objIndex].sell_value += (temp.sold * currentItem.fiveMin[ii].sell_price);
                                dayArray[objIndex].buy_value += (temp.bought * currentItem.fiveMin[ii].buy_price);
                            }

                            if (objIndex === -1) {
                                let tmp = {};
                                tmp.id = id;
                                tmp.date = constDate;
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

                                tmp.buy_value = 0;
                                tmp.sell_value = 0;

                                dayArray.push(tmp);
                            }
                            let dailyTotalIndex = dailyTotals.findIndex((item => item.date === constDate));
                            objIndex = dayArray.findIndex((item => item.date === constDate));
                            if(dailyTotalIndex !== -1){
                                dailyTotals[dailyTotalIndex].bought = dailyTotals[dailyTotalIndex].bought+ temp.bought;
                                dailyTotals[dailyTotalIndex].sold = dailyTotals[dailyTotalIndex].sold + temp.sold;
                                dailyTotals[dailyTotalIndex].boughtValue = dailyTotals[dailyTotalIndex].boughtValue + dayArray[objIndex].buy_value;
                                dailyTotals[dailyTotalIndex].soldValue = dailyTotals[dailyTotalIndex].soldValue + dayArray[objIndex].sell_value;
                            }

                            if(dailyTotalIndex === -1){
                                let tmp = {};
                                tmp.date = constDate;
                                tmp.bought = temp.bought;
                                tmp.sold = temp.sold;
                                tmp.boughtValue = dayArray[objIndex].buy_value;
                                tmp.soldValue = dayArray[objIndex].sell_value;
                                dailyTotals.push(tmp);
                            }
                        }
					}
				}

			}
            if (dayArray.length > 0) {
                db.collection("marketDataArchive")
                    .update(
                        {id: id},
                        {
                            $setOnInsert: {id: id},
                            $addToSet: {days: {$each: dayArray}}
                        },
                        {upsert: true}
                    )
                    .catch((err) => {
                        logger.bulkLogger("error", err);
                        timerEnd(client);
                    });
            }

            db.collection("allInfo").update({id: id}, {$set: {lastStatsUpdate: new Date().toISOString()}}, {upsert: true}).catch((err) => { logger.bulkLogger("error", err)});
        }
    }

    let yesterday = new Date(new Date(oneDayAgo).setUTCHours(0, 0, 0, 0)).toISOString();
    let dailyTotalIndex = dailyTotals.findIndex((item => item.date === yesterday));

    db.collection("marketTotals")
        .update(
            {date: yesterday},
            {
                $setOnInsert: {
                    date: yesterday,
                    dateSort: new Date(oneDayAgo).setUTCHours(0, 0, 0, 0)
                },
                $inc: {
                    counter:1,
                    bought: Math.floor(dailyTotals[dailyTotalIndex].bought),
                    sold: Math.floor(dailyTotals[dailyTotalIndex].sold),
                    boughtValue:Math.floor(dailyTotals[dailyTotalIndex].boughtValue),
                    soldValue:Math.floor(dailyTotals[dailyTotalIndex].soldValue)
                }
            },
            {upsert: true}
        )
        .catch((err) => {
            logger.bulkLogger("error", err)
        });
}

async function cleanup (client, db, sortedIDs, divider) {
    let marketDataArrayDeletion = [];
    for (let i = 0; i < Math.floor(sortedIDs.length / divider); i++) {
        const id = sortedIDs[i].id;

        let updateParameter3 = {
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

    await db.collection("marketData").bulkWrite(marketDataArrayDeletion, {ordered: false})
        .catch((err) => {
            logger.bulkLogger("error", "deleteCurrentPrices: " + err);
            timerEnd(client);
        });
}

async function createOverallStats (client, db, sortedIDs, divider) {
    let currentDate = new Date();

    let oneDayAgo = new Date();
    oneDayAgo.setDate(currentDate.getDate() - 1);
    oneDayAgo = oneDayAgo.toISOString();

    let oneWeekAgo = new Date();
    oneWeekAgo.setDate(currentDate.getDate() - 7);
    oneWeekAgo = oneWeekAgo.toISOString();

    let oneMonthAgo = new Date();
    oneMonthAgo.setMonth(currentDate.getMonth() - 1);
    oneMonthAgo = oneMonthAgo.toISOString();

    let oneYearAgo = new Date();
    oneYearAgo.setFullYear(currentDate.getFullYear() - 1);
    oneYearAgo = oneYearAgo.toISOString();

    for (let i = 0; i < Math.floor(sortedIDs.length / divider); i++) {
        const id = sortedIDs[i].id;
        const resultAfterDays = await db.collection("marketDataArchive").find({id: id}).sort({id: 1}).toArray().catch((err) => {
            logger.bulkLogger("error", err)
        });

        if (typeof resultAfterDays[0] !== "undefined") {
            let processed = processStats(resultAfterDays[0].days, currentDate, oneDayAgo, oneWeekAgo, oneMonthAgo, oneYearAgo, id);

            db.collection("allInfo")
                .update(
                    {"id": processed.id - 0},
                    {$set: processed},
                    {upsert: true}
                )
                .catch((err) => {
                    logger.bulkLogger("error", err);
                    timerEnd(client);
                });

        }

    }
}

async function smallStats (client, db, sortedIDs, divider) {
    let updateArray = [];

    for (let i = 0; i < Math.floor(sortedIDs.length / divider); i++) {
        const id = sortedIDs[i].id;
        const itemDaily = await db.collection("marketData").find({id: id}).toArray().catch((err) => {
            logger.bulkLogger("error", err)
        });

        if (typeof itemDaily[0] !== "undefined" && typeof itemDaily[0].fiveMin !== "undefined") {
            let dataSnapshots = itemDaily[0].fiveMin;
            let data = {
                id: id,
                day_buy: [],
                day_sell: [],
                day_buy_quantity: [],
                day_sell_quantity: [],
                sell_velocity: 0,
                buy_velocity: 0
            };

            dataSnapshots.sort(function (a, b) {
                return a.deleteDate - b.deleteDate;
            });

            for (let ii = 0; ii < dataSnapshots.length; ii++) {
                const infoDate = dataSnapshots[ii].deleteDate;
                if (oneDayAgo < infoDate && infoDate < now) {
                    data.day_buy.push(dataSnapshots[ii].buy_price);
                    data.day_sell.push(dataSnapshots[ii].sell_price);
                    data.day_buy_quantity.push(dataSnapshots[ii].buy_quantity);
                    data.day_sell_quantity.push(dataSnapshots[ii].sell_quantity);

                    if (typeof dataSnapshots[ii - 1] !== "undefined") {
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


            let updateParameter = {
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

    db.collection("allInfo").bulkWrite(updateArray, {ordered: false})
        .catch((err) => {
            logger.bulkLogger("error", err);
            timerEnd(client);
        });
}






function processStats(data,currentDate,oneDayAgo,oneWeekAgo,oneMonthAgo,oneYearAgo,id) {
    let dataDump = {};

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


    for (let ii = 0; ii < data.length; ii++) {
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

    dataDump.lastDailyUpdate = new Date().toISOString();
    return dataDump;
}

function arrayAvg(arr) {
    return arr.reduce((a, b) => a + b, 0) / arr.length;
}