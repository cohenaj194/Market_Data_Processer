const custom = require('silveress_custom')

module.exports = function (ctx) {
  const db = ctx.db
  const server = ctx.server

  server.get('/gw2/v1/status', async (req, res, next) => {
    let beautify = req.query.beautify || 'human'
    res.sendRaw(200, custom.beautifyJSON({ success: true }, beautify), { 'Content-Type': 'application/json; charset=utf-8' })

    let group = '/gw2/v1/status'
    await custom.logToDB(db, 'monitoring', 'requestsIn', group, 'success', custom.bumpRequests(group, { requests: { count: 0, times: {} } }), false, 100)
    next()
  })
}
