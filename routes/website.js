const rp = require('request-promise-native')
const custom = require('silveress_custom')
const bcrypt = require('bcrypt')
const data = require('../data')
let saltRounds = data.hashing

module.exports = function (ctx) {
  const db = ctx.db
  const server = ctx.server

  server.get('/gw2/v1/website/login', async (req, res, next) => {
    let user = req.header('user')
    let password = req.header('password')

    let verification = await db.collection('accounts').find({ user: user }).project({ _id: 0, password: 1 }).toArray().catch(err => res.send(500, err))

    if (verification.length === 0) {
      if (typeof password === 'undefined') {
        res.sendRaw(401, custom.beautifyJSON({ result: 'error', error: 'Please set a password' }, 'human'), { 'Content-Type': 'application/json; charset=utf-8' })
        return
      }

      // this username does not exist
      let tmp = {}
      tmp.user = user
      tmp.password = await bcrypt.hash(password, saltRounds)
      tmp.accountLevel = 1
      tmp.firstAdded = new Date().toISOString()
      tmp.donation = { private: 0, patreon: 0, custom: 0 }
      tmp.gameAccounts = {}
      tmp.email = ''
      tmp.lists = {}

      let result = await db.collection('accounts')
        .updateOne(
          { user: user },
          { $set: tmp },
          { upsert: true }
        )
        .catch(async (err) => {
          await custom.logToDB(db, data.logDB, 'error', 'website/login/create account', err)
          res.send(500, 'Contact Silver')
          return 'err'
        })
      if (result === 'err') { return }
    }
    if (verification.length === 1) {
      const match = await bcrypt.compare(password, verification[0].password)
      if (!match) {
        res.sendRaw(401, custom.beautifyJSON({ result: 'error', error: 'Invalid credentials' }, 'human'), { 'Content-Type': 'application/json; charset=utf-8' })
        return
      }
    }

    let session = await custom.createUniqueSession(db, user, req)
    res.sendRaw(200, custom.beautifyJSON({ result: 'success', session: session }, 'min'), { 'Content-Type': 'application/json; charset=utf-8' })
    let group = '/gw2/v1/website/login'
    await custom.logToDB(db, 'monitoring', 'requestsIn', group, 'success', custom.bumpRequests(group, { requests: { count: 0, times: {} } }), false, 100)
    next()
  })

  server.get('/gw2/v1/website/account', async (req, res, next) => {
    let session = await custom.verifySession(db, req.header('session'), req)
    if (session.result === 'error') {
      // session does not exist
      res.sendRaw(401, custom.beautifyJSON({ result: 'error', error: 'Invalid session' }, 'human'), { 'Content-Type': 'application/json; charset=utf-8' })
      return
    }
    let user = session.success

    let verification = await db.collection('accounts').find({ user: user }).project({ _id: 0, password: 0, firstAdded: 0 }).toArray().catch(err => res.send(500, err))
    if (verification.length === 0 || verification.length > 1) {
      // user does not exist, or somehow multiple users
      res.sendRaw(401, custom.beautifyJSON({ result: 'error', error: 'Invalid user' }, 'human'), { 'Content-Type': 'application/json; charset=utf-8' })
      return
    }
    let account = verification[0]
    res.sendRaw(200, custom.beautifyJSON({ result: 'success', account: account }, 'human'), { 'Content-Type': 'application/json; charset=utf-8' })
    let group = '/gw2/v1/website/account'
    await custom.logToDB(db, 'monitoring', 'requestsIn', group, 'success', custom.bumpRequests(group, { requests: { count: 0, times: {} } }), false, 100)
    next()
  })

  server.post('/gw2/v1/website/account/:sorting', async (req, res, next) => {
    let sorting = req.params.sorting.toString()
    let startTimer = Date.now()
    let requests = { requests: { count: 0, times: {} } }
    function bumpRequests (type) {
      requests.requests.count += 1

      let time0 = new Date().toISOString()
      time0 = time0.slice(0, 16) + ':00Z'
      if (typeof requests.requests.times[time0] === 'undefined') {
        requests.requests.times[time0] = { total: 0 }
      }
      if (typeof requests.requests.times[time0][type] === 'undefined') {
        requests.requests.times[time0][type] = 0
      }
      requests.requests.times[time0].total += 1
      requests.requests.times[time0][type] += 1
    }

    let session = await custom.verifySession(db, req.header('session'), req)
    if (session.result === 'error') {
      // session does not exist
      res.sendRaw(401, custom.beautifyJSON({ result: 'error', error: 'Invalid session' }, 'human'), { 'Content-Type': 'application/json; charset=utf-8' })
      return
    }
    let user = session.success

    let verification = await db.collection('accounts').find({ user: user }).project({ _id: 0, password: 0, firstAdded: 0 }).toArray().catch(err => res.send(500, err))
    if (verification.length === 0 || verification.length > 1) {
      // user does not exist, or somehow multiple users
      res.sendRaw(401, custom.beautifyJSON({ result: 'error', error: 'Invalid user' }, 'human'), { 'Content-Type': 'application/json; charset=utf-8' })
      return
    }
    requests.timeStamp = new Date().toISOString()
    requests.startTime = (Date.now() - startTimer) / 1000
    let account = verification[0]
    let tmp = {}
    if (sorting === 'email') {
      tmp.email = req.header('email')
    }
    if (sorting === 'password') {
      tmp.password = await bcrypt.hash(req.header('password'), saltRounds)
    }
    if (sorting === 'apiKey') {
      tmp.gameAccounts = account.gameAccounts
      let temp = {}
      let key = req.header('apiKey')
      let permissions = await rp('https://api.guildwars2.com/v2/tokeninfo?access_token=' + key).then((result) => { return JSON.parse(result) }).catch(() => { console.log('err'); return { error: 'Invalid Key', permissions: [] } })
      bumpRequests('POST /gw2/v1/website/account')
      if (typeof permissions.error !== 'undefined') {
        res.sendRaw(400, custom.beautifyJSON({ result: 'error', error: permissions.error }, 'human'), { 'Content-Type': 'application/json; charset=utf-8' })
        return
      }

      if (permissions.permissions.length < 10) {
        res.sendRaw(400, custom.beautifyJSON({ result: 'error', error: 'Missing ' + (10 - permissions.permissions.length) + ' permission' }, 'human'), { 'Content-Type': 'application/json; charset=utf-8' })
        return
      }

      let gw2Account = await rp('https://api.guildwars2.com/v2/account?access_token=' + key).then((result) => { return JSON.parse(result) }).catch((err) => { console.log('err'); return { error: err } })
      bumpRequests('POST /gw2/v1/website/account')
      if (typeof gw2Account.error !== 'undefined') {
        res.sendRaw(400, custom.beautifyJSON({ error: gw2Account.error }, 'human'), { 'Content-Type': 'application/json; charset=utf-8' })
        return
      }
      temp.key = key
      temp.permissions = permissions.permissions

      let transactionResult = await addToTransactionManager(db, gw2Account, account, key)
      let wvwResult = await addToWvWnManager(db, gw2Account, account, key)
      if (transactionResult === 'err' || wvwResult === 'err') { res.send(500, 'Contact Silver'); return }

      tmp.gameAccounts[gw2Account.name] = temp
    }

    if (sorting === 'deleteKey') {
      let deletingKey = req.header('apiKey')

      let gw2Account = await rp('https://api.guildwars2.com/v2/account?access_token=' + deletingKey).then((result) => { return JSON.parse(result) }).catch((err) => { console.log('err'); return { error: err } })
      bumpRequests('POST /gw2/v1/website/account')
      if (typeof gw2Account.error !== 'undefined') {
        res.sendRaw(400, custom.beautifyJSON({ error: gw2Account.error }, 'human'), { 'Content-Type': 'application/json; charset=utf-8' })
        return
      }
      tmp.gameAccounts = account.gameAccounts
      delete tmp.gameAccounts[gw2Account.name]

      let transactionResult = await deleteFromTransactionManager(db, gw2Account)
      let wvwResult = await deleteFromWvWnManager(db, gw2Account)
      if (transactionResult === 'err' || wvwResult === 'err') { res.send(500, 'Contact Silver'); return }
    }

    if (sorting === 'deleteSessions') {} else {}

    if (Object.keys(tmp).length > 0) {
      let result = await db.collection('accounts').updateOne({ user: user }, { $set: tmp }, { upsert: true })
        .catch(async (err) => {
          await custom.logToDB(db, data.logDB, 'error', '/gw2/v1/website/account/', err)
          res.send(500, 'Contact Silver')
          return 'err'
        })
      if (result === 'err') { return }
    }
    res.sendRaw(200, custom.beautifyJSON({ result: 'success' }, 'human'), { 'Content-Type': 'application/json; charset=utf-8' })

    if (requests.requests.count > 0) {
      await custom.logToDB(db, 'monitoring', 'requests', 'POST /gw2/v1/website/account', 'success', requests, true, 100)
    }

    let group = '/gw2/v1/website/account/' + sorting
    await custom.logToDB(db, 'monitoring', 'requestsIn', group, 'success', custom.bumpRequests(group, { requests: { count: 0, times: {} } }), false, 100)
    next()
  })

  server.post('/gw2/v1/website/lists/:sorting', async (req, res, next) => {
    let sorting = req.params.sorting.toString() || ''
    let session = await custom.verifySession(db, req.header('session'), req)
    if (session.result === 'error') {
      // session does not exist
      res.sendRaw(401, custom.beautifyJSON({ result: 'error', error: 'Invalid session' }, 'human'), { 'Content-Type': 'application/json; charset=utf-8' })
      return
    }
    let user = session.success
    let listData = req.body

    let userData = []
    let listsData = []
    let result = { result: 'success' }
    if (sorting === 'new') {
      let randoString = [...Array(145)].map(() => (~~(Math.random() * 36)).toString(36)).join('')
      // adds to teh account
      let settingData = {}
      settingData['lists.' + randoString] = listData.name
      userData.push({
        updateOne: {
          'filter': { user: user },
          'update': { $set: settingData },
          'upsert': true
        }
      })

      // adds to the lists collection
      listsData.push({
        updateOne: {
          'filter': { id: randoString },
          'update': { $set: { id: randoString, items: listData.items } },
          'upsert': true
        }
      })

      result.success = randoString
    }
    if (sorting === 'update') {
      // updating only the lists collection
      let settingData = {}
      settingData['lists.' + listData.id] = listData.name
      userData.push({
        updateOne: {
          'filter': { user: user },
          'update': { $set: settingData },
          'upsert': true
        }
      })

      // adds to the lists collection
      listsData.push({
        updateOne: {
          'filter': { id: listData.id },
          'update': { $set: { id: listData.id, items: listData.items } },
          'upsert': true
        }
      })
      result.success = listData.id
    }

    if (sorting === 'delete') {
      // updating only the lists collection
      let settingData = {}
      settingData['lists.' + listData.id] = ''
      userData.push({
        updateOne: {
          'filter': { user: user },
          'update': { $unset: settingData },
          'upsert': true
        }
      })

      // adds to the lists collection
      listsData.push({
        deleteOne: {
          'filter': { id: listData.id }
        }
      })
      result.success = listData.id
    }

    if (userData.length > 0) {
      await db.collection('accounts').bulkWrite(userData, { ordered: false }).catch((err) => { console.log('error', 'settingdeletedArray: ' + err) })
    }
    if (listsData.length > 0) {
      await db.collection('lists').bulkWrite(listsData, { ordered: false }).catch((err) => { console.log('error', 'settingdeletedArray: ' + err) })
    }
    res.sendRaw(200, custom.beautifyJSON(result, 'human'), { 'Content-Type': 'application/json; charset=utf-8' })
    let group = '/gw2/v1/website/lists/' + sorting
    await custom.logToDB(db, 'monitoring', 'requestsIn', group, 'success', custom.bumpRequests(group, { requests: { count: 0, times: {} } }), false, 100)
    next()
  })

  server.get('/gw2/v1/website/lists', async (req, res, next) => {
    let session = await custom.verifySession(db, req.header('session'), req)
    if (session.result === 'error') {
      // session does not exist
      res.sendRaw(401, custom.beautifyJSON({ result: 'error', error: 'Invalid session' }, 'human'), { 'Content-Type': 'application/json; charset=utf-8' })
      return
    }

    let list = await db.collection('lists').find({ id: req.header('listID') }).project({ _id: 0 }).toArray().catch(err => res.send(500, err))

    if (list.length === 0) {
      // session does not exist
      res.sendRaw(401, custom.beautifyJSON({ result: 'error', error: 'Invalid list' }, 'human'), { 'Content-Type': 'application/json; charset=utf-8' })
      return
    }

    res.sendRaw(200, custom.beautifyJSON({ result: 'success', success: list[0] }, 'human'), { 'Content-Type': 'application/json; charset=utf-8' })
    let group = '/gw2/v1/website/lists'
    await custom.logToDB(db, 'monitoring', 'requestsIn', group, 'success', custom.bumpRequests(group, { requests: { count: 0, times: {} } }), false, 100)
    next()
  })
}

async function addToTransactionManager (db, gw2Account, account, key) {
  let transactionsExist = await db.collection('transactionManager')
    .find({ id: gw2Account.name })
    .project({ _id: 0, accountLevel: 1, firstRun: 1 })
    .toArray()
    .catch(async (err) => {
      await custom.logToDB(db, data.logDB, 'error', '/gw2/v1/website/account/apiKey', err)
      return 'err'
    })

  if (transactionsExist === 'err') {
    return 'err'
  }

  let accountLevelTmp = 1
  if (account.accountLevel > accountLevelTmp) {
    accountLevelTmp = account.accountLevel
  }
  // active: 0=active, 1=deleted, 2=invalid
  let set = {
    apiKey: key,
    active: 0
  }
  let setOnInsert = {
    id: gw2Account.name,
    firstAdded: new Date().toISOString(),
    nextUpdate: new Date(1).toISOString(),
    lastUpdate: '',
    lastScrape: ''
  }

  if (transactionsExist.length !== 0) {
    if (transactionsExist[0].accountLevel > accountLevelTmp) {
      set.accountLevel = transactionsExist[0].accountLevel
    }
    if (transactionsExist[0].firstRun > 2) {
      set.firstRun = 2
    }
  } else {
    setOnInsert.firstRun = 0
    setOnInsert.accountLevel = accountLevelTmp
  }

  return db.collection('transactionManager')
    .updateOne(
      { id: gw2Account.name },
      { $set: set, $setOnInsert: setOnInsert },
      { upsert: true }
    )
    .catch(async (err) => {
      await custom.logToDB(db, data.logDB, 'error', '/gw2/v1/website/account/apiKey', err)
      return 'err'
    })
}

async function deleteFromTransactionManager (db, gw2Account) {
  return db.collection('transactionManager')
    .updateOne(
      { id: gw2Account.name },
      { $set: { active: 1 } },
      { upsert: true }
    )
    .catch(async (err) => {
      await custom.logToDB(db, data.logDB, 'error', '/gw2/v1/website/account/deleteKey', err)
      return 'err'
    })
}

async function addToWvWnManager (db, gw2Account, account, key) {
  let transactionsExist = await db.collection('wvwStatsManager')
    .find({ id: gw2Account.name })
    .project({ _id: 0, accountLevel: 1 })
    .toArray()
    .catch(async (err) => {
      await custom.logToDB(db, data.logDB, 'error', '/gw2/v1/website/account/apiKey', err)
      return 'err'
    })

  if (transactionsExist === 'err') {
    return 'err'
  }

  let accountLevelTmp = 1
  if (account.accountLevel > accountLevelTmp) {
    accountLevelTmp = account.accountLevel
  }

  let set = {
    apiKey: key,
    active: 0
  }
  let setOnInsert = {
    id: gw2Account.name,
    firstAdded: new Date().toISOString(),
    nextUpdate: new Date(1).toISOString(),
    lastUpdate: '',
    age: 0,
    characters: {}
  }

  if (transactionsExist.length !== 0) {
    if (transactionsExist[0].accountLevel > accountLevelTmp) {
      set.accountLevel = transactionsExist[0].accountLevel
    }
  } else {
    setOnInsert.accountLevel = accountLevelTmp
  }

  return db.collection('wvwStatsManager')
    .updateOne(
      { id: gw2Account.name },
      { $set: set, $setOnInsert: setOnInsert },
      { upsert: true }
    )
    .catch(async (err) => {
      await custom.logToDB(db, data.logDB, 'error', '/gw2/v1/website/account/apiKey', err)
      return 'err'
    })
}

async function deleteFromWvWnManager (db, gw2Account) {
  return db.collection('wvwStatsManager')
    .updateOne(
      { id: gw2Account.name },
      { $set: { active: 1 } },
      { upsert: true }
    )
    .catch(async (err) => {
      await custom.logToDB(db, data.logDB, 'error', '/gw2/v1/website/account/deleteKey', err)
      return 'err'
    })
}
