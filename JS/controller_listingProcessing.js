let startTimer = Date.now()

let functions = require('../JS/functions')
const custom = require('silveress_custom')
const dataJson = require('../config/data')

let timer = {}
let breakDate = dateAgo("hours", 2);
let compressedDB = "listings_compressed"

controller()
async function controller () {
  let [db, client] = await functions.connectToDB ();
  timer.connection = (Date.now() - startTimer) / 1000;

  let existingItems = await functions.getExistingItems(db, "allInfo", { marketable: true }, { id: 1 })
  timer.gotAllInfo = (Date.now() - startTimer) / 1000

  let ids = getIDs(existingItems)
  timer.ids = (Date.now() - startTimer) / 1000;

  let results = await processItems(db, ids,breakDate)
  timer.results = (Date.now() - startTimer) / 1000;

  let compressedResults = custom.dataToDbArray(results, 25000, 'id')
  timer.compressedResults = (Date.now() - startTimer) / 1000;

  await functions.addToDB (db, compressedDB,  compressedResults)
  timer.addToDB = (Date.now() - startTimer) / 1000;

  await deleteItems (db, compressedDB, { deleteDate: { $lt: new Date().toISOString() } })
  timer.deleteItems = (Date.now() - startTimer) / 1000;

  timer.finish = (Date.now() - startTimer) / 1000
  await custom.logToDB(db, dataJson.logDB, 'info', 'controller_listingProcessing', 'success', timer, true)
  client.close()
}

function getIDs (existingItems){
  let idsStr = Object.keys(existingItems)
  let ids = []
  for(let i=0;i<idsStr.length;i++){
    ids.push(idsStr[i]-0)
  }
  return ids.sort()
}

async function processItems (db, ids, breakDate) {
  let results = []
  let promises = ids.map(async (id) => {
    let itemData = await db.collection('listings').find({ itemID: id, iso:{$gt:breakDate} }).sort({ iso: 1 }).toArray().catch((err) => { console.log('error', err) })
    return compressItem(itemData)
  })

  await Promise.all(promises).then((result)=>{
    for(let i=0;i<result.length;i++){
      for(let j=0;j<result[i].length;j++){
        results.push(result[i][j])
      }
    }
  })
  return results
}

function dateAgo(type, quantity){
  let date = new Date()
  if(typeof type !== "string"){return date.toISOString()}

  switch(type){
    case "minutes":{
      date.setMinutes(date.getMinutes() - quantity)
      date.setUTCSeconds(0, 0)
      break
    }
    case "hours":{
      date.setHours(date.getHours() - quantity)
      date.setUTCMinutes(0, 0, 0)
      break
    }
    case "days":{
      date.setDate(date.getDate() - quantity)
      date.setUTCHours(0, 0, 0, 0)
      break
    }
    default:{}
  }

  return date.toISOString()
}

function compressItem (marketData) {
  let tempData = {}
  let fields = ["buy_price", "sell_price","buy_quantity", "sell_quantity" ]
  for (let i = 0; i < marketData.length; i++) {
    // reformat to use the indivual timestamps
    let itemDate = marketData[i].lastUpdated

    let minuteID = itemDate + '_' + marketData[i].itemID + "_minute"
    if (typeof tempData[minuteID] === 'undefined') {
      tempData[minuteID] = {
        itemID: marketData[i].itemID,
        count: 0,
        buy_quantity: 0,
        buy_price: 0,
        sell_quantity: 0,
        sell_price: 0,

        sell_listed: 0,
        sell_delisted: 0,
        sell_sold: 0,
        buy_listed: 0,
        buy_delisted: 0,
        buy_sold: 0,

        sell_value: 0,
        buy_value: 0,
      }

      tempData[minuteID].id = minuteID
      tempData[minuteID].date = itemDate
      tempData[minuteID].type = "minute"
      tempData[minuteID].deleteDate = dateAgo("hours", -7)
    }

    tempData[minuteID].count += 1
    tempData[minuteID].buy_quantity += marketData[i].buy_quantity
    tempData[minuteID].buy_price += marketData[i].buy_price
    tempData[minuteID].sell_quantity += marketData[i].sell_quantity
    tempData[minuteID].sell_price += marketData[i].sell_price

    if (typeof marketData[i - 1] !== 'undefined') {
      // set basic vars here
      let progressionValues = dataJson.cutoffPercentages
      let listed
      let delisted
      let sold

      // Offers
      let totalChangedSell = marketData[i].sell_quantity - marketData[i - 1].sell_quantity
      let cutoffChangeSell = 0
      for (let j = 0; j < progressionValues.length; j++) {
        if (marketData[i].sell_cutoff_qty_after[progressionValues[j]] === 0) { continue }
        cutoffChangeSell = marketData[i].sell_cutoff_qty_after[progressionValues[j]] - marketData[i - 1].sell_cutoff_qty_before[progressionValues[j]]
        break
      }

      [sold, listed, delisted] = functions.calculateSold(totalChangedSell, cutoffChangeSell)

      tempData[minuteID].sell_listed += listed
      tempData[minuteID].sell_delisted += delisted
      tempData[minuteID].sell_sold += sold
      tempData[minuteID].sell_value += (sold * marketData[i].sell_price)

      // requests
      let totalChangedBuy = marketData[i].buy_quantity - marketData[i - 1].buy_quantity
      let cutoffChangeBuy = 0
      for (let j = 0; j < progressionValues.length; j++) {
        if (marketData[i].buy_cutoff_qty_after[progressionValues[j]] === 0) { continue }
        cutoffChangeBuy = marketData[i].buy_cutoff_qty_after[progressionValues[j]] - marketData[i - 1].buy_cutoff_qty_before[progressionValues[j]]
        break
      }
      [sold, listed, delisted] = functions.calculateSold(totalChangedBuy, cutoffChangeBuy)

      tempData[minuteID].buy_listed += listed
      tempData[minuteID].buy_delisted += delisted
      tempData[minuteID].buy_sold += sold
      tempData[minuteID].buy_value += (sold * marketData[i].buy_price)
    }

    let hourDate = new Date(itemDate)
    hourDate.setUTCMinutes(0, 0, 0)
    hourDate = hourDate.toISOString()

    let hourID = hourDate + '_' + marketData[i].itemID + "_hour"
    if (typeof tempData[hourID] === 'undefined') {
      tempData[hourID] = {
        itemID: marketData[i].itemID,
        count: 0,
        buy_quantity: 0,
        buy_price: 0,
        sell_quantity: 0,
        sell_price: 0,

        sell_listed: 0,
        sell_delisted: 0,
        sell_sold: 0,
        buy_listed: 0,
        buy_delisted: 0,
        buy_sold: 0,

        sell_value: 0,
        buy_value: 0,
      }

      tempData[hourID].id = hourID
      tempData[hourID].date = hourDate
      tempData[hourID].type = "hour"
      tempData[hourID].deleteDate = dateAgo("days", -7)

      tempData[hourID].buy_quantity = []
      tempData[hourID].buy_price = []
      tempData[hourID].sell_quantity = []
      tempData[hourID].sell_price = []
    }

    let minuteKeys = Object.keys(tempData[minuteID])
    for(let j=0;j<minuteKeys.length;j++){
      if(tempData[minuteID].type === "hour"){continue}
      if(
        minuteKeys[j] === "itemID"
        || minuteKeys[j] === "id"
        || minuteKeys[j] === "date"
        || minuteKeys[j] === "type"
        || minuteKeys[j] === "deleteDate"
      ){
        continue
      }

      if(
        minuteKeys[j] === "buy_quantity"
        || minuteKeys[j] === "buy_price"
        || minuteKeys[j] === "sell_quantity"
        || minuteKeys[j] === "sell_price"
      ){
        if(typeof tempData[minuteID][minuteKeys[j]] === "number"){
          tempData[hourID][minuteKeys[j]].push(tempData[minuteID][minuteKeys[j]])
        }
        continue
      }

      if(
        minuteKeys[j] === "count"
        || minuteKeys[j] === "sell_listed"
        || minuteKeys[j] === "sell_delisted"
        || minuteKeys[j] === "sell_sold"
        || minuteKeys[j] === "buy_listed"
        || minuteKeys[j] === "buy_delisted"
        || minuteKeys[j] === "buy_sold"
        || minuteKeys[j] === "sell_value"
        || minuteKeys[j] === "buy_value"
      ){
        if(typeof tempData[minuteID][minuteKeys[j]] === "number"){
          tempData[hourID][minuteKeys[j]] += tempData[minuteID][minuteKeys[j]]
        }
      }
    }
  }

  let tmp = []
  let keys = Object.keys(tempData)
  for (let i = 0; i < keys.length; i++) {

    if(tempData[keys[i]].type === "hour"){
      tempData[keys[i]] = minMaxAverage (tempData[keys[i]], fields)
    }
    tmp.push(tempData[keys[i]])
  }
  return tmp
}

function arrayAvg (arr) {
  return arr.reduce((a, b) => a + b, 0) / arr.length
}

function getSD (data, m) {
  return Math.sqrt(data.reduce(function (sq, n) {
    return sq + Math.pow(n - m, 2)
  }, 0) / (data.length - 1))
}

function minMaxAverage (allData, fields) {
  for(let i=0;i<fields.length;i++){
    if(typeof allData[fields[i]] === "undefined"){continue}
    allData[fields[i]+ "_min"] = Math.min(...allData[fields[i]])
    allData[fields[i]+ "_max"] = Math.max(...allData[fields[i]])
    allData[fields[i]+ "_avg"] = arrayAvg(allData[fields[i]])
    allData[fields[i]+ "_stdev"] = getSD(allData[fields[i]], allData[fields[i]+ "_avg"])

    allData[fields[i]+ "_min"] = Math.round(allData[fields[i]+ "_min"])
    allData[fields[i]+ "_max"] = Math.round(allData[fields[i]+ "_max"])
    allData[fields[i]+ "_avg"] = Math.round(allData[fields[i]+ "_avg"])
    allData[fields[i]+ "_stdev"] = Math.round(allData[fields[i]+ "_stdev"]*100)/100
    delete allData[fields[i]]
  }
  return allData
}

async function deleteItems (db, collection, deletionQuery) {
  await db.collection(collection).deleteMany(deletionQuery).catch((err) => { console.log('error', err) })
}