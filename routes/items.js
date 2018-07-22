const json2csv 	= require('json2csv');
const custom 	= require("silveress_custom");
const customExtra = require("silveress_custom/silveress_custom_extra");
const data 		= require("../data.json");
const key 		= data.key;

module.exports = function(ctx) {
	const db     	= ctx.db;
    const server 	= ctx.server;
	const logger 	= ctx.logger;
    const ga		= ctx.ga;
	
	server.get('/gw2/v1/items/csv', (req, res, next) => {
		if(req.header("auth") !== key){customExtra.sendPageview(req, ga)}
		const fields = req.query.fields || "id,name,lastUpdate,buy_quantity,buy_price,sell_quantity,sell_price";
		const decimal = req.query.decimal || ".";

        let filter = {marketable:true};
        if(typeof req.query.filter !== "undefined"){
            filter = {};
            let filterQuery = req.query.filter;
            if(filterQuery.length>= 3 && filterQuery.indexOf(":") !== -1) {
                let splitFilter = filterQuery.split(',');
                let fieldObject = {};
                if (typeof splitFilter === 'object') {
                    for (let i = 0; i < splitFilter.length; i++) {
                        if(splitFilter[i].length >= 3) {
                            let field = splitFilter[i];
                            let c = field.split(':');
                            let searchTerm = c[1];

                            if (searchTerm === "TRUE" || field === "FALSE") {
                                if (searchTerm === "TRUE") {
                                    searchTerm = true;
                                }
                                if (searchTerm === "FALSE") {
                                    searchTerm = false;
                                }
                            } else {
                                searchTerm = c[1].charAt(0).toUpperCase() + c[1].slice(1);

                            }
                            fieldObject[c[0]] = searchTerm;
                        }
                    }
                }
                filter = fieldObject;
            }
        }


		db.collection("allInfo")
			.find(filter)
			.sort({id:1})
			.project({ _id: 0})
			.toArray()
			.then(function (json){
				try {
					if(decimal !== "."){
						let convertedArray = [];
						for(let i=0;i<json.length;i++){
                            let jsonString = JSON.stringify(json[i]);
							jsonString.replace(/./g , decimal);
							convertedArray.push(JSON.parse(jsonString))
						}
						json = convertedArray
					}
				}
				catch(err) {
					console.log(err)
				}

				try {
					return json2csv({ data: json, fields: fields.split(",") });
				}
				catch(err) {
					console.log(err)
				}
			})
			.then(csv => res.send(200,csv,{'Content-Type': "text/csv; charset=utf-8"}))
            .catch(err => res.send(500, err));
		
        next()
    });
	
	server.get('/gw2/v1/items/json', (req, res, next) => {
		if(req.header("auth") !== key){customExtra.sendPageview(req, ga)}
		const beautify  = req.query.beautify 	|| "human";
        const fields 	= req.query.fields 		|| "id,name,lastUpdate,buy_quantity,buy_price,sell_quantity,sell_price";
        const fieldsArray = fields.split(",");

		var projection = {};
		projection._id = 0;

        for(i=0;i<fieldsArray.length;i++){
            projection[fieldsArray[i]] =1
        }

		var filter = {marketable:true};
		if(typeof req.query.filter !== "undefined"){
            filter = {};
			var filterQuery = req.query.filter;
			if(filterQuery.length>= 3 && filterQuery.indexOf(":") !== -1) {
                var splitFilter = filterQuery.split(',');
                var fieldObject = {};
                if (typeof splitFilter === 'object') {
                    for (i = 0; i < splitFilter.length; i++) {
                    	if(splitFilter[i].length >= 3) {
                            var field = splitFilter[i];
                            var c = field.split(':');
                            var searchTerm = c[1];

                            if (searchTerm === "TRUE" || field === "FALSE") {
                                if (searchTerm === "TRUE") {
                                    searchTerm = true;
                                }
                                if (searchTerm === "FALSE") {
                                    searchTerm = false;
                                }
                            } else {
                                searchTerm = c[1].charAt(0).toUpperCase() + c[1].slice(1);

                            }
                            fieldObject[c[0]] = searchTerm;
                        }
                    }
                }
                filter = fieldObject;
            }
		}
		
		db.collection("allInfo")
			.find(filter)
			.project(projection)
			.sort({id:1})
			.toArray()
			.then(result => res.sendRaw(200, custom.beautifyJSON(result,beautify),{'Content-Type': "application/json; charset=utf-8"}))
            .catch(err => res.send(500, err));
		
        next()
    });
	
		// personal use stuff
		server.get('/gw2/v1/items/json/:sorting', (req, res, next) => {
		let	beautify  = req.query.beautify || "human";
		var sorting = req.params.sorting.toString().toLowerCase();
		let	id  = req.query.id || 24;
		
		if(sorting === "base"){
			if(req.header("auth") !== key){res.send(500, "Access denied");customExtra.sendPageview(req, ga);logger.log("warn","Unauth Access: " + req.headers["x-forwarded-for"]);return next()}
			db.collection("baseInfo")
			.find({})
			.project({ _id: 0})
			.toArray()
			.then(result => res.sendRaw(200, custom.beautifyJSON(result,beautify),{'Content-Type': "application/json; charset=utf-8"}))
            .catch(err => res.send(500, err))
		}
		if(sorting === "all"){
			if(req.header("auth") !== key){res.send(500, "Access denied");customExtra.sendPageview(req, ga);logger.log("warn","Unauth Access: " + req.headers["x-forwarded-for"]);return next()}
			db.collection("allInfo")
			.find({})
			.project({ _id: 0,lastCustomUpdate:0})
			.sort({id:1})
			.toArray()
			.then(result => res.sendRaw(200, custom.beautifyJSON(result,beautify),{'Content-Type': "application/json; charset=utf-8"}))
            .catch(err => res.send(500, err))
		}
		if(sorting === "base2"){
			id= id-0;
			//if(req.header("auth") != key){res.send(500, "Access denied");sendPageview.sendPageview(req);logger.log("warn","Unauth Access: " + req.headers["x-forwarded-for"]);return next()}
			db.collection("baseInfo2")
			.find({id:id})
			.project({ _id: 0})
			.toArray()
			.then(result => res.sendRaw(200, custom.beautifyJSON(result,beautify),{'Content-Type': "application/json; charset=utf-8"}))
            .catch(err => res.send(500, err))
		}
		if(sorting === "refreshstats"){
			if(req.header("auth") !== key){res.send(500, "Access denied");customExtra.sendPageview(req, ga);logger.log("warn","Unauth Access: " + req.headers["x-forwarded-for"]);return next()}
			db.collection("allInfo")
			.find({})
			.sort({lastUpdate:1})
			.project({ _id: 0})
			.toArray()
			.then(result => res.sendRaw(200, custom.beautifyJSON(result,beautify),{'Content-Type': "application/json; charset=utf-8"}))
            .catch(err => res.send(500, err))
		}
		if(sorting === "refreshstats2"){
			if(req.header("auth") !== key){res.send(500, "Access denied");customExtra.sendPageview(req, ga);logger.log("warn","Unauth Access: " + req.headers["x-forwarded-for"]);return next()}
			db.collection("allInfo")
			.find({})
			.sort({lastUpdate:1})
			.project({ _id: 0, id:1, name:1,lastHourlyUpdate:1,lastStatsUpdate:1,statID:1,statName:1,upgrade1:1,upgradeName:1})
			.toArray()
			.then(result => res.sendRaw(200, custom.beautifyJSON(result,beautify),{'Content-Type': "application/json; charset=utf-8"}))
            .catch(err => res.send(500, err));
		}
    });

    server.get('/gw2/v1/items/keys', async(req, res) => {
        if(req.header("auth") !== key){customExtra.sendPageview(req, ga)}
        const keysOutput = await db.collection("allInfo")
            .find({})
			.limit(1000)
            .sort({id:1})
            .toArray()
			.catch(err => res.send(500, err));

        var keys = [];
		for(i=0;i<keysOutput.length;i++){
			var itemKeys = Object.keys(keysOutput[i]);
			for(ii=0;ii<itemKeys.length;ii++){
				if(keys.indexOf(itemKeys[ii]) === -1 && itemKeys[ii] !== "_id"){
					keys.push(itemKeys[ii]);
				}
			}
		}
        res.sendRaw(200, custom.beautifyJSON(keys,"human"),{'Content-Type': "application/json; charset=utf-8"});
	});
};