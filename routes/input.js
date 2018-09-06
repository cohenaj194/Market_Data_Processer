const data 		= require("../data.json");
const key 		= data.key;
const statsKey 	= data.stats;

module.exports = function(ctx) {
    const db     	= ctx.db;
    const server 	= ctx.server;
	const logger 	= ctx.logger;
	
	
	server.post('/gw2/v1/items', async (req, res, next) => {
		if(req.header("auth") !== key){res.send(500, "Access denied");return next()}
		const data = JSON.parse(req.body);
		logger.log("info","Items: Update - Start");
		//console.log(data)
		
		let updateArray = [];
		for(let i=0; i< data.length; i++){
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
			if(updateArray.length < 30000){
                await db.collection("allInfo").bulkWrite(updateArray,{ ordered : false }).catch(err => logger.log("error","addItemData: "+err));
                logger.log("info","Items: Update - End");
                res.send(200, "Success");
			}else{
                let tmpArray1 = [];
                let tmpArray2 = [];
				for(let i =0;i<30000;i++){
                    tmpArray1.push(updateArray[i])
				}
                for(let i =30000;i<updateArray.length;i++){
                    tmpArray2.push(updateArray[i])
                }
                await db.collection("allInfo").bulkWrite(tmpArray1,{ ordered : false }).catch(err => logger.log("error","addItemData: "+err));
                await db.collection("allInfo").bulkWrite(tmpArray2,{ ordered : false }).catch(err => logger.log("error","addItemData: "+err));
                logger.log("info","Items: Update - End");
                res.send(200, "Success");
            }
		}else{
			logger.log("info","Items: Update - End");
			res.send(200, "success")
		}
		next();
    });

    server.post('/gw2/v1/skins', (req, res, next) => {
        if(req.header("auth") !== key){res.send(500, "Access denied");return next()}
        const data = JSON.parse(req.body);
        res.send(200,"success");
        logger.log("info","Skins: Start");

        let updateArray = [];
        for(let i=0; i<data.length;i++){
            if(typeof data[i].id !== "undefined"){
                let updateParameter = { updateOne :
                        {
                            "filter" : { "id" : data[i].id -0 },
                            "update" : {$set: data[i]},
                            "upsert" : true
                        }
                };
                updateArray.push(updateParameter);
            }
        }

        db.collection("skins").bulkWrite(updateArray,{ ordered : false })
            .then(() => logger.log("info","Skins: End"))
            .catch(err => logger.log("error","addCurrentSkins: "+err));

        next()
    })
};