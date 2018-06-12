const data 		= require("../data.json");
const key 		= data.key;
const statsKey 	= data.stats;

module.exports = function(ctx) {
    const db     	= ctx.db;
    const server 	= ctx.server;
	const logger 	= ctx.logger;
	
	
	server.post('/gw2/v1/items', (req, res, next) => {
		if(req.header("auth") !== key){res.send(500, "Access denied");return next()}
		const data = JSON.parse(req.body);
		logger.log("info","Items: Update - Start");
		//console.log(data)
		
		var updateArray = [];
		for(i=0; i< data.length; i++){
			data[i].lastUpdate = new Date().toISOString();

			if(typeof data[i].id !== "undefined"){
				var updateParameter = { updateOne :
					{
						"filter" : { "id" : data[i].id -0 },
						"update" : {$set: data[i]},
						"upsert" : true
					}
				};
				updateArray.push(updateParameter)
			}				
		}
		
		if(updateArray.length >0){
			db.collection("allInfo").bulkWrite(updateArray,{ ordered : false })
					.then(misc => logger.log("info","Items: Update - End"))
					.then(misc => res.send(200, "Success"))
					.catch(err => logger.log("error","addItemData: "+err))
		}else{
			logger.log("info","Items: Update - End");
			res.send(200, "success")
		}
		
		
		next();
    })
	
	
	server.post('/gw2/v1/input', (req, res, next) => {
		if(req.header("auth") !== key){res.send(500, "Access denied");return next()}
        const data = JSON.parse(req.body);
		var priceData = data.info;
		var ISO = data.ISO;
		res.send(200,"success");
		
		addCurrentPrices(data.info);

		function addCurrentPrices (input){
			logger.log("info","Prices: Current - Start");
			var updateArray = [];
			for(i=0; i<input.length;i++){
				input[i].lastUpdate = ISO;

				if(typeof input[i].id !== "undefined"){
					var updateParameter = { updateOne :
						{
							"filter" : { "id" : input[i].id -0 },
							"update" : {$set: input[i]},
							"upsert" : true
						}
					};
					updateArray.push(updateParameter)
				}				
			}

			db.collection("allInfo").bulkWrite(updateArray,{ ordered : false })
					.then(misc => logger.log("info","Prices: Current - End"))
					.then(function(misc){if(statsKey === true){hourlyController()}})
					.catch(err => logger.log("error","addCurrentPrices: "+err))
			
		}
		
		function hourlyController(){
			logger.log("info","Prices: Historical - Search - Start");
			db.collection("allInfo").find({})
				.project({ _id: 0, id:1,lastHourlyUpdate:1,lastUpdate:1,buy_quantity:1,buy_price:1,sell_quantity:1,sell_price:1})
				.sort({lastHourlyUpdate:1})
				.toArray()
				.then(
					function(output){
						var hourAgo = new Date();
						hourAgo.setHours(hourAgo.getHours() -1);
						for(i=0; i < output.length;i++){
							if(output[i].lastUpdate < hourAgo.toISOString()){
								delete output[i]
							}
						}
						
						logger.log("info","Prices: Historical - Search - End");
						addHourlyData(output,output.length)

					}
				)
				.catch(err => logger.log("error","hourlyController: "+ err))
		}
		
		function addHourlyData(result,totalLength){			
			logger.log("info","Prices: Historical - Start");
			var updateArray = [];
			var updateArray2 = [];
			
			for(i=0; i<(totalLength/12)+1;i++){
				if( typeof result[i] !== "undefined"){
					var historyTemp = {};
					historyTemp.buy_quantity = result[i].buy_quantity;
					historyTemp.buy_price = result[i].buy_price;
					historyTemp.sell_quantity = result[i].sell_quantity;
					historyTemp.sell_price = result[i].sell_price;
					historyTemp.ISO  = ISO;
					
					var updateParameter = { updateOne :
						{
							"filter" : { "id" : result[i].id-0 },
							"update" : { $addToSet : { "data" : historyTemp } },
							"upsert" : true
						}
					};
					updateArray.push(updateParameter);
					
					var updateParameter2 = { updateOne :
						{
							"filter" : { "id" : result[i].id-0 },
							"update" : {$set: {lastHourlyUpdate:new Date().toISOString()}},
							"upsert" : true
						}
					};
					updateArray2.push(updateParameter2)
				}
			}
			
			db.collection("baseInfo2").bulkWrite(updateArray,{ ordered : false })
				.then(misc => logger.log("info","Prices: Historical - End"))
				.then(misc => statsController())
				.catch(err => logger.log("error",err));
				
				
			db.collection("allInfo").bulkWrite(updateArray2,{ ordered : false })
					.then(misc => logger.log("info","Prices: Historical - Updated lastHourlyUpdate"))
					.catch(err => logger.log("error","Updated lastHourlyUpdate: "+err))
	
		}
		
		function statsController(){
			logger.log("info","Stats: Search - Start");
			db.collection("allInfo").find({marketable: true})
				.project({ _id: 0, id:1,lastStatsUpdate:1})
				.sort({lastStatsUpdate:1})
				.toArray()
				.then(
					function(output){
						logger.log("info","Stats: Search - End");
						createStats(output)
					}
				)
				.catch(err => logger.log("error","statsController: "+ err))
		}
		
		function createStats(result){
			logger.log("info","Stats: Processing - Start");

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

			for(i=0; i<(result.length/12);i++){
				db.collection("baseInfo2").find(
					{$and:[
						{id:result[i].id},
						{ "data.ISO": { $gte: oneYearAgo } }
					]}
				)
				.sort({"data.ISO":-1})
				.project({ _id: 0}).toArray()
					.then(output =>  processStats(output,currentDate,oneDayAgo,oneWeekAgo,oneMonthAgo,oneYearAgo))
					.catch(err => logger.log("error",err))

			}
			logger.log("info","Stats: Processing - End")
		
		}
		
		
		function processStats(input,currentDate,oneDayAgo,oneWeekAgo,oneMonthAgo,oneYearAgo){
			var data = input[0].data;
			var dataDump = {};
			
			dataDump.id = input[0].id;
			
			dataDump.day_buy_min = 999999999999;
			dataDump.day_buy_max = 0;
			dataDump.day_sell_min = 999999999999;
			dataDump.day_sell_max = 0;
			dataDump.day_buy_quantity_min = 999999999999;
			dataDump.day_buy_quantity_max = 0;
			dataDump.day_sell_quantity_min = 999999999999;
			dataDump.day_sell_quantity_max = 0;
			dataDump.day_buy_total = 0;
			dataDump.day_sell_total = 0;
			dataDump.day_buy_quantity_total = 0;
			dataDump.day_sell_quantity_total = 0;
			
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
			
			
			var dayCount = 0;
			var weekCount = 0;
			var monthCount = 0;
			var yearCount = 0;
			

			for(i =0; i<data.length;i++){
				if(data[i].ISO >= oneDayAgo){
					dayCount++;
					
					if(data[i].buy_price < dataDump.day_buy_min){
						dataDump.day_buy_min = data[i].buy_price
					}
					if(data[i].buy_price > dataDump.day_buy_max){
						dataDump.day_buy_max = data[i].buy_price
					}
					if(data[i].sell_price < dataDump.day_sell_min){
						dataDump.day_sell_min = data[i].sell_price
					}
					if(data[i].sell_price > dataDump.day_sell_max){
						dataDump.day_sell_max = data[i].sell_price
					}
					if(data[i].buy_quantity < dataDump.day_buy_quantity_min){
						dataDump.day_buy_quantity_min = data[i].buy_quantity
					}
					if(data[i].buy_quantity > dataDump.day_buy_quantity_max){
						dataDump.day_buy_quantity_max = data[i].buy_quantity
					}
					if(data[i].sell_quantity < dataDump.day_sell_quantity_min){
						dataDump.day_sell_quantity_min = data[i].sell_quantity
					}
					if(data[i].sell_quantity > dataDump.day_sell_quantity_max){
						dataDump.day_sell_quantity_max = data[i].sell_quantity
					}
					
					dataDump.day_buy_total = dataDump.day_buy_total + data[i].buy_price;
					dataDump.day_sell_total = dataDump.day_sell_total + data[i].sell_price;
					dataDump.day_buy_quantity_total = dataDump.day_buy_quantity_total + data[i].buy_quantity;
					dataDump.day_sell_quantity_total = dataDump.day_sell_quantity_total + data[i].sell_quantity
				}
				
				if(data[i].ISO >= oneWeekAgo){
					weekCount++;
					
					if(data[i].buy_price < dataDump.week_buy_min){
						dataDump.week_buy_min = data[i].buy_price
					}
					if(data[i].buy_price > dataDump.week_buy_max){
						dataDump.week_buy_max = data[i].buy_price
					}
					if(data[i].sell_price < dataDump.week_sell_min){
						dataDump.week_sell_min = data[i].sell_price
					}
					if(data[i].sell_price > dataDump.week_sell_max){
						dataDump.week_sell_max = data[i].sell_price
					}
					if(data[i].buy_quantity < dataDump.week_buy_quantity_min){
						dataDump.week_buy_quantity_min = data[i].buy_quantity
					}
					if(data[i].buy_quantity > dataDump.week_buy_quantity_max){
						dataDump.week_buy_quantity_max = data[i].buy_quantity
					}
					if(data[i].sell_quantity < dataDump.week_sell_quantity_min){
						dataDump.week_sell_quantity_min = data[i].sell_quantity
					}
					if(data[i].sell_quantity > dataDump.week_sell_quantity_max){
						dataDump.week_sell_quantity_max = data[i].sell_quantity
					}
					
					dataDump.week_buy_total = dataDump.week_buy_total + data[i].buy_price;
					dataDump.week_sell_total = dataDump.week_sell_total + data[i].sell_price;
					dataDump.week_buy_quantity_total = dataDump.week_buy_quantity_total + data[i].buy_quantity;
					dataDump.week_sell_quantity_total = dataDump.week_sell_quantity_total + data[i].sell_quantity
				}
				
				if(data[i].ISO >= oneMonthAgo){
					monthCount++;
					
					if(data[i].buy_price < dataDump.month_buy_min){
						dataDump.month_buy_min = data[i].buy_price
					}
					if(data[i].buy_price > dataDump.month_buy_max){
						dataDump.month_buy_max = data[i].buy_price
					}
					if(data[i].sell_price < dataDump.month_sell_min){
						dataDump.month_sell_min = data[i].sell_price
					}
					if(data[i].sell_price > dataDump.month_sell_max){
						dataDump.month_sell_max = data[i].sell_price
					}
					if(data[i].buy_quantity < dataDump.month_buy_quantity_min){
						dataDump.month_buy_quantity_min = data[i].buy_quantity
					}
					if(data[i].buy_quantity > dataDump.month_buy_quantity_max){
						dataDump.month_buy_quantity_max = data[i].buy_quantity
					}
					if(data[i].sell_quantity < dataDump.month_sell_quantity_min){
						dataDump.month_sell_quantity_min = data[i].sell_quantity
					}
					if(data[i].sell_quantity > dataDump.month_sell_quantity_max){
						dataDump.month_sell_quantity_max = data[i].sell_quantity
					}
					
					dataDump.month_buy_total = dataDump.month_buy_total + data[i].buy_price;
					dataDump.month_sell_total = dataDump.month_sell_total + data[i].sell_price;
					dataDump.month_buy_quantity_total = dataDump.month_buy_quantity_total + data[i].buy_quantity;
					dataDump.month_sell_quantity_total = dataDump.month_sell_quantity_total + data[i].sell_quantity;
				}
				
				if(data[i].ISO >= oneYearAgo){
					yearCount++;
					
					if(data[i].buy_price < dataDump.year_buy_min){
						dataDump.year_buy_min = data[i].buy_price
					}
					if(data[i].buy_price > dataDump.year_buy_max){
						dataDump.year_buy_max = data[i].buy_price
					}
					if(data[i].sell_price < dataDump.year_sell_min){
						dataDump.year_sell_min = data[i].sell_price
					}
					if(data[i].sell_price > dataDump.year_sell_max){
						dataDump.year_sell_max = data[i].sell_price
					}
					if(data[i].buy_quantity < dataDump.year_buy_quantity_min){
						dataDump.year_buy_quantity_min = data[i].buy_quantity
					}
					if(data[i].buy_quantity > dataDump.year_buy_quantity_max){
						dataDump.year_buy_quantity_max = data[i].buy_quantity
					}
					if(data[i].sell_quantity < dataDump.year_sell_quantity_min){
						dataDump.year_sell_quantity_min = data[i].sell_quantity
					}
					if(data[i].sell_quantity > dataDump.year_sell_quantity_max){
						dataDump.year_sell_quantity_max = data[i].sell_quantity
					}
					
					dataDump.year_buy_total = dataDump.year_buy_total + data[i].buy_price;
					dataDump.year_sell_total = dataDump.year_sell_total + data[i].sell_price;
					dataDump.year_buy_quantity_total = dataDump.year_buy_quantity_total + data[i].buy_quantity;
					dataDump.year_sell_quantity_total = dataDump.year_sell_quantity_total + data[i].sell_quantity;
				}
			}
			
			
			dataDump.day_sell_avg = ( dataDump.day_buy_total/dayCount).toFixed(2)-0;
			dataDump.day_buy_avg = ( dataDump.day_sell_total/dayCount).toFixed(2)-0;
			dataDump.day_buy_quantity_avg = ( dataDump.day_buy_quantity_total/dayCount).toFixed(2)-0;
			dataDump.day_sell_quantity_avg = ( dataDump.day_sell_quantity_total/dayCount).toFixed(2)-0;
			
			dataDump.week_sell_avg = ( dataDump.week_buy_total/weekCount).toFixed(2)-0;
			dataDump.week_buy_avg = ( dataDump.week_sell_total/weekCount).toFixed(2)-0;
			dataDump.week_buy_quantity_avg = ( dataDump.week_buy_quantity_total/weekCount).toFixed(2)-0;
			dataDump.week_sell_quantity_avg = ( dataDump.week_sell_quantity_total/weekCount).toFixed(2)-0;
			
			dataDump.month_sell_avg = ( dataDump.month_buy_total/monthCount).toFixed(2)-0;
			dataDump.month_buy_avg = ( dataDump.month_sell_total/monthCount).toFixed(2)-0;
			dataDump.month_buy_quantity_avg = ( dataDump.month_buy_quantity_total/monthCount).toFixed(2)-0;
			dataDump.month_sell_quantity_avg = ( dataDump.month_sell_quantity_total/monthCount).toFixed(2)-0;
			
			dataDump.year_sell_avg = ( dataDump.year_buy_total/yearCount).toFixed(2)-0;
			dataDump.year_buy_avg = ( dataDump.year_sell_total/yearCount).toFixed(2)-0;
			dataDump.year_buy_quantity_avg = ( dataDump.year_buy_quantity_total/yearCount).toFixed(2)-0;
			dataDump.year_sell_quantity_avg = ( dataDump.year_sell_quantity_total/yearCount).toFixed(2)-0;

			delete dataDump.day_buy_total;
			delete dataDump.day_sell_total;
			delete dataDump.day_buy_quantity_total;
			delete dataDump.day_sell_quantity_total;
			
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
			
			db.collection("allInfo").update({id:dataDump.id-0},{$set: dataDump},{ upsert: true })
		//*/
		}

		next()
    })
};