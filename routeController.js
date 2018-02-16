module.exports = function(ctx) {
	require('./routes/ids.js')(ctx);
	require('./routes/input.js')(ctx);
	require('./routes/output.js')(ctx);
}