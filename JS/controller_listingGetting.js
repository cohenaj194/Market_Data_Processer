let startTimer = Date.now()

const rp = require('request-promise-native')
const mongodb = require('mongodb').MongoClient
const config = require('../config')
const custom = require('silveress_custom')
const dataJson = require('../data')
const patch = process.argv[2]

let timer = {}
let requests = { requests: { count: 0, times: {} } }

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

  let marketOfficialRaw = await getListings(idsStr)
  timer.getMarketDataRaw = (Date.now() - startTimer) / 1000

  let marketOfficial = dataToDbArray(marketOfficialRaw, 25000)
  timer.getMarketData = (Date.now() - startTimer) / 1000

  for (let i = 0; i < marketOfficial.arrays + 1; i++) {
    if (marketOfficial[i].length > 0) {
      await db.collection('marketDataOfficial').bulkWrite(marketOfficial[i], { ordered: false }).catch((err) => { console.log('error', 'settingItems: ' + err) })
    }
  }
  timer.getMarketDataDB = (Date.now() - startTimer) / 1000

  /*
  // alldata items
  let allDataRaw = processMarketData(marketOfficialRaw)
  timer.allDataRaw = (Date.now() - startTimer) / 1000
  let allData = dataToDbArray(allDataRaw, 25000)
  timer.allData = (Date.now() - startTimer) / 1000

  for (let i = 0; i < allData.arrays + 1; i++) {
    if (allData[i].length > 0) {
      await db.collection('allData').bulkWrite(allData[i], { ordered: false }).catch((err) => { console.log('error', 'settingItems: ' + err) })
    }
  }
  timer.allDataDB = (Date.now() - startTimer) / 1000
  */

  timer.finish = (Date.now() - startTimer) / 1000
  await custom.logToDB(db, dataJson.logDB, 'info', 'controller_getListings', 'success', timer, true)

  if (requests.requests.count > 0) {
    await custom.logToDB(db, 'monitoring', 'requests', 'controller_listings', 'success', requests, true, 100)
  }

  client.close()
}

async function getURL (url) { return rp(url).then((result) => { return JSON.parse(result) }).catch(() => { console.log('err'); return [] }) }

async function getIDs () {
  let idsStr = []
  let ids = await getURL('https://api.guildwars2.com/v2/commerce/listings')
  requests = custom.bumpRequests('controller_getListings', requests)
  let tmp = []
  // for (let i = 0; i < 10; i++) {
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
  let marketOfficialRaw = []
  for (let i = 0; i < idsStr.length; i++) {
    // console.log(i,idsStr.length)
    let result = await getURL('https://api.guildwars2.com/v2/commerce/listings?ids=' + idsStr[i])
    let iso = new Date().toISOString()
    requests = custom.bumpRequests('controller_getListings', requests)
    for (let j = 0; j < result.length; j++) {
      result[j].itemID = result[j].id
      result[j].iso = iso
      result[j].id = iso + '_' + result[j].itemID
      marketOfficialRaw.push(result[j])
    }
  }
  return marketOfficialRaw
}

/*
function processMarketData (dataRaw) {
  let marketData = []
  for (let i = 0; i < dataRaw.length; i++) {
    // console.log(1,dataRaw.length)
    let buyPrice = 0
    let buyQuantity = 0
    let buyListings = 0
    let sellPrice = 0
    let sellQuantity = 0
    let sellListings = 0

    for (let j = 0; j < dataRaw[i].buys.length; j++) {
      if (j === 0) { buyPrice = dataRaw[i].buys[j].unit_price }
      buyQuantity += dataRaw[i].buys[j].quantity
      buyListings += dataRaw[i].buys[j].listings
    }

    for (let j = 0; j < dataRaw[i].sells.length; j++) {
      if (j === 0) { sellPrice = dataRaw[i].sells[j].unit_price }
      sellQuantity += dataRaw[i].sells[j].quantity
      sellListings += dataRaw[i].sells[j].listings
    }

    let marketDataTmp = {}
    marketDataTmp.id = dataRaw[i].itemID
    // marketDataTmp.deleteDate = Date.parse(dataRaw[i].iso)
    marketDataTmp.lastUpdate = dataRaw[i].iso

    marketDataTmp.buy_price = buyPrice
    marketDataTmp.buy_quantity = buyQuantity
    marketDataTmp.buy_listings = buyListings

    marketDataTmp.sell_price = sellPrice
    marketDataTmp.sell_quantity = sellQuantity
    marketDataTmp.sell_listings = sellListings

    marketData.push(marketDataTmp)
  }
  return marketData
}
*/

function dataToDbArray (data, limit) {
  let tmp = { arrays: 0, 0: [] }
  for (let j = 0; j < data.length; j++) {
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
