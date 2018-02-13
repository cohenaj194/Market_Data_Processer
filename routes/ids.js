const data 		= require("../data.json");
const custom 	= require("../JS/custom.js");
const key 		= data.key

module.exports = function(ctx) {
    const db     	= ctx.db
    const server 	= ctx.server
	const logger 	= ctx.logger
	
	server.post('/gw2/v1/ids', (req, res, next) => {
	//	if(req.header("auth") != key){res.send(500, "Access denied");return next()}
        const data = JSON.parse(req.body)	
		db.collection("ids").update({ "ids" : data.ids},data,{ upsert: true })
			.then(doc => res.send(200, doc.ops[0]))
			.catch(err => res.send(500, err))
				
		next()
    })
	

	// Returns list of ID's available for /:region/:current
	server.get('/gw2/v1/ids', (req, res, next) => {
		custom.sendPageview(req)
        let limit = parseInt(req.query.limit, 10) || 20000;
        let	skip  = parseInt(req.query.skip, 10) || 0;
		let	beautify  = req.query.beautify || "human";
		var region = req.params.region.toString().toLowerCase()
		var current = custom.capitalize(req.params.current.toString().toLowerCase())
		
		db.collection("ids").find({})
			.then(result => res.sendRaw(200, custom.beautifyJSON(result,beautify),{'Content-Type': "application/json; charset=utf-8"}))
            .catch(err => res.send(500, err))

    })
}