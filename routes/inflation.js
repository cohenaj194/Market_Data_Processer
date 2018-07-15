const custom 	= require("silveress_custom");
const customExtra = require("silveress_custom/silveress_custom_extra");
const data 		= require("../data.json");
const key 		= data.key;

module.exports = function(ctx) {
	const db     	= ctx.db;
    const server 	= ctx.server;
	const logger 	= ctx.logger;
    const ga		= ctx.ga;
	
	server.get('/gw2/v1/inflation', (req, res, next) => {
		if(req.header("auth") !== key){customExtra.sendPageview(req, ga)}
		let ids0        = req.query.ids         || "";
        let	beautify    = req.query.beautify    || "human";
        let ids = [];

        if(ids0 !== ""){
            ids = ids0.split(",");
        }else{
            res.sendRaw(200, custom.beautifyJSON([],beautify),{'Content-Type': "application/json; charset=utf-8"});
            return next();
        }

        let query = {$or:[]};
        for(let i=0;i<ids.length;i++){
            query.$or.push({ "id": ids[i] -0})
        }

        db.collection('marketDataArchive')
            .find(query)
            .project({
                _id:0,
                id:1,
                "days.date":1,
                "days.buy_quantity_max":1,
                "days.buy_price_max":1,
                "days.sell_quantity_max":1,
                "days.sell_price_max":1,
                "days.buy_quantity_min":1,
                "days.buy_price_min":1,
                "days.sell_quantity_min":1,
                "days.sell_price_min":1})
            .toArray()
            .then((result)=>{
                res.sendRaw(200, custom.beautifyJSON(result,beautify),{'Content-Type': "application/json; charset=utf-8"})
            })
            .catch((err)=> {logger.log(err);res.send(500,"Error" )});
        next()
    });
};