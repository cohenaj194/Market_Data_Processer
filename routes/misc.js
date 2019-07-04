let functions = require('../JS/functions')

module.exports = function (ctx) {
  const db = ctx.db
  const server = ctx.server

  let active = { beautify: true, fields: true, project: true, filter: true, ids: false, start: false, end: false }
  let collection = 'misc_raidMarketable'
  let defaultFields = 'row,cost,currency,gold,id'

  server.get('/gw2/v1/misc/raid/rewards', async (req, res, next) => {
    await functions.defaultPath(db, req, res, collection, req.url, active, defaultFields, undefined, undefined, { row: 1 })
    next()
  })

  server.get('/gw2/v1/misc/raid/rewards/keys', async (req, res, next) => {
    await functions.defaultPath(db, req, res, collection, req.url, active, defaultFields, 'key')
    next()
  })
}
