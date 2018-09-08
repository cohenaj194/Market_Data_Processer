let startTimer = Date.now();

const   rp          = require("request-promise-native");
const	mongodb 	= require('mongodb').MongoClient;
const	config  	= require('../config');

let     limiter     = 200;
let     calls       = 0;
let     done        = 0;
let     errorcount  = 0;
let     iso         = new Date().toISOString();
let     limitations = [];
let stoppedEarly = 0;
let totalIDs = 0;
function sortArray(array, sortKey, order) {if(order === "asc"){return array.sort(function (a, b) {return (a[sortKey] > b[sortKey]) ? 1 : ((b[sortKey] > a[sortKey]) ? -1 : 0);})}if(order === "desc"){return array.sort(function (a, b) {return (a[sortKey] < b[sortKey]) ? 1 : ((b[sortKey] < a[sortKey]) ? -1 : 0);})}}

mongodb.connect(config.db.uri, async (err, client) => {

    if (err) {
        console.log("error", 'An error occurred while attempting to connect to MongoDB: ' + err);
        process.exit(1)
    }

    const db = client.db(config.db.database);
    limitations = await db.collection("allInfo").find({marketable:true}).project({id:1,month_sell_max:1,month_sell_avg:1,week_sell_avg:1}).toArray().catch((err)=>{logger.bulkLogger("error",err)});
    let ids = await rp("https://api.guildwars2.com/v2/commerce/listings").then((result)=> {return JSON.parse(result);}).catch((err)=>{console.log(err);return [];});
    //ids = [21656];
    totalIDs = ids.length;
    calls = Math.floor(ids.length/limiter )+1;
    for(let i=0; i< calls;i++) {
        let currentStart = i * limiter;
        let currentEnd = 0;
        if (((i * limiter) + limiter) > ids.length) {
            currentEnd = ids.length
        } else {
            currentEnd = (i * limiter) + limiter
        }
        let tmpArray = [];
        for (let j = currentStart; j < currentEnd; j++) {
            tmpArray.push(ids[j])
        }
        let urlIDs = tmpArray.join();
        let url = 'https://api.guildwars2.com/v2/commerce/listings?ids=' + urlIDs;

        rp(url).then((result) => {
            let data = [];
            try{
                data = JSON.parse(result)
            }catch(error){
                errorcount += 1;
            }

            processingData(data, i, client)
        }).catch((err) => {
            done += 1;
            console.log(err);
        });
    }
});

function timerEnd(client){
    console.log("Finished:" + (done/2) + "/" + calls);
    if((calls*2) === done) {
        console.log("info", "Days: Time taken " + (Date.now() - startTimer) / 1000 + "s");
        console.log("stoppedEarly", stoppedEarly + "/" + totalIDs + "    "+ stoppedEarly/totalIDs);
        console.log("errors: "+ errorcount);
        client.close();
    }
}

function processingData(result,interation, client){
    let updateArray = [];
    let marketDataArray = [];
    for(let j=0;j<result.length;j++){
        let tmp = {};
        let snipeItArray        = [];

        tmp.id                  = result[j].id;
        tmp.marketable			= true;
        tmp.lastUpdate          = iso;

        let ownData = limitations.filter(item => item.id === tmp.id);
        // regular vars
        tmp.buy_quantity 		= 0;
        tmp.buy_price 			= 0;
        tmp.buy_listings 		= 0;
        tmp.sell_quantity 		= 0;
        tmp.sell_price 		    = 0;
        tmp.sell_listings 		= 0;

        let snipeItQuantityTemp = 0;
        let snipeItValueTemp    = 0;
        let maxCount = 0;
        for(let k=0;k<result[j].sells.length;k++){
            let sellListings    = result[j].sells;
            tmp.sell_quantity   += sellListings[k].quantity;
            tmp.sell_listings   += sellListings[k].listings;

            if(sellListings[0].unit_price > ownData[0].month_sell_max ){
                if(typeof sellListings[1] !== "undefined"){
                    tmp.snatchIt = {
                        buy:        sellListings[0].unit_price,
                        sell:       sellListings[1].unit_price,
                        quantity:   sellListings[0].quantity
                    };
                }
                let temp = {};
                snipeItQuantityTemp += sellListings[0].quantity;
                snipeItValueTemp += sellListings[0].quantity * sellListings[0].unit_price;

                temp.buyMin = sellListings[0].unit_price;
                temp.buyMax = sellListings[0].unit_price;
                temp.quantity = snipeItQuantityTemp;
                temp.avgBuyPrice = snipeItValueTemp/snipeItQuantityTemp;
                temp.sellPrice = sellListings[0].unit_price;

                temp.profit = ((temp.sellPrice * 0.85)*temp.quantity) - snipeItValueTemp;
                temp.sorting = temp.profit/Math.pow(temp.quantity, 2);

                snipeItArray.push(temp);
            }
            if(sellListings[k].unit_price <= ownData[0].month_sell_max && sellListings[k].unit_price < ownData[0].month_sell_avg * 2 && sellListings[k].unit_price < ownData[0].week_sell_avg * 3){
                maxCount += 1;
                if(k===1){
                    tmp.snatchIt = {
                        buy:        sellListings[0].unit_price,
                        sell:       sellListings[1].unit_price,
                        quantity:   sellListings[0].quantity
                    };
                }

                let temp = {};
                snipeItQuantityTemp += sellListings[k].quantity;
                snipeItValueTemp += sellListings[k].quantity * sellListings[k].unit_price;

                temp.buyMin = sellListings[0].unit_price;
                temp.buyMax = sellListings[k].unit_price;
                temp.quantity = snipeItQuantityTemp;
                temp.avgBuyPrice = snipeItValueTemp/snipeItQuantityTemp;
                temp.sellPrice = sellListings[k].unit_price;

                temp.profit = ((temp.sellPrice * 0.85)*temp.quantity) - snipeItValueTemp;
                temp.sorting = temp.profit/Math.pow(temp.quantity, 2);

                snipeItArray.push(temp);
            }
        }
        if(maxCount < result[j].sells.length){
            stoppedEarly += 1
        }

        for(let k=0;k<result[j].buys.length;k++){
            let sellListings    = result[j].buys;
            tmp.buy_quantity   += sellListings[k].quantity;

            tmp.buy_listings   += sellListings[k].listings;
        }

        if(result[j].sells.length > 0){
            tmp.sell_price  = result[j].sells[0].unit_price;
        }
        if(result[j].buys.length > 0){
            tmp.buy_price  = result[j].buys[0].unit_price;
        }

        let profitArrayTmp = sortArray(snipeItArray,"sorting","desc");

        if(profitArrayTmp.length >0){
            delete profitArrayTmp[0].profit;
            delete profitArrayTmp[0].sorting;
            tmp.snipeIt = profitArrayTmp[0];
        }
//console.log(tmp)
        updateArray.push(
            {updateOne:
                {
                    "filter": {"id": tmp.id},
                    "update": {$set: tmp},
                    "upsert": true
                }
            }
        );

        let marketDataTmp           = {};
        marketDataTmp.id            = tmp.id;
        marketDataTmp.deleteDate    = Date.parse(iso);
        marketDataTmp.lastUpdate    = tmp.lastUpdate;
        marketDataTmp.buy_quantity  = tmp.buy_quantity;
        marketDataTmp.buy_price     = tmp.buy_price;
        marketDataTmp.sell_quantity = tmp.sell_quantity;
        marketDataTmp.sell_price    = tmp.sell_price;

        marketDataArray.push(
            {updateOne:
                {
                    "filter": {"id": marketDataTmp.id - 0},
                    "update": {
                        $set: {id: marketDataTmp.id - 0},
                        $push: {fiveMin: marketDataTmp}
                    },
                    "upsert": true
                }
            }
        );
    }
    const db = client.db(config.db.database);
    if(updateArray.length >0){
        db.collection("allInfo").bulkWrite(updateArray,{ ordered : false })
            .then(() => {
                done += 1;
                timerEnd(client);
            })
            .catch((err) => {
                done += 1;
                console.log("error","addCurrentPrices: "+err);
                timerEnd(client);

            });
    }else{
        done += 1;
        timerEnd(client);
    }
    if(marketDataArray.length >0){
        db.collection("marketData").bulkWrite(marketDataArray,{ ordered : false })
            .then(() => {
                done += 1;
                timerEnd(client);
            })
            .catch((err) => {
                done += 1;
                console.log("error","addFiveMin: "+err);
                timerEnd(client);
            })
    }else{
        done += 1;
        timerEnd(client);
    }
}