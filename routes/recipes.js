const json2csv 	= require('json2csv');
const data 		= require("../data.json");
const custom 	= require("silveress_custom");
const customFunctions 	= require("silveress_custom/Compact/silveress_custom_compact");
const key 		= data.key;

module.exports = function(ctx) {
    const db     	= ctx.db;
    const server 	= ctx.server;
	const logger 	= ctx.logger;
	const ga		= ctx.ga;
	
	// Puts the recipe IDS into the db
	server.post('/gw2/v1/recipes/ids', (req, res, next) => {
		if(req.header("auth") !== key){res.send(500, "Access denied");return next()}
		logger.log("info","Recipe: Adding IDs - Start");
		
		const data = JSON.parse(req.body);

		var updateArray = [];
		for(i=0;i<data.ids.length;i++){
			var updateParameter = { 
				updateOne :
				{
					"filter" : { "id" : data.ids[i] -0 },
					"update" : {
						$set: {id:data.ids[i]},
						$setOnInsert: { 
							firstAdded: new Date().toISOString()
						}
					},
					"upsert" : true
				}
			};
			updateArray.push(updateParameter)
		}

		db.collection("recipeInfo").bulkWrite(updateArray,{ ordered : false })
					.then(misc => logger.log("info","Recipe: Adding IDs - End"))
					.then(misc => res.send(200, "Success"))
					.catch(err => logger.log("error","Recipe: "+err));

		next()
    });
	
	server.get('/gw2/v1/recipes/ids', (req, res, next) => {
		if(req.header("auth") !== key){res.send(500, "Access denied");return next()}
		let	beautify  = req.query.beautify || "human";
		
		db.collection("recipeInfo")
			.find({})
			.project({ _id: 0,id:1,createdBy:1})
			.sort({id:1})
			.toArray()
			.then(result => res.sendRaw(200, customFunctions.beautifyJSON(result,beautify),{'Content-Type': "application/json; charset=utf-8"}))
            .catch(err => res.send(500, err));

		next()
    });
	
	server.post('/gw2/v1/recipes/input', (req, res, next) => {
		if(req.header("auth") !== key){res.send(500, "Access denied");return next()}
		logger.log("info","Recipe: Adding Data - Start");
		
		const data = JSON.parse(req.body);

		var updateArray = [];
		
		for(i=0;i<data.length;i++){
			var updateParameter = { 
				updateOne :
				{
					"filter" : { "id" : data[i].id -0 },
					"update" : {
						$set: data[i],
						$setOnInsert: { 
							firstAdded: new Date().toISOString()
						}
					},
					"upsert" : true
				}
			};
			updateArray.push(updateParameter)
		}

		db.collection("recipeInfo").bulkWrite(updateArray,{ ordered : false })
					.then(misc => logger.log("info","Recipe: Adding Data - End"))
					.then(misc => res.send(200, "Success"))
					.catch(err => logger.log("error","Recipe: "+err));

		next()
    });
	
	
	server.get('/gw2/v1/recipes/csv', (req, res, next) => {
		if(req.header("auth") !== key){custom.sendPageview(req, ga)}
		var fields = "";
		if(typeof req.query.fields !== "undefined"){
			fields  = req.query.fields.split(",")
		}else{
			fields  = ["id","createdBy","output","outputQuantity","item_1_id","item_1_quantity","item_2_id","item_2_quantity","item_3_id","item_3_quantity","item_4_id","item_4_quantity"];
		}

		db.collection("recipeInfo")
			.find({})
			.sort({id:1})
			.project({ _id: 0})
			.toArray()
			.then(function (json){
				return json2csv({ data: json, fields: fields });
			})
			.then(csv => res.send(200,csv,{'Content-Type': "text/csv; charset=utf-8"}))
            .catch(err => res.send(500, err));
		
        next()
    });
	
	server.get('/gw2/v1/recipes/json', (req, res, next) => {
		if(req.header("auth") !== key){custom.sendPageview(req, ga)}
		
		let	beautify  = req.query.beautify || "human";
		
		db.collection("recipeInfo")
			.find({})
			.project({ _id: 0})
			.sort({id:1})
			.toArray()
			.then(result => res.sendRaw(200, customFunctions.beautifyJSON(result,beautify),{'Content-Type': "application/json; charset=utf-8"}))
            .catch(err => res.send(500, err));
		
        next()
    })
	
	
	
	
};