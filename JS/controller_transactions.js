let startTimer = Date.now()

const rp = require('request-promise-native')
const mongodb = require('mongodb').MongoClient
const config = require('../config')
const custom = require('silveress_custom')
const dataJson = require('../data')

async function getURL (url) { return rp(url).then((result) => { return JSON.parse(result) }).catch((err) => { console.log(err); return [] }) }

let zeroed = new Date(new Date().setUTCHours(0, 0, 0, 0))
let oneWeekAgo = new Date().setDate(zeroed.getDate() - 7)
oneWeekAgo = new Date(oneWeekAgo).toISOString()
let oneMonthAgo = new Date().setDate(zeroed.getDate() - 9)
oneMonthAgo = new Date(oneMonthAgo).toISOString()

let timer = { accounts: [] }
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

controller()
async function controller () {
  const client = await mongodb.connect(config.db.uri, { useNewUrlParser: true }).catch((err) => { console.log('error', err); process.exit(1) })
  const db = client.db(config.db.database)
  timer.connection = (Date.now() - startTimer) / 1000

  // get all accounts with a next update older than now, excludes new accounts
  let accounts = await db.collection('transactionManager').find({ nextUpdate: { $lte: new Date().toISOString() }, firstRun: { $eq: 2 }, active: { $eq: 0 } }).toArray().catch((err) => { console.log('error', err) })
  await getTransacations(accounts, db, false)
  timer.getTransacationsOld = (Date.now() - startTimer) / 1000

  // This picks up all teh new accounts
  let newAccounts = await db.collection('transactionManager').find({ nextUpdate: { $lte: new Date().toISOString() }, firstRun: { $eq: 0 }, active: { $eq: 0 } }).toArray().catch((err) => { console.log('error', err) })
  await getTransacations(newAccounts, db, true)
  timer.getTransacationsNew = (Date.now() - startTimer) / 1000

  timer.finish = (Date.now() - startTimer) / 1000
  await custom.logToDB(db, dataJson.logDB, 'info', 'controller_transactions', 'success', timer, true)

  if (requests.requests.count > 0) {
    await custom.logToDB(db, 'monitoring', 'requests', 'controller_transactions', 'success', requests, true, 100)
  }

  client.close()
}

async function getTransacations (accounts, db, newAccount) {
  for (let i = 0; i < accounts.length; i++) {
    timer.accounts.push(accounts[i].id)
    if (newAccount) {
      // 1 means it is being processed and it wont be caught up in teh next db sweep
      await db.collection('transactionManager').updateOne({ id: accounts[i].id }, { $set: { firstRun: 1 } }, { upsert: true }).catch((err) => { console.log('error', 'settingItems: ' + err) })
    }

    let buyData = await processTransactions(accounts[i], 'buys')
    let sellData = await processTransactions(accounts[i], 'sells')

    if (buyData.error || sellData.error) {
      if (buyData.errorMsg === 'invalid key' || sellData.errorMsg === 'invalid key') {
        await db.collection('transactionManager')
          .updateOne(
            { id: accounts[i].id },
            { $set: { active: 2 } },
            { upsert: true }
          )
          .catch(async (err) => {
            console.log(err)
          })
        return
      }
    }
    let firstDate = ''
    if (sellData.latestDate < buyData.latestDate) {
      firstDate = sellData.latestDate
    } else {
      firstDate = buyData.latestDate
    }
    firstDate = new Date(firstDate).toISOString()
    let updateArrayItemDataBuy = dataToDbArray(buyData.data, accounts[i], 25000, true)
    let updateArrayItemDataSell = dataToDbArray(sellData.data, accounts[i], 25000, true)

    for (let i = 0; i < updateArrayItemDataBuy.arrays + 1; i++) {
      if (updateArrayItemDataBuy[i].length > 0) {
        await db.collection('transactionBuy').bulkWrite(updateArrayItemDataBuy[i], { ordered: false }).catch((err) => { console.log('error', 'settingItems: ' + err) })
      }
    }
    for (let i = 0; i < updateArrayItemDataSell.arrays + 1; i++) {
      if (updateArrayItemDataSell[i].length > 0) {
        await db.collection('transactionSell').bulkWrite(updateArrayItemDataSell[i], { ordered: false }).catch((err) => { console.log('error', 'settingItems: ' + err) })
      }
    }

    // creates compacted data
    await compactCharacter(db, accounts[i].id, 'Buy', newAccount)
    await compactCharacter(db, accounts[i].id, 'Sell', newAccount)

    // deletes older non compacted data
    await deleteOlderData(db, accounts[i].id)

    let updateSet = { '$set': { lastScrape: firstDate, lastUpdate: new Date().toISOString(), nextUpdate: getNextUpdate(accounts[i].accountLevel, newAccount, accounts[i].nextUpdate) } }
    if (newAccount) {
      updateSet = { '$set': { lastScrape: firstDate, lastUpdate: new Date().toISOString(), nextUpdate: getNextUpdate(accounts[i].accountLevel, newAccount, accounts[i].nextUpdate), firstRun: 2, initialPages: { buy: buyData.initialPages - 0, sell: sellData.initialPages - 0 } } }
    }
    // Sets teh vars for scraping, what time to go back to as well as what time to do the next scrape.
    // Also flags it as done first run
    await db.collection('transactionManager').updateOne({ id: accounts[i].id }, updateSet, { upsert: true }).catch((err) => { console.log('error', 'settingItems: ' + err) })
  }
}
async function processTransactions (account, type) {
  let tmp = {}
  let lastDate = account.lastScrape
  let start = 1

  let temp = []
  let initial = await rp({ uri: 'https://api.guildwars2.com/v2/commerce/transactions/history/' + type + '?page_size=200&page=0&access_token=' + account.apiKey, resolveWithFullResponse: true }).catch((err) => { return JSON.parse(err.error) })
  bumpRequests('controller_transactions')
  if (typeof initial.text !== 'undefined') {
    tmp.error = true
    tmp.errorMsg = initial.text
    tmp.data = temp
    return tmp
  }

  let initialData = JSON.parse(initial.body)
  for (let j = 0; j < initialData.length; j++) {
    if (lastDate <= initialData[j].purchased) {
      temp.push(initialData[j])
    }
  }
  if (temp.length < initialData.length) {
    start = initial.headers['x-page-total']
  }

  for (let j = start; j < initial.headers['x-page-total']; j++) {
    let page = await getURL('https://api.guildwars2.com/v2/commerce/transactions/history/' + type + '?page_size=200&page=' + j + '&access_token=' + account.apiKey)
    bumpRequests('controller_transactions')
    let counter = 0
    for (let k = 0; k < page.length; k++) {
      if (lastDate <= page[k].purchased) {
        temp.push(page[k])
        counter++
      }
    }
    if (counter < page.length) {
      break
    }
  }
  tmp.initialPages = initial.headers['x-page-total']
  if (initialData.length > 0) {
    tmp.latestDate = initialData[0].purchased
  } else {
    tmp.latestDate = new Date().toISOString()
  }
  tmp.data = temp
  return tmp
}

function getNextUpdate (level, newAccount, old) {
  let now = new Date()

  switch (level) {
    case 1: now.setHours(now.getHours() + 72); break
    case 2: now.setHours(now.getHours() + 24); break
    case 3: now.setHours(now.getHours() + 1); break
    default: now.setHours(now.getHours() + 72)
  }
  if (newAccount) {
    // when first added it randomises the time it is called for teh future
    // First second run ignores the above levels
    now.setHours(Math.floor(Math.random() * 23))
    now.setMinutes(Math.floor(Math.random() * 59))
  } else {
    // minutes are preserved
    now.setMinutes(new Date(old).getMinutes())
  }

  return now.toISOString()
}

function dataToDbArray (data, account, limit, main) {
  let tmp = { arrays: 0, 0: [] }
  for (let j = 0; j < data.length; j++) {
    if (main) {
      data[j].created = new Date(data[j].created).toISOString()
      data[j].purchased = new Date(data[j].purchased).toISOString()
      data[j].user = account.id
    }
    let updateParameter = {
      updateOne: {
        'filter': { 'id': data[j].id },
        'update': { $set: data[j] },
        'upsert': true
      }
    }
    if (tmp[tmp.arrays].length < limit) {
      tmp[tmp.arrays].push(updateParameter)
    } else {
      tmp.arrays += 1
      tmp[tmp.arrays] = [updateParameter]
    }
  }
  return tmp
}

async function compactCharacter (db, character, method, newAccount) {
  let find = { user: character }
  if (!newAccount) {
    find['purchased'] = { $gte: oneWeekAgo }
  }
  let transactions = await db.collection('transaction' + method).find(find).toArray().catch((err) => { console.log('error', err) })
  let days = {}
  for (let i = 0; i < transactions.length; i++) {
    let day = new Date(transactions[i].purchased)
    day.setUTCHours(0, 0, 0, 0)

    day = day.toISOString()
    if (typeof days[day] === 'undefined') {
      days[day] = {
        id: character + '_' + day,
        user: character,
        date: day,
        ids: [],
        data: {}
      }
    }

    let id = transactions[i].item_id
    let price = transactions[i].price
    let quantity = transactions[i].quantity
    let orderTime = transactions[i].created
    let successTime = transactions[i].purchased

    if (typeof days[day]['data'][id] === 'undefined') {
      days[day]['data'][id] = {
        firstTime: orderTime,
        quantity: 0,
        totalPrice: 0,
        transactions: 0,
        totalTime: 0
      }
      days[day]['ids'].push(id)
    }
    if (days[day]['data'][id]['firstTime'] > orderTime) {
      days[day]['data'][id]['firstTime'] = orderTime
    }
    days[day]['data'][id]['quantity'] += quantity
    days[day]['data'][id]['totalPrice'] += (quantity * price)
    days[day]['data'][id]['transactions'] += 1
    days[day]['data'][id]['totalTime'] += (new Date(successTime) - new Date(orderTime)) / 1000
  }
  let daysArray = []
  let dates = Object.keys(days)
  for (let i = 0; i < dates.length; i++) {
    daysArray.push(days[dates[i]])
  }

  let result = dataToDbArray(daysArray, '', 25000, false)
  for (let i = 0; i < result.arrays + 1; i++) {
    if (result[i].length > 0) {
      await db.collection('transaction' + method + 'Compacted').bulkWrite(result[i], { ordered: false }).catch((err) => { console.log('error', 'settingItems: ' + err) })
    }
  }
}

async function deleteOlderData (db, character) {
  await db.collection('transactionBuy').deleteMany({ user: character, purchased: { $lt: oneMonthAgo } }).catch((err) => { console.log('error', err) })
  await db.collection('transactionSell').deleteMany({ user: character, purchased: { $lt: oneMonthAgo } }).catch((err) => { console.log('error', err) })
}
