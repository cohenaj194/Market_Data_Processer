let functions = require('../JS/functions')

module.exports = function (ctx) {
  const db = ctx.db
  const server = ctx.server

  let defaultFields = '' +
    'count,date,itemID,type,' +
    'buy_delisted,buy_listed,buy_sold,buy_value,' +
    'buy_price,buy_price_avg,buy_price_max,buy_price_min,buy_price_stdev,' +
    'buy_quantity,buy_quantity_avg,buy_quantity_max,buy_quantity_min,buy_quantity_stdev,' +
    'sell_delisted,sell_listed,sell_sold,sell_value,' +
    'sell_price,sell_price_avg,sell_price_max,sell_price_min,sell_price_stdev,' +
    'sell_quantity,sell_quantity_avg,sell_quantity_max,sell_quantity_min,sell_quantity_stdev,' +
    ''
  let collection = "marketDataArchive"
  let active = { beautify: true, fields: false, project: true, filter: true, itemID: true, start: true, end: true }

  server.get('/gw2/v1/history', async (req, res, next) => {
    await functions.defaultPath(db, req, res, collection, req.url, active, defaultFields, "history", {itemID:0}, { date: 1 })
    next()
  })

  server.get('/gw2/v2/history/json', async (req, res, next) => {
    await functions.defaultPath(db, req, res, collection, req.url, active, defaultFields, "history", {itemID:0}, { date: 1 })
    next()
  })

  server.get('/gw2/v2/history/csv', async (req, res, next) => {
    await functions.defaultPath(db, req, res, collection, req.url, active, defaultFields, 'csv', {itemID:0}, { date: 1 })
    next()
  })

  let totalFields = "date,count," +
    "buy_delisted,buy_listed,buy_sold,buy_value," +
    "sell_delisted,sell_delisted_value,sell_listed,sell_sold,sell_value"

  let totalActive = { beautify: true, fields: true, project: true, filter: true, itemID: false, start: true, end: true }

  server.get('/gw2/v2/history/total/json', async (req, res, next) => {
    await functions.defaultPath(db, req, res, "marketTotals", req.url, totalActive, totalFields , 'json', {}, { date: 1 })
    next()
  })

  server.get('/gw2/v2/history/total/csv', async (req, res, next) => {
    await functions.defaultPath(db, req, res, "marketTotals", req.url, totalActive, totalFields , 'csv', {}, { date: 1 })
    next()
  })
}
