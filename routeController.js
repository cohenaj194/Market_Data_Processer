module.exports = function(ctx) {
	require('./routes/ids.js')(ctx);
	require('./routes/info.js')(ctx);
	require('./routes/output.js')(ctx);
}