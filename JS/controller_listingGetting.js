let startTimer = Date.now()

const rp = require('request-promise-native')
const mongodb = require('mongodb').MongoClient
const config = require('../config/config')
const custom = require('silveress_custom')
const dataJson = require('../config/data')
const patch = process.argv[2]

let timer = {}
let requests = { requests: { count: 0, times: {} } }

controller()
async function controller () {
  const client = await mongodb.connect(config.db.uri, { useNewUrlParser: true }).catch((err) => { console.log('error', err); process.exit(1) })
  const db = client.db(config.db.database)
  timer.connection = (Date.now() - startTimer) / 1000
  timer.patch = patch

  let existingItemsRaw = await db.collection('allInfo').find({ marketable: true }).project({ id: 1, month_sell_max: 1, month_sell_avg: 1, week_sell_avg: 1, buy_price: 1, sell_price: 1, buy_cutoff_price: 1, sell_cutoff_price: 1 }).toArray().catch((err) => { console.log('error', err) })
  let existingItems = {}
  for (let i = 0; i < existingItemsRaw.length; i++) {
    existingItems[existingItemsRaw[i].id] = existingItemsRaw[i]
  }

  let idsStr = await getIDs()
  timer.getIDs = (Date.now() - startTimer) / 1000

  let marketOfficialRaw = await getListings(idsStr)
  timer.getMarketDataRaw = (Date.now() - startTimer) / 1000

  await processItemsSub(db, existingItems, marketOfficialRaw)

  timer.finish = (Date.now() - startTimer) / 1000
  await custom.logToDB(db, dataJson.logDB, 'info', 'controller_getListings', 'success', timer, true)

  if (requests.requests.count > 0) {
    await custom.logToDB(db, 'monitoring', 'requests', 'controller_listings', 'success', requests, true, 100)
  }

  client.close()
}

async function getURL (url) {
  return rp(
    {
      method: 'GET',
      uri: url,
      resolveWithFullResponse: true
    })
    .then(
      (result) => {
        if (result.statusCode !== 200) {
          return []
        } else {
          try {
            return JSON.parse(result.body)
          } catch (error) {
            return 'split'
          }
        }
      }
    )
    .catch((err) => {
      console.log(err)
      return []
    })
}

async function getIDs () {
  let idsStr = []
  let ids = await getURL('https://api.guildwars2.com/v2/commerce/listings')
  requests = custom.bumpRequests('controller_getListings', requests)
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
  // idsStr = ["19721"]
  return idsStr
}

async function getListings (idsStr) {
  let promises
  let listingsArray = []
  let splitListings = []

  promises = idsStr.map(async (idStr) => {
    await getData(idStr).then(
      ([result, iso]) => {
        // not elegant but splitting teh problematic ones in two
        if (result === 'split') {
          let idStrA = idStr.split(',')
          let idStrB = idStrA.splice(0, Math.ceil(idStrA.length / 2))

          idStrA = idStrA.join(',')
          idStrB = idStrB.join(',')

          splitListings.push(idStrA)
          splitListings.push(idStrB)
        } else {
          for (let j = 0; j < result.length; j++) {
            result[j].itemID = result[j].id
            result[j].iso = iso
            result[j].id = iso + '_' + result[j].itemID
            listingsArray.push(result[j])
          }
        }
      }
    ).catch((error) => { console.log(error) })
  })
  await Promise.all(promises)

  // if these fail there is no third chance
  promises = splitListings.map(async (idStr) => {
    await getData(idStr).then(
      ([result, iso]) => {
        if (result !== 'split') {
          for (let j = 0; j < result.length; j++) {
            result[j].itemID = result[j].id
            result[j].iso = iso
            result[j].id = iso + '_' + result[j].itemID
            listingsArray.push(result[j])
          }
        }
      }
    ).catch((error) => { console.log(error) })
  })
  await Promise.all(promises)

  return listingsArray
}

async function getData (idsStr) {
  let result = await getURL('https://api.guildwars2.com/v2/commerce/listings?ids=' + idsStr)
  requests = custom.bumpRequests('controller_getListings', requests)
  return [result, new Date().toISOString()]
}

function dataToDbArray (data, limit, setOnInsert) {
  let tmp = { arrays: 0, 0: [] }
  for (let j = 0; j < data.length; j++) {
    let updateParameter = {
      updateOne: {
        'filter': { 'id': data[j].id },
        'update': { $set: data[j] },
        'upsert': true
      }
    }
    if (setOnInsert) {
      updateParameter.updateOne.setOnInsert = { firstAdded: new Date().toISOString() }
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

async function processItemsSub (db, existingItems, itemData) {
  let allMarketData = []
  let allInfoArray = []

  for (let j = 0; j < itemData.length; j++) {
    let data = processRawDataForAllData(itemData[j], existingItems)
    allMarketData.push(data.marketData)
    allInfoArray.push(data.allData)
  }
  timer.processRawDataForAllData = (Date.now() - startTimer) / 1000
  let marketData = dataToDbArray(allMarketData, 25000)
  for (let i = 0; i < marketData.arrays + 1; i++) {
    if (marketData[i].length > 0) {
      await db.collection('marketData').bulkWrite(marketData[i], { ordered: false }).catch((err) => { console.log('error', 'settingItems: ' + err) })
    }
  }

  timer.marketData = (Date.now() - startTimer) / 1000

  let allInfo = dataToDbArray(allInfoArray, 25000, true)
  for (let i = 0; i < allInfo.arrays + 1; i++) {
    if (allInfo[i].length > 0) {
      await db.collection('allInfo').bulkWrite(allInfo[i], { ordered: false }).catch((err) => { console.log('error', 'settingItems: ' + err) })
    }
  }
  timer.allInfo = (Date.now() - startTimer) / 1000
}

function processRawDataForAllData (dataRaw, existingItems) {
  let tmp = {}
  tmp.id = dataRaw.itemID
  tmp.marketable = true
  tmp.AccountBound = false
  tmp.lastUpdate = new Date(dataRaw.iso).toISOString()

  let progressionValues = dataJson.cutoffPercentages
  let ownData = [existingItems[tmp.id]]

  let example = [{ buy_cutoff_price: {}, sell_cutoff_price: {} }]
  for (let l = 0; l < progressionValues.length; l++) {
    example[0].buy_cutoff_price[progressionValues[l]] = 0
    example[0].sell_cutoff_price[progressionValues[l]] = 0
  }

  if (typeof ownData[0] === 'undefined') { ownData = example }

  // regular vars
  tmp.buy_quantity = 0
  tmp.buy_price = 0
  tmp.buy_listings = 0
  tmp.sell_quantity = 0
  tmp.sell_price = 0
  tmp.sell_listings = 0

  // for cutoff
  // using current price
  tmp.buy_cutoff_price_before = {}
  tmp.buy_cutoff_qty_before = {}

  // using last price data
  tmp.buy_cutoff_price_after = ownData[0].buy_cutoff_price || example[0].buy_cutoff_price
  tmp.buy_cutoff_qty_after = {}

  // using current price
  tmp.sell_cutoff_price_before = {}
  tmp.sell_cutoff_qty_before = {}

  // using last price data
  tmp.sell_cutoff_price_after = ownData[0].sell_cutoff_price || example[0].sell_cutoff_price
  tmp.sell_cutoff_qty_after = {}

  // get snatchIt
  if (typeof dataRaw.sells[1] !== 'undefined') {
    tmp.snatchIt = {
      buy: dataRaw.sells[0].unit_price,
      sell: dataRaw.sells[1].unit_price,
      quantity: dataRaw.sells[0].quantity
    }
  }

  let snipeItTmpArray = []
  let snipeItQuantityTemp = 0
  let snipeItValueTemp = 0

  for (let k = 0; k < dataRaw.sells.length; k++) {
    let progression = k / dataRaw.sells.length
    for (let l = 0; l < progressionValues.length; l++) {
      // Before =  the current one
      // after is based on last runs prices

      // create teh before qty element
      if (typeof tmp.sell_cutoff_qty_before[progressionValues[l]] === 'undefined') {
        tmp.sell_cutoff_qty_before[progressionValues[l]] = 0
      }

      // create teh after qty element
      if (typeof tmp.sell_cutoff_qty_after[progressionValues[l]] === 'undefined') {
        tmp.sell_cutoff_qty_after[progressionValues[l]] = 0
      }

      if (progression <= progressionValues[l]) {
        // price cutoff for teh next run
        tmp.sell_cutoff_price_before[progressionValues[l]] = dataRaw.sells[k].unit_price

        // uses current price to do the current breakdown
        tmp.sell_cutoff_qty_before[progressionValues[l]] += dataRaw.sells[k].quantity

        if (dataRaw.sells[k].unit_price <= tmp.sell_cutoff_price_after[progressionValues[l]]) {
          // uses previous price to do the current breakdown
          tmp.sell_cutoff_qty_after[progressionValues[l]] += dataRaw.sells[k].quantity
        }
      }
    }

    tmp.sell_quantity += dataRaw.sells[k].quantity
    tmp.sell_listings += dataRaw.sells[k].listings

    snipeItQuantityTemp += dataRaw.sells[k].quantity
    snipeItValueTemp += dataRaw.sells[k].quantity * dataRaw.sells[k].unit_price

    let temp = {}
    temp.buyMin = dataRaw.sells[0].unit_price
    temp.buyMax = dataRaw.sells[k].unit_price
    temp.quantity = snipeItQuantityTemp
    temp.avgBuyPrice = snipeItValueTemp / snipeItQuantityTemp
    temp.sellPrice = dataRaw.sells[k].unit_price

    temp.profit = ((temp.sellPrice * 0.85) * temp.quantity) - snipeItValueTemp
    temp.sorting = temp.profit / Math.pow(temp.quantity, 2)
    snipeItTmpArray.push(temp)
  }

  snipeItTmpArray = snipeItTmpArray.filter(
    (listing) => {
      let result = true
      result = result && typeof ownData[0] !== 'undefined'
      result = result && listing.buyMax <= ownData[0].month_sell_max
      result = result && listing.buyMax < ownData[0].month_sell_avg * 2
      result = result && listing.buyMax < ownData[0].week_sell_avg * 3
      return result
    }
  )

  snipeItTmpArray = custom.sorting(snipeItTmpArray, 'sorting', false)

  if (snipeItTmpArray.length > 0) {
    delete snipeItTmpArray[0].profit
    delete snipeItTmpArray[0].sorting
    tmp.snipeIt = snipeItTmpArray[0]
  } else {
    tmp.snipeIt = {}
  }

  for (let k = 0; k < dataRaw.buys.length; k++) {
    tmp.buy_quantity += dataRaw.buys[k].quantity
    tmp.buy_listings += dataRaw.buys[k].listings

    let progression = k / dataRaw.sells.length
    for (let l = 0; l < progressionValues.length; l++) {
      // Before =  the current one
      // after is based on last runs prices

      // create teh before qty element
      if (typeof tmp.buy_cutoff_qty_before[progressionValues[l]] === 'undefined') {
        tmp.buy_cutoff_qty_before[progressionValues[l]] = 0
      }

      // create teh after qty element
      if (typeof tmp.buy_cutoff_qty_after[progressionValues[l]] === 'undefined') {
        tmp.buy_cutoff_qty_after[progressionValues[l]] = 0
      }

      if (progression <= progressionValues[l]) {
        // price cutoff for teh next run
        tmp.buy_cutoff_price_before[progressionValues[l]] = dataRaw.buys[k].unit_price

        // uses current price to do the current breakdown
        tmp.buy_cutoff_qty_before[progressionValues[l]] += dataRaw.buys[k].quantity

        if (dataRaw.buys[k].unit_price >= tmp.buy_cutoff_price_after[progressionValues[l]]) {
          // uses previous price to do the current breakdown
          tmp.buy_cutoff_qty_after[progressionValues[l]] += dataRaw.buys[k].quantity
        }
      }
    }
  }

  if (dataRaw.sells.length > 0) {
    tmp.sell_price = dataRaw.sells[0].unit_price
  }
  if (dataRaw.buys.length > 0) {
    tmp.buy_price = dataRaw.buys[0].unit_price
  }

  let marketData = processMarketData(tmp)

  tmp.buy_cutoff_price = tmp.buy_cutoff_price_before
  tmp.sell_cutoff_price = tmp.sell_cutoff_price_before

  delete tmp.buy_cutoff_price_before
  delete tmp.buy_cutoff_qty_before
  delete tmp.buy_cutoff_price_after
  delete tmp.buy_cutoff_qty_after
  delete tmp.sell_cutoff_price_before
  delete tmp.sell_cutoff_qty_before
  delete tmp.sell_cutoff_price_after
  delete tmp.sell_cutoff_qty_after

  return { allData: tmp, marketData: marketData }
}

function processMarketData (tmp) {
  let marketDataTmp = {}
  marketDataTmp.id = tmp.lastUpdate + '_' + tmp.id
  marketDataTmp.iso = tmp.lastUpdate
  marketDataTmp.itemID = tmp.id
  marketDataTmp.buy_quantity = tmp.buy_quantity

  marketDataTmp.buy_price = tmp.buy_price
  marketDataTmp.buy_listings = tmp.buy_listings
  marketDataTmp.sell_quantity = tmp.sell_quantity
  marketDataTmp.sell_price = tmp.sell_price
  marketDataTmp.sell_listings = tmp.sell_listings

  marketDataTmp.buy_cutoff_qty_before = tmp.buy_cutoff_qty_before
  marketDataTmp.buy_cutoff_qty_after = tmp.buy_cutoff_qty_after
  marketDataTmp.sell_cutoff_qty_before = tmp.sell_cutoff_qty_before
  marketDataTmp.sell_cutoff_qty_after = tmp.sell_cutoff_qty_after

  return marketDataTmp
}
