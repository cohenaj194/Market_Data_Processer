const data 		= require("../data.json");
const custom 	= require("../JS/custom.js");
const key 		= data.key

module.exports = function(ctx) {
    const db     	= ctx.db
    const server 	= ctx.server
	const logger 	= ctx.logger
	
	// Puts teh IDS into the db
	server.post('/gw2/v1/ids', (req, res, next) => {
		if(req.header("auth") != key){res.send(500, "Access denied");return next()}
		logger.log("info","IDs: Update - Start")

		const data = JSON.parse(req.body)	
		
		var updateArray = []
		for(i=0;i<data.ids.length;i++){
			var updateParameter = { 
				updateOne :
				{
					"filter" : { "id" : data.ids[i] -0 },
					"update" : {
						$set: {id:data.ids[i] -0},
						$setOnInsert: { 
							firstAdded: new Date().toISOString(),
							lastUpdate: new Date().toISOString(),
							lastHourlyUpdate:new Date(1).toISOString(),
							lastStatsUpdate:new Date(1).toISOString()
							
						}
					},
					"upsert" : true
				}
			}
			updateArray.push(updateParameter)
		}

		db.collection("allInfo").bulkWrite(updateArray,{ ordered : false })
					.then(misc => logger.log("info","IDs: Update - End"))
					.then(misc => res.send(200, "Success"))
					.catch(err => logger.log("error","IDs: "+err))

		next()
    })
}