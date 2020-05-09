let functions = require('../JS/functions')

module.exports = function (ctx) {
  const db = ctx.db
  const server = ctx.server

  let active = { beautify: true, fields: true, project: true, filter: true, ids: false, start: false, end: false }
  let collection = 'dateRanges'
  let defaultFields = 'id,category,colour,from,name,to,subcategory,glyphcollection,nodecollection,skincollection,chestrarity'

  server.get('/gw2/v1/events', async (req, res, next) => {
    await functions.defaultPath(db, req, res, collection, req.url, active, defaultFields)
    next()
  })

  server.get('/gw2/v1/events/keys', async (req, res, next) => {
    await functions.defaultPath(db, req, res, collection, req.url, active, defaultFields, 'key')
    next()
  })
}
