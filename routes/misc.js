const custom = require('silveress_custom')
const customExtra = require('silveress_custom/silveress_custom_extra')
const data = require('../config/data.json')
const key = data.key

module.exports = function (ctx) {
  const db = ctx.db
  const server = ctx.server
  const ga = ctx.ga

  server.get('/gw2/v1/misc', async (req, res, next) => {
    if (req.header('auth') !== key) { customExtra.sendPageview(req, ga) }
    const beautify = req.query.beautify || 'human'

    let endpoints = ['raid']
    res.sendRaw(200, custom.beautifyJSON(endpoints, beautify), { 'Content-Type': 'application/json; charset=utf-8' })

    let group = '/gw2/v1/misc'
    await custom.logToDB(db, 'monitoring', 'requestsIn', group, 'success', custom.bumpRequests(group, { requests: { count: 0, times: {} } }), false, 100)
    next()
  })

  server.get('/gw2/v1/misc/raid', async (req, res, next) => {
    if (req.header('auth') !== key) { customExtra.sendPageview(req, ga) }
    const beautify = req.query.beautify || 'human'

    let endpoints = ['rewards']
    res.sendRaw(200, custom.beautifyJSON(endpoints, beautify), { 'Content-Type': 'application/json; charset=utf-8' })

    let group = '/gw2/v1/misc/raid'
    await custom.logToDB(db, 'monitoring', 'requestsIn', group, 'success', custom.bumpRequests(group, { requests: { count: 0, times: {} } }), false, 100)
    next()
  })

  server.get('/gw2/v1/misc/raid/rewards', async (req, res, next) => {
    if (req.header('auth') !== key) { customExtra.sendPageview(req, ga) }
    const beautify = req.query.beautify || 'human'

    db.collection('misc_raidMarketable')
      .find({})
      .sort({ id: 1 })
      .project({ _id: 0 })
      .toArray()
      .then(result => res.sendRaw(200, custom.beautifyJSON(result, beautify), { 'Content-Type': 'application/json; charset=utf-8' }))
      .catch(err => res.send(500, err))

    let group = '/gw2/v1/misc/raid/rewards'
    await custom.logToDB(db, 'monitoring', 'requestsIn', group, 'success', custom.bumpRequests(group, { requests: { count: 0, times: {} } }), false, 100)
    next()
  })
}
