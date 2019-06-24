const data = require('../config/data.json')
const custom = require('silveress_custom')
const customExtra = require('silveress_custom/silveress_custom_extra')
const key = data.key

module.exports = function (ctx) {
  const db = ctx.db
  const server = ctx.server
  const ga = ctx.ga

  server.get('/gw2/v1/currencies', async (req, res, next) => {
    if (req.header('auth') !== key) { customExtra.sendPageview(req, ga) }
    let sortedQuery = custom.querySorter(req.query, { beautify: true, fields: true, project: true, filter: true, ids: false, start: false, end: false }, 'currencies', 'id,description,firstAdded,icon,name,order')

    db.collection('currencies')
      .find(sortedQuery.find)
      .project(sortedQuery.project)
      .sort({ id: 1 })
      .toArray()
      .then(result => res.sendRaw(200, custom.beautifyJSON(result, sortedQuery.beautify), { 'Content-Type': 'application/json; charset=utf-8' }))
      .catch(err => res.send(500, err))

    let group = '/gw2/v2/currencies'
    await custom.logToDB(db, 'monitoring', 'requestsIn', group, 'success', custom.bumpRequests(group, { requests: { count: 0, times: {} } }), false, 100)
    next()
  })

  server.get('/gw2/v1/currencies/new', async (req, res, next) => {
    if (req.header('auth') !== key) { customExtra.sendPageview(req, ga) }
    let limit = req.query.limit - 0 || 1000
    let sortedQuery = custom.querySorter(req.query, { beautify: true, fields: true, project: true, filter: true, ids: false, start: false, end: false }, 'currencies', 'id,description,firstAdded,icon,name,order')

    db.collection('currencies')
      .find(sortedQuery.find)
      .project(sortedQuery.project)
      .sort({ firstAdded: -1 })
      .limit(limit)
      .toArray()
      .then(result => res.sendRaw(200, custom.beautifyJSON(result, sortedQuery.beautify), { 'Content-Type': 'application/json; charset=utf-8' }))
      .catch(err => res.send(500, err))

    let group = '/gw2/v2/currencies/new'
    await custom.logToDB(db, 'monitoring', 'requestsIn', group, 'success', custom.bumpRequests(group, { requests: { count: 0, times: {} } }), false, 100)
    next()
  })
}
