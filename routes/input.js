const data 		= require("../data.json");
const custom 	= require("../JS/custom.js");
const key 		= data.key

module.exports = function(ctx) {
    const db     	= ctx.db
    const server 	= ctx.server
	const logger 	= ctx.logger
	
	
	server.post('/gw2/v1/items', (req, res, next) => {
		if(req.header("auth") != key){res.send(500, "Access denied");return next()}
		const data = JSON.parse(req.body)
		logger.log("info","Updating Items")
		//console.log(data)
		
		for(i=0; i< data.length; i++){
			if(i == data.length -1){
				db.collection("allInfo").update({ "id" : data[i].id -0},{$set: data[i]},{ upsert: true })
					.then(function(json){
						logger.log("info","Updated Items")
						return json
					})
					.then(doc => res.send(200, doc.ops[0]))
					.catch(err => res.send(500, err))
			}else{
				db.collection("allInfo").update({ "id" : data[i].id -0},{$set: data[i]},{ upsert: true })
			}
		}
		
    })
	
	
	server.post('/gw2/v1/input', (req, res, next) => {
		if(req.header("auth") != key){res.send(500, "Access denied");return next()}
        const data = JSON.parse(req.body)
		var priceData = data.info
		var ISO = data.ISO
		
		logger.log("info","Merging: Searching")
		db.collection("allInfo")
		.find({})
		.toArray()
		// Merge the two results
		.then(
			function (fromDB){
				logger.log("info","Merging: Start")
				var result = []
				var currentTime = new Date().toISOString()
				
				for(i=0; i<data.info.length;i++){
					var newObject = data.info[i]
					var oldObject = fromDB.find(function (obj) { return obj.id === data.info[i].id; });
					var mergedObject = Object.assign({}, oldObject, newObject);
					mergedObject.ISO = currentTime
					if(typeof mergedObject.lastCustomUpdate == "undefined"){
						mergedObject.lastCustomUpdate = new Date(1).toISOString()
					}

					result.push(mergedObject)
				}
				logger.log("info","Merging: End")
				return result
			}
		)
		// then drop the old info and replace it
		.then(function(result){
			db.collection("allInfo").drop()
				.then(function(dropped){
					db.collection("allInfo").insert(result).then(doc =>res.send(200, doc.ops[0])).then(misc => addHourlyData(priceData,result))
				})
				.catch(function(dropped){
					db.collection("allInfo").insert(result).then(doc =>res.send(200, doc.ops[0])).then(misc => addHourlyData(priceData,result))
				})
		})
		.catch(err => console.log(err))
			
		function addHourlyData(output,result2){
			var result = output.sort(function(a, b) {return (a.lastCustomUpdate < b.lastCustomUpdate) ? -1 : ((a.lastCustomUpdate > b.lastCustomUpdate) ? 1 : 0);});
			var updateArray = []
			
			for(i=0; i<(result.length/12)+1;i++){
				var id = result[i].id
				delete result[i].id
				result[i].ISO = ISO

				var updateParameter = { updateOne :
					{
						"filter" : { "id" : id },
						"update" : { $addToSet : { "data" : result[i] } },
						"upsert" : true
					}
				}

				updateArray.push(updateParameter)
			}
			logger.log("info","Prices: Start Input")
			db.collection("baseInfo2").bulkWrite(updateArray,{ ordered : false })
				.then(logOfBatch => logger.log("info","Prices: End Input"))
				.then(misc => createStats(result2))
				.catch(err => console.log(err))
				
		}	
		
		function createStats(output){
			logger.log("info","Stats: Start")
			// Sorting it so oldest/newly added items first
			var result = output.sort(function(a, b) {return (a.lastCustomUpdate < b.lastCustomUpdate) ? -1 : ((a.lastCustomUpdate > b.lastCustomUpdate) ? 1 : 0);});
			
			var currentDate = new Date()
			var oneYearAgo = new Date();
			oneYearAgo.setFullYear(currentDate.getYear() - 1);
			oneYearAgo = oneYearAgo.toISOString()
			var oneMonthAgo = new Date();
			oneMonthAgo.setMonth(currentDate.getMonth() - 1);
			oneMonthAgo = oneMonthAgo.toISOString()	
			var oneWeekAgo = new Date();
			oneWeekAgo.setDate(currentDate.getDay() - 7);
			oneWeekAgo = oneWeekAgo.toISOString()	
			var oneDayAgo = new Date();
			oneDayAgo.setDate(currentDate.getDay() - 1);
			oneDayAgo = oneDayAgo.toISOString()	
			var testID = result[0].id
			
			for(i=0; i<(result.length/288);i++){
				db.collection("baseInfo2").find(
					{$and:[
						{id:result[i].id},
						{ "data.ISO": { $gte: oneYearAgo } }
					]}
				)
				.sort({"data.ISO":1})
				.project({ _id: 0}).toArray()
					.then(
						function(input){
							
							
							
							var data = input[0].data
							var dataDump = {}
							
							dataDump.id = input[0].id
							
							
							
							dataDump.day_buy_min = 999999999999
							dataDump.day_buy_max = 0		
							dataDump.day_sell_min = 999999999999
							dataDump.day_sell_max = 0
							dataDump.day_buy_quantity_min = 999999999999
							dataDump.day_buy_quantity_max = 0
							dataDump.day_sell_quantity_min = 999999999999
							dataDump.day_sell_quantity_max = 0
							dataDump.day_buy_total = 0
							dataDump.day_sell_total = 0
							dataDump.day_buy_quantity_total = 0
							dataDump.day_sell_quantity_total = 0
							
							dataDump.week_buy_min = 999999999999
							dataDump.week_buy_max = 0		
							dataDump.week_sell_min = 999999999999
							dataDump.week_sell_max = 0
							dataDump.week_buy_quantity_min = 999999999999
							dataDump.week_buy_quantity_max = 0
							dataDump.week_sell_quantity_min = 999999999999
							dataDump.week_sell_quantity_max = 0
							dataDump.week_buy_total = 0
							dataDump.week_sell_total = 0
							dataDump.week_buy_quantity_total = 0
							dataDump.week_sell_quantity_total = 0
							
							dataDump.month_buy_min = 999999999999
							dataDump.month_buy_max = 0		
							dataDump.month_sell_min = 999999999999
							dataDump.month_sell_max = 0
							dataDump.month_buy_quantity_min = 999999999999
							dataDump.month_buy_quantity_max = 0
							dataDump.month_sell_quantity_min = 999999999999
							dataDump.month_sell_quantity_max = 0
							dataDump.month_buy_total = 0
							dataDump.month_sell_total = 0
							dataDump.month_buy_quantity_total = 0
							dataDump.month_sell_quantity_total = 0
							
							dataDump.year_buy_min = 999999999999
							dataDump.year_buy_max = 0		
							dataDump.year_sell_min = 999999999999
							dataDump.year_sell_max = 0
							dataDump.year_buy_quantity_min = 999999999999
							dataDump.year_buy_quantity_max = 0
							dataDump.year_sell_quantity_min = 999999999999
							dataDump.year_sell_quantity_max = 0
							dataDump.year_buy_total = 0
							dataDump.year_sell_total = 0
							dataDump.year_buy_quantity_total = 0
							dataDump.year_sell_quantity_total = 0
							
							
							var dayCount = 0
							var weekCount = 0
							var monthCount = 0
							var yearCount = 0
							

							for(i =0; i<data.length;i++){
								if(data[i].ISO >= oneDayAgo){
									dayCount++
									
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
									
									dataDump.day_buy_total = dataDump.day_buy_total + data[i].buy_price
									dataDump.day_sell_total = dataDump.day_sell_total + data[i].sell_price
									dataDump.day_buy_quantity_total = dataDump.day_buy_quantity_total + data[i].buy_quantity
									dataDump.day_sell_quantity_total = dataDump.day_sell_quantity_total + data[i].sell_quantity
								}
								
								if(data[i].ISO >= oneWeekAgo){
									weekCount++
									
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
									
									dataDump.week_buy_total = dataDump.week_buy_total + data[i].buy_price
									dataDump.week_sell_total = dataDump.week_sell_total + data[i].sell_price
									dataDump.week_buy_quantity_total = dataDump.week_buy_quantity_total + data[i].buy_quantity
									dataDump.week_sell_quantity_total = dataDump.week_sell_quantity_total + data[i].sell_quantity
								}
								
								if(data[i].ISO >= oneMonthAgo){
									monthCount++
									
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
									
									dataDump.month_buy_total = dataDump.month_buy_total + data[i].buy_price
									dataDump.month_sell_total = dataDump.month_sell_total + data[i].sell_price
									dataDump.month_buy_quantity_total = dataDump.month_buy_quantity_total + data[i].buy_quantity
									dataDump.month_sell_quantity_total = dataDump.month_sell_quantity_total + data[i].sell_quantity
								}
								
								if(data[i].ISO >= oneYearAgo){
									yearCount++
									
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
									
									dataDump.year_buy_total = dataDump.year_buy_total + data[i].buy_price
									dataDump.year_sell_total = dataDump.year_sell_total + data[i].sell_price
									dataDump.year_buy_quantity_total = dataDump.year_buy_quantity_total + data[i].buy_quantity
									dataDump.year_sell_quantity_total = dataDump.year_sell_quantity_total + data[i].sell_quantity
								}
							}
							
							
							dataDump.day_sell_avg = ( dataDump.day_buy_total/dayCount).toFixed(2)-0
							dataDump.day_buy_avg = ( dataDump.day_sell_total/dayCount).toFixed(2)-0
							dataDump.day_buy_quantity_avg = ( dataDump.day_buy_quantity_total/dayCount).toFixed(2)-0
							dataDump.day_sell_quantity_avg = ( dataDump.day_sell_quantity_total/dayCount).toFixed(2)-0
							
							dataDump.week_sell_avg = ( dataDump.week_buy_total/weekCount).toFixed(2)-0
							dataDump.week_buy_avg = ( dataDump.week_sell_total/weekCount).toFixed(2)-0
							dataDump.week_buy_quantity_avg = ( dataDump.week_buy_quantity_total/weekCount).toFixed(2)-0
							dataDump.week_sell_quantity_avg = ( dataDump.week_sell_quantity_total/weekCount).toFixed(2)-0
							
							dataDump.month_sell_avg = ( dataDump.month_buy_total/monthCount).toFixed(2)-0
							dataDump.month_buy_avg = ( dataDump.month_sell_total/monthCount).toFixed(2)-0
							dataDump.month_buy_quantity_avg = ( dataDump.month_buy_quantity_total/monthCount).toFixed(2)-0
							dataDump.month_sell_quantity_avg = ( dataDump.month_sell_quantity_total/monthCount).toFixed(2)-0
							
							dataDump.year_sell_avg = ( dataDump.year_buy_total/yearCount).toFixed(2)-0
							dataDump.year_buy_avg = ( dataDump.year_sell_total/yearCount).toFixed(2)-0
							dataDump.year_buy_quantity_avg = ( dataDump.year_buy_quantity_total/yearCount).toFixed(2)-0
							dataDump.year_sell_quantity_avg = ( dataDump.year_sell_quantity_total/yearCount).toFixed(2)-0
							
							delete dataDump.day_buy_total
							delete dataDump.day_sell_total
							delete dataDump.day_buy_quantity_total
							delete dataDump.day_sell_quantity_total
							
							delete dataDump.week_buy_total
							delete dataDump.week_sell_total
							delete dataDump.week_buy_quantity_total
							delete dataDump.week_sell_quantity_total
							
							delete dataDump.month_buy_total
							delete dataDump.month_sell_total
							delete dataDump.month_buy_quantity_total
							delete dataDump.month_sell_quantity_total
							
							delete dataDump.year_buy_total
							delete dataDump.year_sell_total
							delete dataDump.year_buy_quantity_total
							delete dataDump.year_sell_quantity_total
							
							dataDump.lastCustomUpdate = currentDate.toISOString()

							db.collection("allInfo").update({id:dataDump.id-0},dataDump,{ upsert: true })//.then(result => console.log("updated for " + dataDump.id + " and "+ result))
							
						}
					)
					.catch(err => console.log(err))
			}
			logger.log("info","Stats: End")
		}

		next()
    })
}