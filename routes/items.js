const json2csv 	= require('json2csv');
const custom 	= require("silveress_custom");
const customFunctions 	= require("silveress_custom/Compact/silveress_custom_compact");
const data 		= require("../data.json");
const key 		= data.key;

module.exports = function(ctx) {
	const db     	= ctx.db;
    const server 	= ctx.server;
	const logger 	= ctx.logger;
    const ga		= ctx.ga;
	
	server.get('/gw2/v1/items/csv', (req, res, next) => {
		if(req.header("auth") !== key){custom.sendPageview(req, ga)}
		
		var fields = req.query.fields || "id,name,lastUpdate,buy_quantity,buy_price,sell_quantity,sell_price";
		fields = fields.split(",");
		var decimal = req.query.decimal || ".";

		db.collection("allInfo")
			.find({})
			.sort({id:1})
			.project({ _id: 0})
			.toArray()
			.then(function (json){
				
			try {
				if(decimal !== "."){
					var convertedArray = [];
					for(i=0;i<json.length;i++){
						var jsonString = JSON.stringify(json[i]);
						jsonString.replace(/./g , decimal);
						//console.log(jsonString)
						jsonSnippet = JSON.parse(jsonString);
						convertedArray.push(jsonSnippet)
					}
					json = convertedArray
				}
			//	var jsonString = JSON.stringify(json)
			//	jsonString.replace(/./g , decimal);
			//	json = JSON.parse(jsonString)
			}
			catch(err) {
				console.log(err)
			}
				
			try {
				return json2csv({ data: json, fields: fields });
			}
			catch(err) {
				console.log(err)
			}
				
				
				////json.replace(/./g , decimal);
				//return json2csv({ data: json, fields: fields });
			})
			.then(csv => res.send(200,csv,{'Content-Type': "text/csv; charset=utf-8"}))
            .catch(err => res.send(500, err));
		
        next()
    });
	
	server.get('/gw2/v1/items/json', (req, res, next) => {
		if(req.header("auth") !== key){custom.sendPageview(req, ga)}
		
		let	beautify  = req.query.beautify || "human";
		
		var projection = {};
		projection._id = 0;
		projection.lastCustomUpdate = 0;
        var fields = "";
		if(typeof req.query.fields !== "undefined"){
			fields = req.query.fields.split(",");
			delete projection.lastCustomUpdate;
			for(i=0;i<fields.length;i++){
				projection[fields[i]] =1
			}
		}
		
		var filter = {};
		
		if(typeof req.query.filter !== "undefined"){
			var filterQuery = req.query.filter;
			fields = filterQuery.split(',');

            var fieldObject = {};
            if( typeof fields === 'object'){
                for(i=0;i<fields.length;i++){
                    var field = fields[i];
                    var c = field.split(':');
                    var searchTerm = c[1];

                    if(searchTerm === "TRUE" || field === "FALSE"){
                        if(searchTerm === "TRUE"){
                            searchTerm = true;
                        }
                        if(searchTerm === "FALSE"){
                            searchTerm = false;
                        }
                    }else{
                        searchTerm = c[1].charAt(0).toUpperCase() + c[1].slice(1);

                    }


                    fieldObject[c[0]] = searchTerm;
                }
            }
            filter = fieldObject;
		}
		
		db.collection("allInfo")
			.find(filter)
			.project(projection)
			//.project({ _id: 0,lastCustomUpdate:0})
			.sort({id:1})
			.toArray()
			.then(result => res.sendRaw(200, customFunctions.beautifyJSON(result,beautify),{'Content-Type': "application/json; charset=utf-8"}))
            .catch(err => res.send(500, err));
		
        next()
    });
	
		// personal use stuff
		server.get('/gw2/v1/items/json/:sorting', (req, res, next) => {
		let	beautify  = req.query.beautify || "human";
		var sorting = req.params.sorting.toString().toLowerCase();
		let	id  = req.query.id || 24;
		
		if(sorting === "base"){
			if(req.header("auth") !== key){res.send(500, "Access denied");custom.sendPageview(req, ga);logger.log("warn","Unauth Access: " + req.headers["x-forwarded-for"]);return next()}
			db.collection("baseInfo")
			.find({})
			.project({ _id: 0})
			.toArray()
			.then(result => res.sendRaw(200, customFunctions.beautifyJSON(result,beautify),{'Content-Type': "application/json; charset=utf-8"}))
            .catch(err => res.send(500, err))
		}
		if(sorting === "all"){
			if(req.header("auth") !== key){res.send(500, "Access denied");custom.sendPageview(req, ga);logger.log("warn","Unauth Access: " + req.headers["x-forwarded-for"]);return next()}
			db.collection("allInfo")
			.find({})
			.project({ _id: 0,lastCustomUpdate:0})
			.sort({id:1})
			.toArray()
			.then(result => res.sendRaw(200, customFunctions.beautifyJSON(result,beautify),{'Content-Type': "application/json; charset=utf-8"}))
            .catch(err => res.send(500, err))
		}
		if(sorting === "base2"){
			id= id-0;
			//if(req.header("auth") != key){res.send(500, "Access denied");custom.sendPageview(req);logger.log("warn","Unauth Access: " + req.headers["x-forwarded-for"]);return next()}
			db.collection("baseInfo2")
			.find({id:id})
			.project({ _id: 0})
			.toArray()
			.then(result => res.sendRaw(200, customFunctions.beautifyJSON(result,beautify),{'Content-Type': "application/json; charset=utf-8"}))
            .catch(err => res.send(500, err))
		}
		if(sorting === "refreshstats"){
			if(req.header("auth") !== key){res.send(500, "Access denied");custom.sendPageview(req, ga);logger.log("warn","Unauth Access: " + req.headers["x-forwarded-for"]);return next()}
			db.collection("allInfo")
			.find({})
			.sort({lastUpdate:1})
			.project({ _id: 0})
			.toArray()
			.then(result => res.sendRaw(200, customFunctions.beautifyJSON(result,beautify),{'Content-Type': "application/json; charset=utf-8"}))
            .catch(err => res.send(500, err))
		}
		if(sorting === "refreshstats2"){
			if(req.header("auth") !== key){res.send(500, "Access denied");custom.sendPageview(req, ga);logger.log("warn","Unauth Access: " + req.headers["x-forwarded-for"]);return next()}
			db.collection("allInfo")
			.find({})
			.sort({lastUpdate:1})
			.project({ _id: 0, id:1, name:1,lastHourlyUpdate:1,lastStatsUpdate:1,statID:1,statName:1,upgrade1:1,upgradeName:1})
			.toArray()
			.then(result => res.sendRaw(200, customFunctions.beautifyJSON(result,beautify),{'Content-Type': "application/json; charset=utf-8"}))
            .catch(err => res.send(500, err))
		}
    })
};