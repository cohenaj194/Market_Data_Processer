module.exports = function (ctx) {
  require('./routes/items.js')(ctx)
  require('./routes/recipes.js')(ctx)
  require('./routes/history.js')(ctx)
  require('./routes/status.js')(ctx)
  require('./routes/events')(ctx)
  require('./routes/marketTotals')(ctx)
  require('./routes/skins')(ctx)
  require('./routes/transactions')(ctx)
  require('./routes/website')(ctx)
  require('./routes/achievements')(ctx)
  require('./routes/wvwStats')(ctx)
  require('./routes/siteStats')(ctx)
}
