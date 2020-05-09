let functions = require('../JS/functions')

module.exports = function (ctx) {
  const db = ctx.db
  const server = ctx.server

  let active = { beautify: true, fields: true, project: true, filter: true, ids: false, start: false, end: false }
  let collection = 'skins'
  let defaultFields = 'id,details,flags,icon,name,rarity,restrictions,type'

  server.get('/gw2/v1/skins/json', async (req, res, next) => {
    await functions.defaultPath(db, req, res, collection, req.url, active, defaultFields)
    next()
  })

  server.get('/gw2/v1/skins/keys', async (req, res, next) => {
    await functions.defaultPath(db, req, res, collection, req.url, active, defaultFields, 'key')
    next()
  })
}
