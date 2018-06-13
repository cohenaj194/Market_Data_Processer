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
		var ISO = data.ISO;
		res.send(200,"success");
		

		logger.log("info","Prices: Current - Start");

        var updateArray = [];
        var marketDataArray = [];
        const input = data.info;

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
				updateArray.push(updateParameter);
				input[i].deleteDate = Date.parse(input[i].lastUpdate);
                var updateParameter2 = { updateOne :
                        {
                            "filter" : { "id" : input[i].id -0 },
                            "update" : {
                                $set: {id:input[i].id -0},
                            	$push: { fiveMin: input[i] }
                            	},
                            "upsert" : true
                        }
                };

                marketDataArray.push(updateParameter2);
			}
		}
		db.collection("allInfo").bulkWrite(updateArray,{ ordered : false })
				.then(() => logger.log("info","Prices: Current - End"))
				//.then(function(){if(statsKey === true){hourlyController()}})
				.catch(err => logger.log("error","addCurrentPrices: "+err));

        db.collection("marketData").bulkWrite(marketDataArray,{ ordered : false })
            .then(() => logger.log("info","Prices: History - End"))
            //.then(function(){if(statsKey === true){hourlyController()}})
            .catch(err => logger.log("error","addCurrentPrices: "+err));

		next()
    })
};