const custom 	= require("silveress_custom");
const customExtra = require("silveress_custom/silveress_custom_extra");
const data 		= require("../data.json");
const key 		= data.key;

module.exports = function(ctx) {
	const db     	= ctx.db;
    const server 	= ctx.server;
	const logger 	= ctx.logger;
    const ga		= ctx.ga;
	
	server.get('/gw2/v1/history', (req, res, next) => {
		if(req.header("auth") !== key){customExtra.sendPageview(req, ga)}
		let ids0        = req.query.ids         || "";
        let start        = req.query.start         || "";
        let end        = req.query.end         || "";
        let	beautify    = req.query.beautify    || "human";

        let ids = [];
        if(ids0 !== ""){
            ids = ids0.split(",");
        }else{
            res.sendRaw(200, custom.beautifyJSON([],beautify),{'Content-Type': "application/json; charset=utf-8"});
            return next();
        }

        let idQuery = {$or:[]};
        for(let i=0;i<ids.length;i++){
            idQuery.$or.push({ "id": ids[i] -0})
        }

        let dateQuery = {$or:[]};
        if(start !== ""){
            dateQuery.$or.push({date: {$gte:new Date(start).toISOString()} })
        }
        if(end !== ""){
            dateQuery.$or.push({date: {$lte:new Date(end).toISOString()} })
        }
        let query = {$and: [idQuery]};
        if(dateQuery.$or.length !== 0){
            query.$and.push(dateQuery)
        }

        db.collection('marketDataArchiveNew')
            .find(query)
            .project({
                _id:0})
            .toArray()
            .then((result)=>{
                res.sendRaw(200, custom.beautifyJSON(result,beautify),{'Content-Type': "application/json; charset=utf-8"})
            })
            .catch((err)=> {logger.log(err);res.send(500,"Error" )});
        next()
    });
};