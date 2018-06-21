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
    updateStats()

    async function updateStats(){
        const idListRaw =  await db.collection("allInfo").find({marketable:true}).project({id:1,lastDailyUpdate:1}).toArray();

        var sortedIDs = idListRaw.sort(function(a, b) {
            var nameA = a.lastDailyUpdate;
            var nameB = b.lastDailyUpdate;
            if (nameA < nameB) {
                return -1;
            }
            if (nameA > nameB) {
                return 1;
            }
            return 0;
        });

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

        for(i=0;i<(sortedIDs.length)/24;i++){
            const id = sortedIDs[i].id;
            const resultAfterDays = await db.collection("marketDataArchive").find({id:id}).sort({id:1}).toArray();

            var processed = "notDone";
            if(typeof resultAfterDays[0] !== "undefined") {
                processed = processStats(resultAfterDays[0].days, currentDate, oneDayAgo, oneWeekAgo, oneMonthAgo, oneYearAgo, id);

                db.collection("allInfo")
                    .update(
                        {"id": processed.id-0},
                        {$set: processed},
                        {upsert: true}
                    )
                    .then(() => {return "ok";})
                    .catch((err)=>{console.log("error",err); timerEnd();}) ;

                if(i === (Math.floor(sortedIDs.length/24))){
                    timerEnd();
                }
            }

        }
    };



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

        dataDump.lastDailyUpdate = new Date().toISOString();
        return dataDump;
    }

    function arrayAvg(arr) {
        return arr.reduce((a, b) => a + b, 0) / arr.length;
    }
//timerEnd()
    function timerEnd(){
        client.close();
        console.timeEnd("Info Days");
    }
});



