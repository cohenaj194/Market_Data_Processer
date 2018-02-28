const json2csv 	= require('json2csv');
const custom 	= require("../JS/custom.js");
const data 		= require("../data.json");
const key 		= data.key

module.exports = function(ctx) {
	const db     	= ctx.db
    const server 	= ctx.server
	const logger 	= ctx.logger
	
	server.get('/gw2/v1/output/csv', (req, res, next) => {
		if(req.header("auth") != key){custom.sendPageview(req)}
		
		if(typeof req.query.fields != "undefined"){
			var	fields  = req.query.fields.split(",")
		}else{
			var	fields  = ["id","name","lastUpdate","buy_quantity","buy_price","sell_quantity","sell_price"];
		}

		db.collection("allInfo")
			.find({})
			.sort({id:1})
			.project({ _id: 0})
			.toArray()
			.then(function (json){
				return json2csv({ data: json, fields: fields });
			})
			.then(csv => res.send(200,csv,{'Content-Type': "text/csv; charset=utf-8"}))
            .catch(err => res.send(500, err))
		
        next()
    })
	
	server.get('/gw2/v1/output/json', (req, res, next) => {
		if(req.header("auth") != key){custom.sendPageview(req)}
		
		let	beautify  = req.query.beautify || "human";
		
		db.collection("allInfo")
			.find({})
			.project({ _id: 0,lastCustomUpdate:0})
			.sort({id:1})
			.toArray()
			.then(result => res.sendRaw(200, custom.beautifyJSON(result,beautify),{'Content-Type': "application/json; charset=utf-8"}))
            .catch(err => res.send(500, err))
		
        next()
    })
	
		// personal use stuff
		server.get('/gw2/v1/output/json/:sorting', (req, res, next) => {
        let limit = parseInt(req.query.limit, 10) || 20000;
        let	skip  = parseInt(req.query.skip, 10) || 0;
		let	beautify  = req.query.beautify || "human";
		var sorting = req.params.sorting.toString().toLowerCase()
		let	id  = req.query.id || 24;
		
		if(sorting == "base"){
			if(req.header("auth") != key){res.send(500, "Access denied");custom.sendPageview(req);logger.log("warn","Unauth Access: " + req.headers["x-forwarded-for"]);return next()}
			db.collection("baseInfo")
			.find({})
			.project({ _id: 0})
			.toArray()
			.then(result => res.sendRaw(200, custom.beautifyJSON(result,beautify),{'Content-Type': "application/json; charset=utf-8"}))
            .catch(err => res.send(500, err))
		}
		if(sorting == "all"){
			if(req.header("auth") != key){res.send(500, "Access denied");custom.sendPageview(req);logger.log("warn","Unauth Access: " + req.headers["x-forwarded-for"]);return next()}
			db.collection("allInfo")
			.find({})
			.project({ _id: 0,lastCustomUpdate:0})
			.sort({id:1})
			.toArray()
			.then(result => res.sendRaw(200, custom.beautifyJSON(result,beautify),{'Content-Type': "application/json; charset=utf-8"}))
            .catch(err => res.send(500, err))
		}
		if(sorting == "base2"){
			console.log(id)
			id= id-0
			//if(req.header("auth") != key){res.send(500, "Access denied");custom.sendPageview(req);logger.log("warn","Unauth Access: " + req.headers["x-forwarded-for"]);return next()}
			db.collection("baseInfo2")
			.find({id:id})
			.project({ _id: 0})
			.toArray()
			.then(result => res.sendRaw(200, custom.beautifyJSON(result,beautify),{'Content-Type': "application/json; charset=utf-8"}))
            .catch(err => res.send(500, err))
		}
		if(sorting == "refreshstats"){
			if(req.header("auth") != key){res.send(500, "Access denied");custom.sendPageview(req);logger.log("warn","Unauth Access: " + req.headers["x-forwarded-for"]);return next()}
			db.collection("allInfo")
			.find({})
			.sort({lastCustomUpdate:1})
			.project({ _id: 0})
			.toArray()
			.then(result => res.sendRaw(200, custom.beautifyJSON(result,beautify),{'Content-Type': "application/json; charset=utf-8"}))
            .catch(err => res.send(500, err))
		}
		if(sorting == "refreshstats2"){
			//if(req.header("auth") != key){res.send(500, "Access denied");custom.sendPageview(req);logger.log("warn","Unauth Access: " + req.headers["x-forwarded-for"]);return next()}
			db.collection("allInfo")
			.find({})
			.sort({lastCustomUpdate:1})
			.project({ _id: 0, id:1, name:1,lastHourlyUpdate:1,lastStatsUpdate:1})
			.toArray()
			.then(result => res.sendRaw(200, custom.beautifyJSON(result,beautify),{'Content-Type': "application/json; charset=utf-8"}))
            .catch(err => res.send(500, err))
		}
    })
}