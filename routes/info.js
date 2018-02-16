const data 		= require("../data.json");
const custom 	= require("../JS/custom.js");
const key 		= data.key

module.exports = function(ctx) {
    const db     	= ctx.db
    const server 	= ctx.server
	const logger 	= ctx.logger
	
	server.post('/gw2/v1/info', (req, res, next) => {
		if(req.header("auth") != key){res.send(500, "Access denied");return next()}
        const data = JSON.parse(req.body)	

		if(req.header("timer") == "hourly"){
			db.collection("baseInfo")
				.update({ISO: data.ISO},data,{ upsert: true })
				.then(doc => res.send(200, doc.ops[0]))
				.catch(err => res.send(500, err))
		}
		
		if(req.header("timer") == "five"){
			db.collection("allInfo")
			.find({})
			.toArray()
			.then(
				function (output){
					var currentTime = new Date().toISOString()
					var idList = []
					for(i=0;i<data.info.length;i++){
						data.info[i].lastUpdate = currentTime
						idList.push(data.info[i].id)
					}

					var result = ""
					result = data.info
					
					for(i=0;i<output.length;i++){
						if(idList.indexOf(output[i].id) == -1){
							result.push(output[i])
						}
					}
					return result
				}
			)
			.then(function(result){
				db.collection("allInfo").insert(result)
				res.send(200, doc.ops[0])
			})
			.catch(err => res.send(500, err))
		}
		next()
    })
	

	// Returns list of ID's recorded
	server.get('/gw2/v1/info/:sorting', (req, res, next) => {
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