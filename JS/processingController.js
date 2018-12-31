let startTimer = Date.now();

const	mongodb 	= require('mongodb').MongoClient;
const	config  	= require('../config');
const custom = require("silveress_custom");
const dataJson = require("../data");

let divider = 480;
let now =  Date.parse(new Date());
let todayMidnight = new Date();
todayMidnight.setUTCHours(0, 0, 0, 0);
let oneDayAgo = new Date();
oneDayAgo.setDate(oneDayAgo.getDate() - 1);
oneDayAgo = Date.parse(oneDayAgo.toISOString());
let twoDaysAgo = new Date();
twoDaysAgo.setDate(twoDaysAgo.getDate() - 2);
twoDaysAgo.setUTCHours(0, 0, 0, 0);

let keys = [];
function uniq(a) {let seen = {};return a.filter(function(item) {return seen.hasOwnProperty(item) ? false : (seen[item] = true);});}

mongodb.connect(config.db.uri, async (err, client) => {

    if (err) {
        console.log("error", 'An error occurred while attempting to connect to MongoDB: ' + err);
        process.exit(1)
    }
    const db = client.db(config.db.database);
        await custom.logToDB(db, dataJson.logDB,"info","processingController","Start: "+(Date.now() - startTimer)/1000 +"s");
    const idListRaw =  await db.collection("allInfo").find({marketable:true}).project({id:1,lastStatsUpdate:1}).toArray().catch((err)=>{console.log("error",err)});
    let sortedIDs = idListRaw.sort(function(a, b) { let nameA = a.lastStatsUpdate; let nameB = b.lastStatsUpdate; if (nameA < nameB) { return -1; } if (nameA > nameB) {return 1;} return 0;});
    //sortedIDs = [{id: 78779,lastStatsUpdate: '2018-07-28T13:27:24.245Z' }];
        await custom.logToDB(db, dataJson.logDB,"info","processingController","Processed ID's: "+(Date.now() - startTimer)/1000 +"s");
    await compression(client,db, sortedIDs, divider);
        await custom.logToDB(db, dataJson.logDB,"info","processingController","Compressed: "+(Date.now() - startTimer)/1000 +"s");
    await cleanup(client, db, sortedIDs, divider);
        await custom.logToDB(db, dataJson.logDB,"info","processingController","Cleanup: "+(Date.now() - startTimer)/1000 +"s");
    await smallStats (client, db, sortedIDs, divider);
        await custom.logToDB(db, dataJson.logDB,"info","processingController","SmallStats: "+(Date.now() - startTimer)/1000 +"s");
    await createOverallStats (client, db, sortedIDs, divider);
        await custom.logToDB(db, dataJson.logDB,"info","processingController","OverallStats: "+(Date.now() - startTimer)/1000 +"s");
    await createTotalStats (client, db, sortedIDs, divider);
        await custom.logToDB(db, dataJson.logDB,"info","processingController","Total Stats: "+(Date.now() - startTimer)/1000 +"s");

    keys = uniq(keys);
    if (keys.length > 0) {
        let tmp = {};
        for(let i=0;i<keys.length;i++){
            if(keys[i] !== "name" && keys[i] !== "id" ){
                tmp[keys[i]] = keys[i];
            }
        }

        await db.collection("allInfo").updateOne({id:-1}, {$set:tmp}, { upsert: true }).catch((err) => {console.log("error", "settingItems: " + err)});
    }

    timerEnd(client);
});

async function timerEnd(client){
    const db = client.db(config.db.database);
    await custom.logToDB(db, dataJson.logDB,"info","processingController","Finish: "+(Date.now() - startTimer)/1000 +"s");
    client.close();
}

async function compression(client, db, sortedIDs, divider) {
    let runCount = Math.floor(sortedIDs.length / divider);
    let keysCount = 0;
    for (let i = 0; i < runCount; i++) {
		const id = sortedIDs[i].id;
        const result = await db.collection("marketData").find({id: id}).project({_id: 0, fiveMin: 1, id: 1}).toArray().catch((err) => {console.log("error", err)});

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
						let objIndex = dayArray.findIndex((item => item.date === constDate));
						let temp = {sold: 0, bought: 0};

						if (objIndex !== -1) {
							dayArray[objIndex].count                += 1;
							dayArray[objIndex].buy_quantity_total   += currentItem.fiveMin[ii].buy_quantity;
							dayArray[objIndex].buy_price_total      += currentItem.fiveMin[ii].buy_price;
							dayArray[objIndex].sell_quantity_total  += currentItem.fiveMin[ii].sell_quantity;
							dayArray[objIndex].sell_price_total     += currentItem.fiveMin[ii].sell_price;

                            dayArray[objIndex].buy_quantity_max     = returnMax(dayArray[objIndex].buy_quantity_max,currentItem.fiveMin[ii].buy_quantity);
                            dayArray[objIndex].buy_price_max        = returnMax(dayArray[objIndex].buy_price_max,currentItem.fiveMin[ii].buy_price);
                            dayArray[objIndex].sell_quantity_max    = returnMax(dayArray[objIndex].sell_quantity_max,currentItem.fiveMin[ii].sell_quantity);
                            dayArray[objIndex].sell_price_max       = returnMax(dayArray[objIndex].sell_price_max,currentItem.fiveMin[ii].sell_price);

                            dayArray[objIndex].buy_quantity_min     = returnMin(dayArray[objIndex].buy_quantity_min,currentItem.fiveMin[ii].buy_quantity);
                            dayArray[objIndex].buy_price_min        = returnMin(dayArray[objIndex].buy_price_min,currentItem.fiveMin[ii].buy_price);
                            dayArray[objIndex].sell_quantity_min    = returnMin(dayArray[objIndex].sell_quantity_min,currentItem.fiveMin[ii].sell_quantity);
                            dayArray[objIndex].sell_price_min       = returnMin(dayArray[objIndex].sell_price_min,currentItem.fiveMin[ii].sell_price);

                            if (currentItem.fiveMin[ii].sell_quantity < currentItem.fiveMin[ii - 1].sell_quantity) {
								temp.sold = currentItem.fiveMin[ii - 1].sell_quantity - currentItem.fiveMin[ii].sell_quantity;
							}
							if (currentItem.fiveMin[ii].buy_quantity < currentItem.fiveMin[ii - 1].buy_quantity) {
								temp.bought = currentItem.fiveMin[ii - 1].buy_quantity - currentItem.fiveMin[ii].buy_quantity;
							}

							dayArray[objIndex].sell_velocity    = dayArray[objIndex].sell_velocity + (temp.sold);
							dayArray[objIndex].buy_velocity     = dayArray[objIndex].buy_velocity + (temp.bought);

							dayArray[objIndex].sell_value   += (temp.sold * currentItem.fiveMin[ii].sell_price);
							dayArray[objIndex].buy_value    += (temp.bought * currentItem.fiveMin[ii].buy_price);
						}

						if (objIndex === -1) {
							let tmp = {};
							tmp.id                  = id;
							tmp.date                = constDate;
							tmp.count               = 1;
							tmp.buy_quantity_total  = currentItem.fiveMin[ii].buy_quantity;
							tmp.buy_price_total     = currentItem.fiveMin[ii].buy_price;
							tmp.sell_quantity_total = currentItem.fiveMin[ii].sell_quantity;
							tmp.sell_price_total    = currentItem.fiveMin[ii].sell_price;

							tmp.buy_quantity_max    = currentItem.fiveMin[ii].buy_quantity;
							tmp.buy_price_max       = currentItem.fiveMin[ii].buy_price;
							tmp.sell_quantity_max   = currentItem.fiveMin[ii].sell_quantity;
							tmp.sell_price_max      = currentItem.fiveMin[ii].sell_price;

							tmp.buy_quantity_min    = currentItem.fiveMin[ii].buy_quantity;
							tmp.buy_price_min       = currentItem.fiveMin[ii].buy_price;
							tmp.sell_quantity_min   = currentItem.fiveMin[ii].sell_quantity;
							tmp.sell_price_min      = currentItem.fiveMin[ii].sell_price;

							tmp.sell_velocity   = 0;
							tmp.buy_velocity    = 0;

							tmp.sell_value  = 0;
							tmp.buy_value   = 0;

							dayArray.push(tmp);

							if(keysCount === 0){
                                let tmpKeys = Object.keys(tmp);
                                for (let i=0;i<tmpKeys.length;i++){
                                    keys.push(tmpKeys[i]);
                                }
                                keysCount = 1;
                            }
						}
					}
				}
			}
            if (dayArray.length > 0) {
                let marketDataMove = [];
                for(let j=0;j<dayArray.length;j++){
                    let day = dayArray[j];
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
                db.collection("marketDataArchiveNew").bulkWrite(marketDataMove, {ordered: false}).catch((err) => {console.log("error", "deleteCurrentPrices: " + err);timerEnd(client);});
            }
			db.collection("allInfo").update({id: id}, {$set: {lastStatsUpdate: new Date().toISOString()}}, {upsert: true}).catch((err) => {console.log("error", err)});
        }
    }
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
    if(marketDataArrayDeletion.length >0){
        db.collection("marketData").bulkWrite(marketDataArrayDeletion, {ordered: false}).catch((err) => {console.log("error", "deleteCurrentPrices: " + err);timerEnd(client);});
    }
}

async function createOverallStats (client, db, sortedIDs, divider) {
    let keysCount = 0;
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
        const resultAfterDays = await db.collection("marketDataArchiveNew").find({id: id}).sort({id: 1}).toArray().catch((err) => {console.log("error", err)});

        if (typeof resultAfterDays !== "undefined" && resultAfterDays.length !== 0) {
            let processed = processStats(resultAfterDays, currentDate, oneDayAgo, oneWeekAgo, oneMonthAgo, oneYearAgo, id);

            db.collection("allInfo").update({"id": processed.id - 0}, {$set: processed}, {upsert: true}).catch((err) => {console.log("error", err);timerEnd(client);});

            if(keysCount === 0){
                let tmpKeys = Object.keys(processed);
                for (let i=0;i<tmpKeys.length;i++){
                    keys.push(tmpKeys[i]);
                }
                keysCount = 1;
            }
        }

    }
}

async function smallStats (client, db, sortedIDs, divider) {
    let updateArray = [];
    let keysCount = 0;
    for (let i = 0; i < Math.floor(sortedIDs.length / divider); i++) {
        const id = sortedIDs[i].id;
        const itemDaily = await db.collection("marketData").find({id: id}).toArray().catch((err) => {console.log("error", err)});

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
            data.day_buy_min = Math.min(...data.day_buy);
            data.day_buy_max = Math.max(...data.day_buy);
            data.day_buy_avg = arrayAvg(data.day_buy);
            data.day_buy_stdev = getSD(data.day_buy, data.day_buy_avg);

            data.day_sell_min = Math.min(...data.day_sell);
            data.day_sell_max = Math.max(...data.day_sell);
            data.day_sell_avg = arrayAvg(data.day_sell);
            data.day_sell_stdev = getSD(data.day_sell, data.day_sell_avg);

            data.day_buy_quantity_min = Math.min(...data.day_buy_quantity);
            data.day_buy_quantity_max = Math.max(...data.day_buy_quantity);
            data.day_buy_quantity_avg = arrayAvg(data.day_buy_quantity);
            data.day_buy_quantity_stdev = getSD(data.day_buy_quantity, data.day_buy_quantity_avg);

            data.day_sell_quantity_min = Math.min(...data.day_sell_quantity);
            data.day_sell_quantity_max = Math.max(...data.day_sell_quantity);
            data.day_sell_quantity_avg = arrayAvg(data.day_sell_quantity);
            data.day_sell_quantity_stdev = getSD(data.day_sell_quantity, data.day_sell_quantity_avg);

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

            if(keysCount === 0){
                let tmpKeys = Object.keys(data);
                for (let i=0;i<tmpKeys.length;i++){
                    keys.push(tmpKeys[i]);
                }
                keysCount = 1;
            }
        }
    }
    if (updateArray.length > 0) {
        db.collection("allInfo").bulkWrite(updateArray, {ordered: false}).catch((err) => {console.log("error", err);timerEnd(client);});
    }

}

async function createTotalStats (client, db){
    let today = new Date(new Date(todayMidnight).setUTCHours(0, 0, 0, 0)).toISOString();
    let yesterday = new Date(new Date(oneDayAgo).setUTCHours(0, 0, 0, 0)).toISOString();

    let dataArray = [];

    let resultToday = await db.collection("marketDataArchiveNew").find({date: today}).project({_id: 0, sell_velocity:1, buy_velocity:1 ,sell_value:1, buy_value:1}).toArray().catch((err) => {console.log("error", err)});
    dataArray.push(processDailyData(today, resultToday));

    let resultYesterday = await db.collection("marketDataArchiveNew").find({date: yesterday}).project({_id: 0, sell_velocity:1, buy_velocity:1 ,sell_value:1, buy_value:1}).toArray().catch((err) => {console.log("error", err)});
    dataArray.push(processDailyData(yesterday, resultYesterday));

    let updateArray = [];
    for(let j=0;j<dataArray.length;j++){
        let updateParameter = {
            updateOne:
                {
                    "filter": {date: dataArray[j].date},
                    "update": dataArray[j],
                    "upsert": true
                }
        };
        updateArray.push(updateParameter);
    }
    db.collection("marketTotals").bulkWrite(updateArray, {ordered: false}).catch((err) => {console.log("error", "deleteCurrentPrices: " + err);timerEnd(client);});

}

function processDailyData(day, result){
    let tmp ={date:day, bought:0, boughtValue:0, sold:0, soldValue:0};
    if(typeof result !== "undefined" && result.length !== 0){
        for(let i=0;i<result.length;i++){
            tmp.bought += result[i].buy_velocity || 0;
            tmp.boughtValue += result[i].buy_value || 0;
            tmp.sold += result[i].sell_velocity || 0;
            tmp.soldValue += result[i].sell_value || 0;
        }
    }
    return tmp;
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
    dataDump.week_sell_quantity_min =  Math.min.apply(null, dataDump.week_sell_uantity);
    dataDump.week_sell_quantity_max =  Math.max.apply(null, dataDump.week_sell_quantity);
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
    dataDump.month_sell_quantity_min =  Math.min.apply(null, dataDump.month_sell_quantity);
    dataDump.month_sell_quantity_max =  Math.max.apply(null, dataDump.month_sell_quantity);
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
    dataDump.year_sell_quantity_min =  Math.min.apply(null, dataDump.year_sell_quantity);
    dataDump.year_sell_quantity_max =  Math.max.apply(null, dataDump.year_sell_quantity);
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
function getSD(data,m) {
    return Math.sqrt(data.reduce(function (sq, n) {
        return sq + Math.pow(n - m, 2);
    }, 0) / (data.length - 1));
}

function returnMax(one,two) {
    return (one >= two) ? one : two;
}

function returnMin(one,two) {
    return (one <= two) ? one : two;
}