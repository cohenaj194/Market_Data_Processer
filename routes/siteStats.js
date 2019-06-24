const custom = require('silveress_custom')
const customExtra = require('silveress_custom/silveress_custom_extra')
const data = require('../config/data.json')
const key = data.key

module.exports = function (ctx) {
  const db = ctx.db
  const server = ctx.server
  const ga = ctx.ga

  server.get('/gw2/v1/siteStats', async (req, res, next) => {
    if (req.header('auth') !== key) { customExtra.sendPageview(req, ga) }
    let sortedQuery = custom.querySorter(req.query, { beautify: true, fields: true, project: true, filter: true, ids: false, start: false, end: false }, 'skins', 'id,details,flags,icon,name,rarity,restrictions,type')

    let requestsOut = await db.collection('requestsToOfficialAPI')
      .find({ active: true })
      .project({ _id: 0, active: 0, id: 0, type: 0 })
      .sort({ date: 1 })
      .toArray()
      .catch(err => res.send(500, err))

    let requestsIn = await db.collection('requestsIn')
      .find({ active: true })
      .project({ _id: 0, active: 0, id: 0, type: 0 })
      .sort({ date: 1 })
      .toArray()
      .catch(err => res.send(500, err))

    res.sendRaw(200, custom.beautifyJSON({ in: requestsIn, out: requestsOut }, sortedQuery.beautify), { 'Content-Type': 'application/json; charset=utf-8' })

    let group = '/gw2/v1/siteStats'
    await custom.logToDB(db, 'monitoring', 'requestsIn', group, 'success', custom.bumpRequests(group, { requests: { count: 0, times: {} } }), false, 100)
    next()
  })
}
