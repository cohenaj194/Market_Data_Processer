let functions = require('../JS/functions')

module.exports = function (ctx) {
  const db = ctx.db
  const server = ctx.server

  let active = { beautify: true, fields: true, project: true, filter: true, ids: false, start: false, end: false }
  let collection = 'achievements'
  let defaultFields = 'id,icon,name,description,requirement,locked_text,type,flags,tiers,prerequisites,rewards,bits,point_cap,firstAdded'

  server.get('/gw2/v1/achievements/json', async (req, res, next) => {
    await functions.defaultPath(db, req, res, collection, req.url, active, defaultFields)
    next()
  })

  server.get('/gw2/v1/achievements/keys', async (req, res, next) => {
    await functions.defaultPath(db, req, res, collection, req.url, active, defaultFields, 'key')
    next()
  })
}
