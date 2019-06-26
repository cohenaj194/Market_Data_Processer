module.exports = function (ctx) {
  require('../routes/items.js')(ctx)
  require('../routes/recipes.js')(ctx)
  require('../routes/history.js')(ctx)
  require('../routes/status.js')(ctx)
  require('../routes/events')(ctx)
  require('../routes/marketTotals')(ctx)
  require('../routes/skins')(ctx)
  require('../routes/achievements')(ctx)
  require('../routes/siteStats')(ctx)
  require('../routes/currencies')(ctx)
  require('../routes/misc')(ctx)
}
