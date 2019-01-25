const custom = require('silveress_custom')
const customExtra = require('silveress_custom/silveress_custom_extra')
const data = require('../data.json')
const key = data.key

module.exports = function (ctx) {
  const db = ctx.db
  const server = ctx.server
  const logger = ctx.logger
  const ga = ctx.ga

  server.get('/gw2/v1/history', async (req, res, next) => {
    if (req.header('auth') !== key) { customExtra.sendPageview(req, ga) }
    let sortedQuery = custom.querySorter(req.query, { beautify: true, fields: false, project: false, filter: false, ids: true, start: true, end: true }, 'history')

    db.collection('marketDataArchiveNew')
      .find(sortedQuery.find)
      .project(sortedQuery.project)
      .toArray()
      .then((result) => {
        res.sendRaw(200, custom.beautifyJSON(result, sortedQuery.beautify), { 'Content-Type': 'application/json; charset=utf-8' })
      })
      .catch((err) => { logger.log('error', err); res.send(500, 'Error') })
    let group = '/gw2/v1/history'
    await custom.logToDB(db, 'monitoring', 'requestsIn', group, 'success', custom.bumpRequests(group, { requests: { count: 0, times: {} } }), false, 100)
    next()
  })
}
