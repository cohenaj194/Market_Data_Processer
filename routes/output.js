const json2csv 	= require('json2csv');
const custom 	= require("../JS/custom.js");

module.exports = function(ctx) {
	const db     	= ctx.db
    const server 	= ctx.server
	const logger 	= ctx.logger
	
	server.get('/gw2/v1/output/csv', (req, res, next) => {
		custom.sendPageview(req)
		
		if(typeof req.query.fields != "undefined"){
			var	fields  = req.query.fields.split(",")
		}else{
			var	fields  = ["id","lastUpdate","buy_quantity","buy_price","sell_quantity","sell_price"];
		}

		db.collection("allInfo")
			.find({})
			.project({ _id: 0})
			.toArray()
			.then(result => res.send(200, json2csv({ data: result, fields: fields }),{'Content-Type': "text/csv; charset=utf-8"}))
            .catch(err => res.send(500, err))
		
        next()
    })
		server.get('/gw2/v1/output/json/:sorting', (req, res, next) => {
		custom.sendPageview(req)
        let limit = parseInt(req.query.limit, 10) || 20000;
        let	skip  = parseInt(req.query.skip, 10) || 0;
		let	beautify  = req.query.beautify || "human";
		var sorting = req.params.sorting.toString().toLowerCase()
		
		if(sorting == "base"){
			db.collection("baseInfo")
			.find({})
			.project({ _id: 0})
			.toArray()
			.then(result => res.sendRaw(200, custom.beautifyJSON(result,beautify),{'Content-Type': "application/json; charset=utf-8"}))
            .catch(err => res.send(500, err))
		}
		if(sorting == "all"){
			db.collection("allInfo")
			.find({})
			.project({ _id: 0})
			.toArray()
			.then(result => res.sendRaw(200, custom.beautifyJSON(result,beautify),{'Content-Type': "application/json; charset=utf-8"}))
            .catch(err => res.send(500, err))
		}
    })
}