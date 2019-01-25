let startTimer = Date.now()

const rp = require('request-promise-native')
const mongodb = require('mongodb').MongoClient
const config = require('../config')
const custom = require('silveress_custom')
const dataJson = require('../data')
const patch = process.argv[2]

let timer = {}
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
function sorting (array, attribute, reverse) {
  return array.sort(function (a, b) {
    let attrA = a[attribute]
    let attrB = b[attribute]

    if (reverse) {
      if (attrA < attrB) { return 1 }
      if (attrA > attrB) { return -1 }
    } else {
      if (attrA < attrB) { return -1 }
      if (attrA > attrB) { return 1 }
    }

    return 0
  })
}

controller()
async function controller () {
  const client = await mongodb.connect(config.db.uri, { useNewUrlParser: true }).catch((err) => { console.log('error', err); process.exit(1) })
  const db = client.db(config.db.database)
  timer.connection = (Date.now() - startTimer) / 1000
  timer.patch = patch

  let existingItemsRaw = await db.collection('allInfo').find({ marketable: true }).project({ id: 1, month_sell_max: 1, month_sell_avg: 1, week_sell_avg: 1 }).toArray().catch((err) => { console.log('error', err) })
  let existingItems = {}
  for (let i = 0; i < existingItemsRaw.length; i++) {
    existingItems[existingItemsRaw[i].id] = existingItemsRaw[i]
  }

  let idsStr = await getIDs()
  timer.getIDs = (Date.now() - startTimer) / 1000

  let dataRaw = await getListings(idsStr)
  timer.getSkins = (Date.now() - startTimer) / 1000

  let [updateArray, marketDataArray] = processData(dataRaw, existingItems)

  let [processedUpdate, processedMarket] = dataToDbArray(updateArray, marketDataArray, 25000)

  for (let i = 0; i < processedUpdate.arrays + 1; i++) {
    if (processedUpdate[i].length > 0) {
      await db.collection('allInfo').bulkWrite(processedUpdate[i], { ordered: false }).catch((err) => { console.log('error', 'settingItems: ' + err) })
    }
  }
  for (let i = 0; i < processedMarket.arrays + 1; i++) {
    if (processedMarket[i].length > 0) {
      await db.collection('marketData').bulkWrite(processedMarket[i], { ordered: false }).catch((err) => { console.log('error', 'settingItems: ' + err) })
    }
  }

  timer.finish = (Date.now() - startTimer) / 1000
  await custom.logToDB(db, dataJson.logDB, 'info', 'controller_listings', 'success', timer, true)

  if (requests.requests.count > 0) {
    await custom.logToDB(db, 'monitoring', 'requests', 'controller_listings', 'success', requests, true, 100)
  }

  client.close()
}

async function getURL (url) { return rp(url).then((result) => { return JSON.parse(result) }).catch(() => { console.log('err'); return [] }) }

async function getIDs () {
  let idsStr = []
  let ids = await getURL('https://api.guildwars2.com/v2/commerce/listings')
  bumpRequests('controller_listings')
  let tmp = []
  for (let i = 0; i < ids.length; i++) {
    if (tmp.length < 200) {
      tmp.push(ids[i])
    } else {
      idsStr.push(tmp.join(','))
      tmp = [ids[i]]
    }
  }
  if (tmp.length > 0) { idsStr.push(tmp.join(',')) }
  return idsStr
}

async function getListings (idsStr) {
  let tmp = []
  for (let i = 0; i < idsStr.length; i++) {
    // console.log(i,idsStr.length)
    let result = await getURL('https://api.guildwars2.com/v2/commerce/listings?ids=' + idsStr[i])
    bumpRequests('controller_listings')
    for (let j = 0; j < result.length; j++) {
      tmp.push(result[j])
    }
  }
  return tmp
}

function processData (dataRaw, existingItems) {
  let updateArray = []
  let marketDataArray = []
  let iso = new Date().toISOString()
  for (let j = 0; j < dataRaw.length; j++) {
    let tmp = {}
    let snipeItArray = []

    tmp.id = dataRaw[j].id
    tmp.marketable = true
    tmp.AccountBound = false
    tmp.lastUpdate = iso

    let ownData = [existingItems[tmp.id]] || []
    // regular vars
    tmp.buy_quantity = 0
    tmp.buy_price = 0
    tmp.buy_listings = 0
    tmp.sell_quantity = 0
    tmp.sell_price = 0
    tmp.sell_listings = 0

    let snipeItQuantityTemp = 0
    let snipeItValueTemp = 0
    for (let k = 0; k < dataRaw[j].sells.length; k++) {
      let sellListings = dataRaw[j].sells
      tmp.sell_quantity += sellListings[k].quantity
      tmp.sell_listings += sellListings[k].listings

      if (k === 0 && typeof sellListings[1] !== 'undefined') {
        tmp.snatchIt = {
          buy: sellListings[0].unit_price,
          sell: sellListings[1].unit_price,
          quantity: sellListings[0].quantity
        }
      }
      if (typeof ownData[0] !== 'undefined' && typeof ownData[0].month_sell_max !== 'undefined') {
        let temp = {}
        let run = 0
        if (sellListings[0].unit_price > ownData[0].month_sell_max) {
          run += 1
          if (typeof sellListings[1] !== 'undefined') {
            tmp.snatchIt = {
              buy: sellListings[0].unit_price,
              sell: sellListings[1].unit_price,
              quantity: sellListings[0].quantity
            }
          }

          snipeItQuantityTemp += sellListings[0].quantity
          snipeItValueTemp += sellListings[0].quantity * sellListings[0].unit_price

          temp.buyMin = sellListings[0].unit_price
          temp.buyMax = sellListings[0].unit_price
          temp.quantity = snipeItQuantityTemp
          temp.avgBuyPrice = snipeItValueTemp / snipeItQuantityTemp
          temp.sellPrice = sellListings[0].unit_price

          temp.profit = ((temp.sellPrice * 0.85) * temp.quantity) - snipeItValueTemp
          temp.sorting = temp.profit / Math.pow(temp.quantity, 2)
        }
        if (sellListings[k].unit_price <= ownData[0].month_sell_max && sellListings[k].unit_price < ownData[0].month_sell_avg * 2 && sellListings[k].unit_price < ownData[0].week_sell_avg * 3) {
          run += 1

          let temp = {}
          snipeItQuantityTemp += sellListings[k].quantity
          snipeItValueTemp += sellListings[k].quantity * sellListings[k].unit_price

          temp.buyMin = sellListings[0].unit_price
          temp.buyMax = sellListings[k].unit_price
          temp.quantity = snipeItQuantityTemp
          temp.avgBuyPrice = snipeItValueTemp / snipeItQuantityTemp
          temp.sellPrice = sellListings[k].unit_price

          temp.profit = ((temp.sellPrice * 0.85) * temp.quantity) - snipeItValueTemp
          temp.sorting = temp.profit / Math.pow(temp.quantity, 2)
        }
        if (run !== 0) {
          snipeItArray.push(temp)
        }
      }
    }

    for (let k = 0; k < dataRaw[j].buys.length; k++) {
      let sellListings = dataRaw[j].buys
      tmp.buy_quantity += sellListings[k].quantity

      tmp.buy_listings += sellListings[k].listings
    }

    if (dataRaw[j].sells.length > 0) {
      tmp.sell_price = dataRaw[j].sells[0].unit_price
    }
    if (dataRaw[j].buys.length > 0) {
      tmp.buy_price = dataRaw[j].buys[0].unit_price
    }

    let profitArrayTmp = sorting(snipeItArray, 'sorting', false)

    if (profitArrayTmp.length > 0) {
      delete profitArrayTmp[0].profit
      delete profitArrayTmp[0].sorting
      tmp.snipeIt = profitArrayTmp[0]
    }
    updateArray.push(tmp)
    let marketDataTmp = processMarketData(tmp)
    marketDataArray.push(marketDataTmp)
  }
  return [updateArray, marketDataArray]
}

function processMarketData (tmp) {
  let marketDataTmp = {}
  marketDataTmp.id = tmp.id
  marketDataTmp.deleteDate = Date.parse(tmp.lastUpdate)
  marketDataTmp.lastUpdate = tmp.lastUpdate
  marketDataTmp.buy_quantity = tmp.buy_quantity
  marketDataTmp.buy_price = tmp.buy_price
  marketDataTmp.sell_quantity = tmp.sell_quantity
  marketDataTmp.sell_price = tmp.sell_price
  return marketDataTmp
}

function dataToDbArray (updateArray, marketDataArray, limit) {
  let processedUpdate = { arrays: 0, 0: [] }
  for (let j = 0; j < updateArray.length; j++) {
    let updateParameter = {
      updateOne: {
        'filter': { 'id': updateArray[j].id },
        'update': { $set: updateArray[j] },
        'upsert': true
      }

    }
    if (processedUpdate[processedUpdate.arrays].length < limit) {
      processedUpdate[processedUpdate.arrays].push(updateParameter)
    } else {
      processedUpdate.arrays += 1
      processedUpdate[processedUpdate.arrays] = [updateParameter]
    }
  }

  let processedMarket = { arrays: 0, 0: [] }
  for (let j = 0; j < marketDataArray.length; j++) {
    let updateParameter = {
      updateOne: {
        'filter': { 'id': marketDataArray[j].id },
        'update': {
          $set: { id: marketDataArray[j].id },
          $push: { fiveMin: marketDataArray[j] }
        },
        'upsert': true
      }

    }
    if (processedMarket[processedMarket.arrays].length < limit) {
      processedMarket[processedMarket.arrays].push(updateParameter)
    } else {
      processedMarket.arrays += 1
      processedMarket[processedMarket.arrays] = [updateParameter]
    }
  }
  return [processedUpdate, processedMarket]
}
