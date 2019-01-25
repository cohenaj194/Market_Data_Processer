const custom = require('silveress_custom')
const customExtra = require('silveress_custom/silveress_custom_extra')
const data = require('../data.json')
const key = data.key

module.exports = function (ctx) {
  const db = ctx.db
  const server = ctx.server
  const logger = ctx.logger
  const ga = ctx.ga

  server.get('/gw2/v1/marketTotals', async (req, res, next) => {
    if (req.header('auth') !== key) { customExtra.sendPageview(req, ga) }
    let beautify = req.query.beautify || 'human'
    let startEnd = req.query.startEnd || ''
    let query = {}

    if (startEnd !== '') {
      let tmp = {}
      let split = startEnd.split(',')

      tmp.start = new Date(split[0]).setUTCHours(0, 0, 0, 0)
      tmp.end = new Date(split[1]).setUTCHours(0, 0, 0, 0)

      query.$and = []
      if (!isNaN(tmp.start)) {
        query.$and.push({ dateSort: { $gte: tmp.start } })
      }
      if (!isNaN(tmp.end)) {
        query.$and.push({ dateSort: { $lte: tmp.end } })
      }
    }
    db.collection('marketTotals')
      .find(query)
      .sort({ dateSort: 1 })
      .project({ _id: 0, dateSort: 0, counter: 0 })
      .toArray()
      .then((result) => {
        res.sendRaw(200, custom.beautifyJSON(result, beautify), { 'Content-Type': 'application/json; charset=utf-8' })
      })
      .catch((err) => { logger.log(err); res.send(500, 'Error') })
    let group = '/gw2/v1/marketTotals'
    await custom.logToDB(db, 'monitoring', 'requestsIn', group, 'success', custom.bumpRequests(group, { requests: { count: 0, times: {} } }), false, 100)
    next()
  })
}
