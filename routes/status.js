const custom 	= require("silveress_custom");

module.exports = function(ctx) {
    const db     	= ctx.db;
    const server 	= ctx.server;
    const ga 		= ctx.ga;

    // Returns Name, ID and the img link
    server.get('/gw2/v1/status', (req, res, next) => {
        let	beautify  = req.query.beautify || "human";

        db.collection("allInfo").find( { id: { $eq: -1 } }).project({ _id: 0}).toArray()
            .then((result) => {
                res.sendRaw(200, custom.beautifyJSON(result,beautify),{'Content-Type': "application/json; charset=utf-8"})})
            .catch(err => res.send(500, err));

        next()
    });

};