const data 		= require("../data.json");
const custom 	= require("../JS/custom.js");
const key 		= data.key

module.exports = function(ctx) {
    const db     	= ctx.db
    const server 	= ctx.server
	const logger 	= ctx.logger
	
	server.post('/gw2/v1/input', (req, res, next) => {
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
					
					console.log(result.length)
					return result
				}
			)
			.then(function(result){

				db.collection("allInfo").drop()
					.then(function(dropped){
						db.collection("allInfo").insert(result)
					})
					.catch(function(dropped){
						db.collection("allInfo").insert(result)
					})

				res.send(200, doc.ops[0])
			})
			.catch(err => res.send(500, err))
		}
		next()
    })
}