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
        let sortedQuery = custom.querySorter(req.query,{beautify:false,fields:true,project:false,filter:true, ids:false, start:false, end:false},"items");
		const decimal = req.query.decimal || ".";

		db.collection("allInfo")
			.find(sortedQuery.find)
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
					return json2csv({ data: json, fields: sortedQuery.fields.split(",") });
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
        let sortedQuery = custom.querySorter(req.query,{beautify:true,fields:true,project:true,filter:true, ids:false, start:false, end:false},"items");

		db.collection("allInfo")
			.find(sortedQuery.find)
			.project(sortedQuery.project)
			.sort({id:1})
			.toArray()
			.then(result => res.sendRaw(200, custom.beautifyJSON(result,sortedQuery.beautify),{'Content-Type': "application/json; charset=utf-8"}))
            .catch(err => res.send(500, err));

        next()
    });

    server.get('/gw2/v1/skins/json', (req, res, next) => {
        if(req.header("auth") !== key){customExtra.sendPageview(req, ga)}
        let sortedQuery = custom.querySorter(req.query,{beautify:true,fields:true,project:true,filter:true, ids:false, start:false, end:false},"skins","id,details,flags,icon,name,rarity,restrictions,type");

        db.collection("skins")
            .find(sortedQuery.find)
            .project(sortedQuery.project)
            .sort({id:1})
            .toArray()
            .then(result => res.sendRaw(200, custom.beautifyJSON(result,sortedQuery.beautify),{'Content-Type': "application/json; charset=utf-8"}))
            .catch(err => res.send(500, err));

        next()
    });
		// personal use stuff
		server.get('/gw2/v1/items/json/:sorting', (req, res, next) => {
		let	beautify  = req.query.beautify || "human";
		let sorting = req.params.sorting.toString().toLowerCase();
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

        let keys = [];
        for(let i=0;i<keysOutput.length;i++){
            let itemKeys = Object.keys(keysOutput[i]);
            for(let ii=0;ii<itemKeys.length;ii++){
                if(keys.indexOf(itemKeys[ii]) === -1 && itemKeys[ii] !== "_id"){
                    keys.push(itemKeys[ii]);
                }
            }
        }
        res.sendRaw(200, custom.beautifyJSON(keys,"human"),{'Content-Type': "application/json; charset=utf-8"});
    });

    server.get('/gw2/v1/skins/keys', async(req, res) => {
        if(req.header("auth") !== key){customExtra.sendPageview(req, ga)}
        const keysOutput = await db.collection("skins")
            .find({})
            .limit(1000)
            .sort({id:1})
            .toArray()
            .catch(err => res.send(500, err));

        let keys = [];
        for(let i=0;i<keysOutput.length;i++){
            let itemKeys = Object.keys(keysOutput[i]);
            for(let ii=0;ii<itemKeys.length;ii++){
                if(keys.indexOf(itemKeys[ii]) === -1 && itemKeys[ii] !== "_id"){
                    keys.push(itemKeys[ii]);
                }
            }
        }
        res.sendRaw(200, custom.beautifyJSON(keys,"human"),{'Content-Type': "application/json; charset=utf-8"});
    });
};