const custom = require('silveress_custom')
const dataJson = require('../data')

module.exports = function (ctx) {
  const db = ctx.db
  const server = ctx.server

  server.get('/gw2/v1/wvwStats', async (req, res, next) => {
    let beautify = req.query.beautify || 'human'

    let session = await custom.verifySession(db, req.header('session'), req)
    if (session.result === 'error') {
      // session does not exist
      res.sendRaw(401, custom.beautifyJSON({ result: 'error', error: 'Invalid session' }, 'human'), { 'Content-Type': 'application/json; charset=utf-8' })
      return
    }
    let user = session.success
    let accountID = req.header('accountID')

    let verification = await db.collection('accounts').find({ user: user }).toArray().catch(err => res.send(500, err))
    // Checks if user exists
    if (verification.length === 0 || verification.length > 1) {
      // user does not exist, or somehow multiple users
      res.sendRaw(401, custom.beautifyJSON({ result: 'error', error: 'Invalid user' }, 'human'), { 'Content-Type': 'application/json; charset=utf-8' })
      return
    }
    let account = verification[0]

    // checks if they have access to the game account
    if (typeof account.gameAccounts[accountID] === 'undefined') {
      res.sendRaw(401, custom.beautifyJSON({ result: 'error', error: 'No access to this account' }, 'human'), { 'Content-Type': 'application/json; charset=utf-8' })
      return
    }

    let zeroed = new Date(new Date().setUTCHours(0, 0, 0, 0))
    let sixMonths = new Date().setDate(zeroed.getDate() - 183)
    sixMonths = new Date(sixMonths).toISOString()
    let twelveMonths = new Date().setDate(zeroed.getDate() - 365)
    twelveMonths = new Date(twelveMonths).toISOString()

    let find
    if (account.accountLevel === 3) {
      find = { character: accountID }
    }
    if (account.accountLevel === 2) {
      find = { character: accountID, date: { $gte: twelveMonths } }
    }
    if (account.accountLevel === 1) {
      find = { character: accountID, date: { $gte: sixMonths } }
    }

    let accountManager = await db.collection('wvwStatsManager').find({ id: accountID }).project({ _id: 0, characters: 0, apiKey: 0, active: 0, age: 0 }).toArray().catch(err => res.send(500, err))
    if (accountManager.length !== 1) {
      // user does not exist, or somehow multiple users
      res.sendRaw(401, custom.beautifyJSON({ result: 'error', error: 'Invalid user' }, 'human'), { 'Content-Type': 'application/json; charset=utf-8' })
      return
    }

    db.collection('wvwStats').find(find).project({ _id: 0, id: 0 }).toArray()
      .then((result) => {
        res.sendRaw(200, custom.beautifyJSON({ account: accountManager[0], result: result }, beautify), { 'Content-Type': 'application/json; charset=utf-8' })
      })
      .catch(async (err) => {
        await custom.logToDB(db, dataJson.logDB, 'error', '/gw2/v1/wvwStats/', err)
        res.send(500, 'Contact Silver')
      })

    let group = '/gw2/v1/wvwStats'
    await custom.logToDB(db, 'monitoring', 'requestsIn', group, 'success', custom.bumpRequests(group, { requests: { count: 0, times: {} } }), false, 100)
    next()
  })
}
