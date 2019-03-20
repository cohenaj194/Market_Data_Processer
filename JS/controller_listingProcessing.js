let startTimer = Date.now()

const mongodb = require('mongodb').MongoClient
const config = require('../config')
const custom = require('silveress_custom')
const dataJson = require('../data')

let timer = {}
// let currentMin = new Date().getMinutes()
let twoDaysAgo = new Date()
twoDaysAgo.setDate(twoDaysAgo.getDate() - 2)
twoDaysAgo.setUTCHours(0, 0, 0, 0)

controller()
async function controller () {
  const client = await mongodb.connect(config.db.uri, { useNewUrlParser: true }).catch((err) => { console.log('error', err); process.exit(1) })
  const db = client.db(config.db.database)
  timer.connection = (Date.now() - startTimer) / 1000

  let existingItemsRaw = await db.collection('allInfo').find({ marketable: true }).project({ id: 1, month_sell_max: 1, month_sell_avg: 1, week_sell_avg: 1 }).toArray().catch((err) => { console.log('error', err) })
  timer.gotAllInfo = (Date.now() - startTimer) / 1000
  timer.updating = existingItemsRaw.length
  let existingItems = {}
  for (let i = 0; i < existingItemsRaw.length; i++) {
    existingItems[existingItemsRaw[i].id] = existingItemsRaw[i]
  }

  // if (currentMin === 0) {
  await processItems(db, existingItems)
  // }

  timer.finish = (Date.now() - startTimer) / 1000
  await custom.logToDB(db, dataJson.logDB, 'info', 'controller_listingProcessing', 'success', timer, true)
  client.close()
}

async function processItems (db, existingItems) {
  let twoDaysAgo = new Date()
  twoDaysAgo.setDate(twoDaysAgo.getDate() - 2)
  twoDaysAgo.setUTCHours(0, 0, 0, 0)

  let ids = Object.keys(existingItems)
  let quantity = 10

  let tmp = { arrays: 0, 0: [] }
  //for (let i = 0; i < 55; i++) {
  for (let i = 0; i < ids.length/60; i++) {
    if (tmp[tmp.arrays].length < quantity) {
      tmp[tmp.arrays].push(ids[i]-0)
    } else {
      tmp.arrays += 1
      tmp[tmp.arrays] = [ids[i]]
    }
  }
  tmp = { arrays: 0, 0: [19721] }

  for (let i = 0; i < tmp.arrays + 1; i++) {
    if (tmp[i].length > 0) {
      let promises = tmp[i].map((id) => processItemsSub(db, existingItems, id))
      await Promise.all(promises)
    }
  }
}

async function processItemsSub (db, existingItems, itemID) {
  // compression
  let marketData = await db.collection('_marketData').find({ itemID: itemID }).sort({ iso: 1 }).toArray().catch((err) => { console.log('error', err) })
  let compressedData = compressItem(marketData)
  let compressedDataDB = dataToDbArray(compressedData, 25000)

  // need to pop these in teh db so I can pull them out later
  for (let i = 0; i < compressedDataDB.arrays + 1; i++) {
    if (compressedDataDB[i].length > 0) {
      await db.collection('_marketDataArchive').bulkWrite(compressedDataDB[i], { ordered: false }).catch((err) => { console.log('error', 'settingItems: ' + err) })
    }
  }

  let allData = { id: itemID }

  // smallStats
  allData = createSmallStats(allData, marketData)


  let marketDataArchive = await db.collection('_marketDataArchive').find({ itemID: itemID }).sort({ iso: -1 }).toArray().catch((err) => { console.log('error', err) })
  // createOverallStats
  allData = createOverallStats(allData, marketDataArchive)
  console.log(allData)
  let keys = Object.keys(allData)
  for(let i=0;i<keys.length;i++){
    if(typeof allData[keys[i]] === "number"){
      allData[keys[i]] = Math.round(allData[keys[i]])
    }
  }
  console.log(allData)
/*
    // createTotalStats

    // add allData to db
    await db.collection('allInfo').updateOne({ id: allData.id }, { $set: allData }, { upsert: true }).catch(async (err) => { await custom.logToDB(db, dataJson.logDB, 'error', 'controller_listingProcessing', err); return 'err' })

    // deletion
    // cleanup
    await cleanupCollection(db, '_marketData', itemID, twoDaysAgo)
    //if (itemData.length !== 0) {
    await cleanupCollection(db, '_marketDataOfficial', itemID, itemData[0].iso)
   //}
    //*/
}

function processRawDataForAllData (dataRaw, existingItems) {
  let tmp = {}
  tmp.id = dataRaw.itemID
  tmp.marketable = true
  tmp.AccountBound = false
  tmp.lastUpdate = new Date(dataRaw.iso).toISOString()

  let ownData = [existingItems[tmp.id]] || []
  // regular vars
  tmp.buy_quantity = 0
  tmp.buy_price = 0
  tmp.buy_listings = 0
  tmp.sell_quantity = 0
  tmp.sell_price = 0
  tmp.sell_listings = 0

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
      // result = result && listing.profit > 0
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
  }

  if (dataRaw.sells.length > 0) {
    tmp.sell_price = dataRaw.sells[0].unit_price
  }
  if (dataRaw.buys.length > 0) {
    tmp.buy_price = dataRaw.buys[0].unit_price
  }

  return { allData: tmp, marketData: processMarketData(tmp) }
}

function processMarketData (tmp) {
  let marketDataTmp = {}
  marketDataTmp.id = tmp.lastUpdate + '_' + tmp.id
  marketDataTmp.iso = tmp.lastUpdate
  marketDataTmp.itemID = tmp.id
  marketDataTmp.deleteDate = Date.parse(tmp.lastUpdate)
  marketDataTmp.lastUpdate = tmp.lastUpdate
  marketDataTmp.buy_quantity = tmp.buy_quantity
  marketDataTmp.buy_price = tmp.buy_price
  marketDataTmp.buy_listings = tmp.buy_listings
  marketDataTmp.sell_quantity = tmp.sell_quantity
  marketDataTmp.sell_price = tmp.sell_price
  marketDataTmp.sell_listings = tmp.sell_listings
  return marketDataTmp
}

function compressItem (marketDataRaw) {
  let marketData = []
  for (let i = 1; i < marketDataRaw.length; i++) {
    //console.log("subprocess: ", i,marketDataRaw.length)
    if((new Date(marketDataRaw[i].lastUpdate).getTime() - new Date(marketDataRaw[i-1].lastUpdate).getTime()) >= 180000){
      marketData.push(marketDataRaw[i])
    }else{
      let keys  = Object.keys(marketDataRaw[i])
      //console.log(keys)
      for(let j=0;j<keys.length;j++){
        if(
          keys[j] === "_id"
          || keys[j] === "id"
          || keys[j] === "iso"
          || keys[j] === "deleteDate"
          || keys[j] === "lastUpdate"
        ){continue}
        if(marketDataRaw[i][keys[j]] !== marketDataRaw[i-1][keys[j]]){
          marketData.push(marketDataRaw[i])
          break
        }
      }

    }
  }
  //console.log(marketDataRaw.length)
  // console.log(marketData.length)

  let dayTmp = {}
  for (let i = 0; i < marketData.length; i++) {
    let itemDate = marketData[i].lastUpdate
    itemDate = new Date(marketData[i].lastUpdate)
    itemDate.setUTCHours(0, 0, 0, 0)
    itemDate = itemDate.toISOString()

    if (typeof dayTmp[itemDate] === 'undefined') {
      dayTmp[itemDate] = {}
      dayTmp[itemDate].id = itemDate + '_' + marketData[i].itemID
      dayTmp[itemDate].itemID = marketData[i].itemID
      dayTmp[itemDate].date = itemDate
      dayTmp[itemDate].count = 0
      dayTmp[itemDate].buy_quantity_total = 0
      dayTmp[itemDate].buy_price_total = 0
      dayTmp[itemDate].sell_quantity_total = 0
      dayTmp[itemDate].sell_price_total = 0

      dayTmp[itemDate].buy_quantity_max = 0
      dayTmp[itemDate].buy_price_max = 0
      dayTmp[itemDate].sell_quantity_max = 0
      dayTmp[itemDate].sell_price_max = 0

      dayTmp[itemDate].buy_quantity_min = Infinity
      dayTmp[itemDate].buy_price_min = Infinity
      dayTmp[itemDate].sell_quantity_min = Infinity
      dayTmp[itemDate].sell_price_min = Infinity

      dayTmp[itemDate].sell_velocity = 0
      dayTmp[itemDate].buy_velocity = 0

      dayTmp[itemDate].sell_value = 0
      dayTmp[itemDate].buy_value = 0

      dayTmp[itemDate].sell_listed = 0
      dayTmp[itemDate].sell_delisted = 0
      dayTmp[itemDate].sell_sold = 0

      dayTmp[itemDate].buy_listed = 0
      dayTmp[itemDate].buy_delisted = 0
      dayTmp[itemDate].buy_sold = 0
    }

    dayTmp[itemDate].count += 1
    dayTmp[itemDate].buy_quantity_total += marketData[i].buy_quantity
    dayTmp[itemDate].buy_price_total += marketData[i].buy_price
    dayTmp[itemDate].sell_quantity_total += marketData[i].sell_quantity
    dayTmp[itemDate].sell_price_total += marketData[i].sell_price

    dayTmp[itemDate].buy_quantity_max = returnMax(dayTmp[itemDate].buy_quantity_max, marketData[i].buy_quantity)
    dayTmp[itemDate].buy_price_max = returnMax(dayTmp[itemDate].buy_price_max, marketData[i].buy_price)
    dayTmp[itemDate].sell_quantity_max = returnMax(dayTmp[itemDate].sell_quantity_max, marketData[i].sell_quantity)
    dayTmp[itemDate].sell_price_max = returnMax(dayTmp[itemDate].sell_price_max, marketData[i].sell_price)

    dayTmp[itemDate].buy_quantity_min = returnMin(dayTmp[itemDate].buy_quantity_min, marketData[i].buy_quantity)
    dayTmp[itemDate].buy_price_min = returnMin(dayTmp[itemDate].buy_price_min, marketData[i].buy_price)
    dayTmp[itemDate].sell_quantity_min = returnMin(dayTmp[itemDate].sell_quantity_min, marketData[i].sell_quantity)
    dayTmp[itemDate].sell_price_min = returnMin(dayTmp[itemDate].sell_price_min, marketData[i].sell_price)

    if (typeof marketData[i - 1] !== 'undefined') {
      // set basic vars here
      let progressionValues = [0.01,0.05,0.10,0.25,0.50]
      let listed
      let delisted
      let sold

      // Offers
      let totalChangedSell = marketData[i].sell_quantity - marketData[i - 1].sell_quantity
      let cutoffChangeSell = 0
      for(let j=0;j<progressionValues.length;j++){
        if(marketData[i].sell_cutoff_qty_after[progressionValues[j]] === 0){continue}
        cutoffChangeSell = marketData[i].sell_cutoff_qty_after[progressionValues[j]] - marketData[i-1].sell_cutoff_qty_before[progressionValues[j]]
        break
      }

      [sold,listed,delisted] = calculateSold(totalChangedSell, cutoffChangeSell)
      dayTmp[itemDate].sell_listed += listed
      dayTmp[itemDate].sell_delisted += delisted
      dayTmp[itemDate].sell_sold += sold
      dayTmp[itemDate].sell_value += (sold * marketData[i].sell_price)

      // requests
      let totalChangedBuy = marketData[i].buy_quantity - marketData[i - 1].buy_quantity
      let cutoffChangeBuy = 0
      for(let j=0;j<progressionValues.length;j++){
        if(marketData[i].buy_cutoff_qty_after[progressionValues[j]] === 0){continue}
        cutoffChangeBuy = marketData[i].buy_cutoff_qty_after[progressionValues[j]] - marketData[i-1].buy_cutoff_qty_before[progressionValues[j]]
        break
      }
      [sold,listed,delisted] = calculateSold(totalChangedBuy, cutoffChangeBuy)
      dayTmp[itemDate].buy_listed += listed
      dayTmp[itemDate].buy_delisted += delisted
      dayTmp[itemDate].buy_sold += sold
      dayTmp[itemDate].buy_value += (sold * marketData[i].buy_price)

      // for backwards comparability
      dayTmp[itemDate].sell_velocity = dayTmp[itemDate].sell_sold
      dayTmp[itemDate].buy_velocity = dayTmp[itemDate].buy_sold
    }
  }

  let tmp = []
  let keys = Object.keys(dayTmp)
  for (let i = 0; i < keys.length; i++) {
    tmp.push(dayTmp[keys[i]])
  }
  return tmp
}

function calculateSold(total, cutoff){
  let listed = 0
  let delisted = 0
  let sold = 0

  // if total is negative then there is a reduced amount if items / sold + delisted
  if(total <= 0){
    // then if cutoff is negative then roughly that many sold
    if(cutoff <= 0){
      // then if cutoff is negative then roughly that many sold
      let tempSold = cutoff *-1
      sold += tempSold

      if(total > cutoff){
        // if more sold than the total change then some were listed
        listed += tempSold + total
      }else{
        delisted +=  (total *-1) - tempSold
      }

    }

    if(cutoff > 0){
      // cutoff is positive then there were some listed
      listed += cutoff
      // here despite some being listed at the lower price the overall amount dropped
      delisted +=  (total *-1) - cutoff
    }
  }

  // if total is positive then there is an increased amount if items
  if(total > 0){
    if(cutoff <= 0){
      // then if cutoff is negative then roughly that many sold
      let tempSold = cutoff *-1
      sold += tempSold
      // then if that many sold then there more listed
      listed +=  total - tempSold
    }

    if(cutoff > 0){
      // cutoff is positive then there were some listed
      listed += cutoff

      if(total < cutoff){
        // if more listed than the total change then some were delisted
        delisted += cutoff - total
      }else{
        listed += total - cutoff

      }
      // here despite some being listed at the lower price the overall amount dropped
      delisted +=  (total *-1) - cutoff
    }
  }
  return [sold,listed,delisted]
}

function arrayAvg (arr) {
  return arr.reduce((a, b) => a + b, 0) / arr.length
}
function getSD (data, m) {
  return Math.sqrt(data.reduce(function (sq, n) {
    return sq + Math.pow(n - m, 2)
  }, 0) / (data.length - 1))
}
function returnMax (one, two) {
  return (one >= two) ? one : two
}

function returnMin (one, two) {
  return (one <= two) ? one : two
}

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

async function cleanupCollection (db, collection, id, date) {
  await db.collection(collection).deleteMany({ itemID: id, iso: { $lt: date } }).catch((err) => { console.log('error', err) })
}

function createSmallStats (allData, marketData) {
  let oneDayAgo = new Date()
  oneDayAgo.setDate(oneDayAgo.getDate() - 1)
  oneDayAgo = Date.parse(oneDayAgo.toISOString())
  let now = Date.parse(new Date())

  allData.day_buy = []
  allData.day_sell = []
  allData.day_buy_quantity = []
  allData.day_sell_quantity = []
  allData.sell_velocity = 0
  allData.buy_velocity = 0

  for (let i = 0; i < marketData.length; i++) {
    let infoDate = marketData[i].deleteDate
    if (oneDayAgo < infoDate && infoDate < now) {
      allData.day_buy.push(marketData[i].buy_price)
      allData.day_sell.push(marketData[i].sell_price)
      allData.day_buy_quantity.push(marketData[i].buy_quantity)
      allData.day_sell_quantity.push(marketData[i].sell_quantity)

      if (typeof marketData[i - 1] !== 'undefined') {
        if (marketData[i].sell_quantity < marketData[i - 1].sell_quantity) {
          allData.sell_velocity = allData.sell_velocity + (marketData[i - 1].sell_quantity - marketData[i].sell_quantity)
        }
        if (marketData[i].buy_quantity < marketData[i - 1].buy_quantity) {
          allData.buy_velocity = allData.buy_velocity + (marketData[i - 1].buy_quantity - marketData[i].buy_quantity)
        }
      }
    }
  }

  allData.day_buy_min = Math.min(...allData.day_buy)
  allData.day_buy_max = Math.max(...allData.day_buy)
  allData.day_buy_avg = arrayAvg(allData.day_buy)
  allData.day_buy_stdev = getSD(allData.day_buy, allData.day_buy_avg)

  allData.day_sell_min = Math.min(...allData.day_sell)
  allData.day_sell_max = Math.max(...allData.day_sell)
  allData.day_sell_avg = arrayAvg(allData.day_sell)
  allData.day_sell_stdev = getSD(allData.day_sell, allData.day_sell_avg)

  allData.day_buy_quantity_min = Math.min(...allData.day_buy_quantity)
  allData.day_buy_quantity_max = Math.max(...allData.day_buy_quantity)
  allData.day_buy_quantity_avg = arrayAvg(allData.day_buy_quantity)
  allData.day_buy_quantity_stdev = getSD(allData.day_buy_quantity, allData.day_buy_quantity_avg)

  allData.day_sell_quantity_min = Math.min(...allData.day_sell_quantity)
  allData.day_sell_quantity_max = Math.max(...allData.day_sell_quantity)
  allData.day_sell_quantity_avg = arrayAvg(allData.day_sell_quantity)
  allData.day_sell_quantity_stdev = getSD(allData.day_sell_quantity, allData.day_sell_quantity_avg)

  delete allData.day_buy
  delete allData.day_sell
  delete allData.day_buy_quantity
  delete allData.day_sell_quantity

  return allData
}

function createOverallStats (allData, data) {
  let currentDate = new Date()

  // let oneDayAgo = new Date()
  // oneDayAgo.setDate(currentDate.getDate() - 1)
  // oneDayAgo = oneDayAgo.toISOString()

  let oneWeekAgo = new Date()
  oneWeekAgo.setDate(currentDate.getDate() - 7)
  oneWeekAgo = oneWeekAgo.toISOString()

  let oneMonthAgo = new Date()
  oneMonthAgo.setMonth(currentDate.getMonth() - 1)
  oneMonthAgo = oneMonthAgo.toISOString()

  let oneYearAgo = new Date()
  oneYearAgo.setFullYear(currentDate.getFullYear() - 1)
  oneYearAgo = oneYearAgo.toISOString()

  allData.week_buy = []
  allData.week_sell = []
  allData.week_buy_quantity = []
  allData.week_sell_quantity = []
  allData.week_buy_velocity = []
  allData.week_sell_velocity = []

  allData.week_buy_avg = []
  allData.week_sell_avg = []
  allData.week_buy_quantity_avg = []
  allData.week_sell_quantity_avg = []

  allData.month_buy = []
  allData.month_sell = []
  allData.month_buy_quantity = []
  allData.month_sell_quantity = []
  allData.month_buy_velocity = []
  allData.month_sell_velocity = []

  allData.month_buy_avg = []
  allData.month_sell_avg = []
  allData.month_buy_quantity_avg = []
  allData.month_sell_quantity_avg = []

  allData.year_buy = []
  allData.year_sell = []
  allData.year_buy_quantity = []
  allData.year_sell_quantity = []
  allData.year_buy_velocity = []
  allData.year_sell_velocity = []

  allData.year_buy_avg = []
  allData.year_sell_avg = []
  allData.year_buy_quantity_avg = []
  allData.year_sell_quantity_avg = []

  for (let ii = 0; ii < data.length; ii++) {
    if (data[ii].date >= oneWeekAgo) {
      allData.week_buy.push(data[ii].buy_price_min)
      allData.week_sell.push(data[ii].sell_price_min)
      allData.week_buy_quantity.push(data[ii].buy_quantity_min)
      allData.week_sell_quantity.push(data[ii].sell_quantity_min)

      allData.week_buy.push(data[ii].buy_price_max)
      allData.week_sell.push(data[ii].sell_price_max)
      allData.week_buy_quantity.push(data[ii].buy_quantity_max)
      allData.week_sell_quantity.push(data[ii].sell_quantity_max)

      allData.week_buy_avg.push(data[ii].buy_price_total / data[ii].count)
      allData.week_sell_avg.push(data[ii].sell_price_total / data[ii].count)
      allData.week_buy_quantity_avg.push(data[ii].buy_quantity_total / data[ii].count)
      allData.week_sell_quantity_avg.push(data[ii].sell_quantity_total / data[ii].count)

      if (!isNaN(data[ii].buy_velocity)) {
        allData.week_buy_velocity.push(data[ii].buy_velocity)
      }
      if (!isNaN(data[ii].sell_velocity)) {
        allData.week_sell_velocity.push(data[ii].sell_velocity)
      }
    }

    if (data[ii].date >= oneMonthAgo) {
      allData.month_buy.push(data[ii].buy_price_min)
      allData.month_sell.push(data[ii].sell_price_min)
      allData.month_buy_quantity.push(data[ii].buy_quantity_min)
      allData.month_sell_quantity.push(data[ii].sell_quantity_min)

      allData.month_buy.push(data[ii].buy_price_max)
      allData.month_sell.push(data[ii].sell_price_max)
      allData.month_buy_quantity.push(data[ii].buy_quantity_max)
      allData.month_sell_quantity.push(data[ii].sell_quantity_max)

      allData.month_buy_avg.push(data[ii].buy_price_total / data[ii].count)
      allData.month_sell_avg.push(data[ii].sell_price_total / data[ii].count)
      allData.month_buy_quantity_avg.push(data[ii].buy_quantity_total / data[ii].count)
      allData.month_sell_quantity_avg.push(data[ii].sell_quantity_total / data[ii].count)

      if (!isNaN(data[ii].buy_velocity)) {
        allData.month_buy_velocity.push(data[ii].buy_velocity)
      }
      if (!isNaN(data[ii].sell_velocity)) {
        allData.month_sell_velocity.push(data[ii].sell_velocity)
      }
    }

    if (data[ii].date >= oneYearAgo) {
      allData.year_buy.push(data[ii].buy_price_min)
      allData.year_sell.push(data[ii].sell_price_min)
      allData.year_buy_quantity.push(data[ii].buy_quantity_min)
      allData.year_sell_quantity.push(data[ii].sell_quantity_min)

      allData.year_buy.push(data[ii].buy_price_max)
      allData.year_sell.push(data[ii].sell_price_max)
      allData.year_buy_quantity.push(data[ii].buy_quantity_max)
      allData.year_sell_quantity.push(data[ii].sell_quantity_max)

      allData.year_buy_avg.push(data[ii].buy_price_total / data[ii].count)
      allData.year_sell_avg.push(data[ii].sell_price_total / data[ii].count)
      allData.year_buy_quantity_avg.push(data[ii].buy_quantity_total / data[ii].count)
      allData.year_sell_quantity_avg.push(data[ii].sell_quantity_total / data[ii].count)

      if (!isNaN(data[ii].buy_velocity)) {
        allData.year_buy_velocity.push(data[ii].buy_velocity)
      }
      if (!isNaN(data[ii].sell_velocity)) {
        allData.year_sell_velocity.push(data[ii].sell_velocity)
      }
    }
  }

  allData.week_buy_min = Math.min.apply(null, allData.week_buy)
  allData.week_buy_max = Math.max.apply(null, allData.week_buy)
  allData.week_sell_min = Math.min.apply(null, allData.week_sell)
  allData.week_sell_max = Math.max.apply(null, allData.week_sell)
  allData.week_buy_quantity_min = Math.min.apply(null, allData.week_buy_quantity)
  allData.week_buy_quantity_max = Math.max.apply(null, allData.week_buy_quantity)
  allData.week_sell_quantity_min = Math.min.apply(null, allData.week_sell_uantity)
  allData.week_sell_quantity_max = Math.max.apply(null, allData.week_sell_quantity)
  allData.week_buy_avg = arrayAvg(allData.week_buy_avg)
  allData.week_sell_avg = arrayAvg(allData.week_sell_avg)
  allData.week_buy_quantity_avg = arrayAvg(allData.week_buy_quantity_avg)
  allData.week_sell_quantity_avg = arrayAvg(allData.week_sell_quantity_avg)
  allData.week_buy_velocity = arrayAvg(allData.week_buy_velocity)
  allData.week_sell_velocity = arrayAvg(allData.week_sell_velocity)
  delete allData.week_buy
  delete allData.week_sell
  delete allData.week_buy_quantity
  delete allData.week_sell_quantity

  allData.month_buy_min = Math.min.apply(null, allData.month_buy)
  allData.month_buy_max = Math.max.apply(null, allData.month_buy)
  allData.month_sell_min = Math.min.apply(null, allData.month_sell)
  allData.month_sell_max = Math.max.apply(null, allData.month_sell)
  allData.month_buy_quantity_min = Math.min.apply(null, allData.month_buy_quantity)
  allData.month_buy_quantity_max = Math.max.apply(null, allData.month_buy_quantity)
  allData.month_sell_quantity_min = Math.min.apply(null, allData.month_sell_quantity)
  allData.month_sell_quantity_max = Math.max.apply(null, allData.month_sell_quantity)
  allData.month_buy_avg = arrayAvg(allData.month_buy_avg)
  allData.month_sell_avg = arrayAvg(allData.month_sell_avg)
  allData.month_buy_quantity_avg = arrayAvg(allData.month_buy_quantity_avg)
  allData.month_sell_quantity_avg = arrayAvg(allData.month_sell_quantity_avg)
  allData.month_buy_velocity = arrayAvg(allData.month_buy_velocity)
  allData.month_sell_velocity = arrayAvg(allData.month_sell_velocity)
  delete allData.month_buy
  delete allData.month_sell
  delete allData.month_buy_quantity
  delete allData.month_sell_quantity

  allData.year_buy_min = Math.min.apply(null, allData.year_buy)
  allData.year_buy_max = Math.max.apply(null, allData.year_buy)
  allData.year_sell_min = Math.min.apply(null, allData.year_sell)
  allData.year_sell_max = Math.max.apply(null, allData.year_sell)
  allData.year_buy_quantity_min = Math.min.apply(null, allData.year_buy_quantity)
  allData.year_buy_quantity_max = Math.max.apply(null, allData.year_buy_quantity)
  allData.year_sell_quantity_min = Math.min.apply(null, allData.year_sell_quantity)
  allData.year_sell_quantity_max = Math.max.apply(null, allData.year_sell_quantity)
  allData.year_buy_avg = arrayAvg(allData.year_buy_avg)
  allData.year_sell_avg = arrayAvg(allData.year_sell_avg)
  allData.year_buy_quantity_avg = arrayAvg(allData.year_buy_quantity_avg)
  allData.year_sell_quantity_avg = arrayAvg(allData.year_sell_quantity_avg)
  allData.year_buy_velocity = arrayAvg(allData.year_buy_velocity)
  allData.year_sell_velocity = arrayAvg(allData.year_sell_velocity)
  delete allData.year_buy
  delete allData.year_sell
  delete allData.year_buy_quantity
  delete allData.year_sell_quantity

  return allData
}
