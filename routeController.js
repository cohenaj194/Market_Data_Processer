module.exports = function(ctx) {
	require('./routes/ids.js')(ctx);
	require('./routes/input.js')(ctx);
	require('./routes/items.js')(ctx);
    require('./routes/recipes.js')(ctx);
    require('./routes/inflation.js')(ctx);
    require('./routes/status.js')(ctx);
};