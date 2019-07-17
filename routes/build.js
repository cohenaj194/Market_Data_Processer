let functions = require('../JS/functions')

module.exports = function (ctx) {
  const db = ctx.db
  const server = ctx.server

  let active = { beautify: true, fields: true, project: true, filter: true, ids: false, start: false, end: false }
  let collection = 'build'
  let defaultFields = 'id,iso'

  server.get('/gw2/v1/build/json', async (req, res, next) => {
    await functions.defaultPath(db, req, res, collection, req.url, active, defaultFields, undefined, undefined, { id: -1 })
    next()
  })
}
