const data 		= require("../data.json");
const custom 	= require("../JS/custom.js");
const key 		= data.key

module.exports = function(ctx) {
    const db     	= ctx.db
    const server 	= ctx.server
	const logger 	= ctx.logger
	const ua 		= ctx.ua
	const ga 		= ctx.ga
	const uuid 		= ctx.uuid
	
	server.post('/gw2/v1/', (req, res, next) => {
		if(req.header("auth") != key){res.send(500, "Access denied");return next()}
        const data = JSON.parse(req.body)
		var region = req.context.region.toString().toLowerCase()
		
		logger.log("info",region + "\t Clearing Current")
		db.collection(region + "Current").drop()
		.then(function(dropped){
			logger.log("info",region + "\t Updating Current")
			db.collection(region + "Current").insert(data)
		})
		.catch(function(dropped){
			logger.log("info",region + "\t Updating Current")
			db.collection(region + "Current").insert(data)
		})
		
		logger.log("info",region + "\t Updating History")
		db.collection(region + "History").insert(data)
		
		for(i=0; i< data.length; i++){
			delete data[i]._id
			if(i == data.length -1){
				db.collection(region + "CurrentTop").update({ "id" : data[i].id -0},data[i],{ upsert: true })
					.then(doc => res.send(200, doc.ops[0]))
					.catch(err => res.send(500, err))
				logger.log("info",region + "\t Completed CurrentTop")
			}else{
				db.collection(region + "CurrentTop").update({ "id" : data[i].id -0},data[i],{ upsert: true })
			}
		}
				
		next()
    })
	
	// Returns list of ID's available for /:region/:current
	server.get('/bns/v3/market/:region/:current', (req, res, next) => {
		ua(ga,uuid(req.userAgent() + req.headers["accept-language"] + req.headers["x-forwarded-for"]),{https: true}).pageview({dp: req.href(), ua:req.userAgent(), uip:req.headers["x-forwarded-for"]}).send()
        let limit = parseInt(req.query.limit, 10) || 20000;
        let	skip  = parseInt(req.query.skip, 10) || 0;
		let	beautify  = req.query.beautify || "human";
		var region = req.params.region.toString().toLowerCase()
		var current = custom.capitalize(req.params.current.toString().toLowerCase())
		
		db.collection(region + current).distinct( "id" )
			.then(result => res.sendRaw(200, custom.beautifyJSON(result,beautify),{'Content-Type': "application/json; charset=utf-8"}))
            .catch(err => res.send(500, err))

    })
	

}