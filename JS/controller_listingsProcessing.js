let startTimer = Date.now()

let functions = require('../JS/functions')
const custom = require('silveress_custom')
const dataJson = require('../config/data')

let timer = {}
let breakDate = functions.dateAgo("hours", 2);
let breakDate2 = new Date(breakDate).getTime()
let uncompressedDB = "listings"
let compressedDB = "marketDataArchive"

let averageDaysPerMonth = 30 // yes rounding down from 365/12 = 30.416
let oneDayAgo = functions.dateAgo("hours", 24)
let twoDayAgo = functions.dateAgo("hours", 24 * 2)
let sevenDayAgo = functions.dateAgo("hours", 24 * 7)
let oneMonthAgo = functions.dateAgo("days", averageDaysPerMonth)
let threeMonthAgo = functions.dateAgo("days", 3 * averageDaysPerMonth)
let twelveMonthAgo = functions.dateAgo("days", 12 * averageDaysPerMonth)
let thirteenMonthAgo = functions.dateAgo("days", 13 * averageDaysPerMonth)

let thirteenMonthAgo2 = new Date(thirteenMonthAgo).getTime()

let keys = [
  "sell_listed", "sell_delisted", "sell_sold",
  "buy_listed","buy_delisted","buy_sold",
  "sell_value", "buy_value" ,
  "buy_price_min","sell_price_min","buy_quantity_min", "sell_quantity_min",
  "buy_price_avg","sell_price_avg","buy_quantity_avg", "sell_quantity_avg",
  "buy_price_max","sell_price_max","buy_quantity_max", "sell_quantity_max",
  "sell_delisted_value",
]
let fields = ["buy_price", "sell_price","buy_quantity", "sell_quantity" ]

//controller("testing")
controller(process.argv[2])
async function controller (days) {
  timer.days = days;
  let [db, client] = await functions.connectToDB ();
  timer.connection = (Date.now() - startTimer) / 1000;

  let existingItems = await functions.getExistingItems(db, "allInfo", { marketable: true }, { id: 1 })
  timer.gotAllInfo = (Date.now() - startTimer) / 1000

  let ids = functions.existingItemsToIDArray(existingItems)
  timer.ids = (Date.now() - startTimer) / 1000;

  //ids = [19721]
  if(typeof days === "undefined"){
    await processItems(db, ids)
    timer.processItems = (Date.now() - startTimer) / 1000;

    // change this later to getTime
    await functions.deleteItems (db, compressedDB, { deleteDate: { $lt: new Date().getTime() } })
    timer["deleteItems"+ compressedDB] = (Date.now() - startTimer) / 1000;

    await functions.deleteItems (db, uncompressedDB, { deleteDate: { $lt: new Date(functions.dateAgo("hours", 4)).getTime() } })
    timer["deleteItems"+ uncompressedDB] = (Date.now() - startTimer) / 1000;
  }else{
    await processHours(db, ids)
    timer.processHours = (Date.now() - startTimer) / 1000;

    await processDays(db, ids)
    timer.processDays = (Date.now() - startTimer) / 1000;
  }

  timer.finish = (Date.now() - startTimer) / 1000
  await custom.logToDB(db, dataJson.logDB, 'info', 'controller_listingProcessing', 'success', timer, true)
  client.close()
}

async function processItems (db, ids) {
  let idChunked = functions.chunkArray (ids, 200)

  for(let i=0;i<idChunked.length;i++){
    let results = []
    let promises = idChunked[i].map(async (id) => {
      let itemData = await db.collection(uncompressedDB).find({ itemID: id, deleteDate:{$gt:breakDate2 }}).sort({ iso: 1 }).toArray().catch((err) => { console.log('error', err) })
      let compressed = compressItem(itemData)
      for(let j=0;j<compressed.length;j++){
        results.push(compressed[j])
      }
    })
    await Promise.all(promises)

    let compressedResults = custom.dataToDbArray(results, 25000, 'id')
    await functions.addToDB (db, compressedDB,  compressedResults)
  }
}

function calculateSoldController (tmp, accessor, currentMarketData, lastMarketData, progressionValues, category){
  let totalChanged = currentMarketData[category + "_quantity"] - lastMarketData[category + "_quantity"]
  let cutoffChange = 0
  let cutoffValue
  for (let j = 0; j < progressionValues.length; j++) {
    // before
    if (typeof lastMarketData[category + "_cutoff_qty_before"][progressionValues[j]] === "undefined") { continue }
    // after
    if (typeof currentMarketData[category + "_cutoff_qty_after"][progressionValues[j]] === "undefined") { continue }
    if (currentMarketData[category + "_cutoff_qty_after"][progressionValues[j]] === 0) { continue }

    if(typeof lastMarketData[category + "_cutoff_price_before"] !== "undefined" && typeof currentMarketData[category + "_cutoff_price_after"] !== "undefined"){
      if(lastMarketData[category + "_cutoff_price_before"][progressionValues[j]] !== currentMarketData[category + "_cutoff_price_after"][progressionValues[j]]){continue}
    }

    cutoffValue = progressionValues[j]
    cutoffChange = currentMarketData[category + "_cutoff_qty_after"][progressionValues[j]] - lastMarketData[category + "_cutoff_qty_before"][progressionValues[j]]
    break
  }

  let sold, listed, delisted
  if(typeof cutoffValue === "undefined"){
    sold = 0
    listed = 0
    delisted = 0
  }else{
    [sold, listed, delisted] = functions.calculateSold(totalChanged, cutoffChange)
  }

  tmp[accessor][category + "_listed"] += listed
  tmp[accessor][category + "_delisted"] += delisted
  tmp[accessor][category + "_sold"] += sold
  tmp[accessor][category + "_value"] += (sold * currentMarketData[category + "_price"])

  if(category === "sell"){
    tmp[accessor][category + "_delisted_value"] += (delisted * currentMarketData[category + "_price"])
  }

  return tmp
}

function compressItem (marketData) {
  let tempData = {}

  for (let i = 0; i < marketData.length; i++) {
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
        sell_delisted_value: 0,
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
      tempData[minuteID].deleteDate = new Date(functions.dateAgo("hours", -6)).getTime()
    }

    tempData[minuteID].count += 1
    tempData[minuteID].buy_quantity += marketData[i].buy_quantity
    tempData[minuteID].buy_price += marketData[i].buy_price
    tempData[minuteID].sell_quantity += marketData[i].sell_quantity
    tempData[minuteID].sell_price += marketData[i].sell_price

    if (typeof marketData[i - 1] !== 'undefined') {
      // Offers
      tempData = calculateSoldController(tempData, minuteID, marketData[i], marketData[i - 1], dataJson.cutoffPercentages, "sell")

      // requests
      tempData = calculateSoldController(tempData, minuteID, marketData[i], marketData[i - 1], dataJson.cutoffPercentages, "buy")
    }

    let hourDate = functions.dateAgo("hours", -1, itemDate)
    let hourID = hourDate + '_' + marketData[i].itemID + "_hour"
    tempData =  mergeSmaller(tempData,tempData[minuteID] , undefined, hourID, hourDate, "hour", new Date(functions.dateAgo("days", -7)).getTime(),fields, "hour")
  }

  let tmp = []
  let tempDataKeys = Object.keys(tempData)
  for (let i = 0; i < tempDataKeys.length; i++) {
    if(tempData[tempDataKeys[i]].type === "hour"){
      tempData[tempDataKeys[i]] = functions.minMaxAverage (tempData[tempDataKeys[i]], fields,undefined, false)
    }
    tmp.push(tempData[tempDataKeys[i]])
  }
  return tmp
}

function mergeSmaller(tmp, toMerge, template, accessor, date, type, deleteDate, fields, skip){
  tmp = Object.assign({}, tmp)
  toMerge = Object.assign({}, toMerge)
  if (typeof tmp[accessor] === 'undefined') {
    tmp[accessor] = {
      itemID: toMerge.itemID,
      count: 0,
      buy_quantity: 0,
      buy_price: 0,
      sell_quantity: 0,
      sell_price: 0,

      sell_listed: 0,
      sell_delisted: 0,
      sell_delisted_value: 0,
      sell_sold: 0,
      buy_listed: 0,
      buy_delisted: 0,
      buy_sold: 0,

      sell_value: 0,
      buy_value: 0,
    }
    tmp[accessor].count = 0
    tmp[accessor].id = accessor
    tmp[accessor].date = date
    tmp[accessor].type = type
    if(typeof deleteDate === "number"){
      tmp[accessor].deleteDate = deleteDate
    }

    tmp[accessor].buy_quantity = []
    tmp[accessor].buy_price = []
    tmp[accessor].sell_quantity = []
    tmp[accessor].sell_price = []
  }

  let mergeKeys = Object.keys(toMerge)
  for(let j=0;j<mergeKeys.length;j++){
    if(toMerge.type === skip){continue}
    if(
      mergeKeys[j] === "itemID"
      || mergeKeys[j] === "id"
      || mergeKeys[j] === "date"
      || mergeKeys[j] === "type"
      || mergeKeys[j] === "deleteDate"
    ){
      continue
    }
    if(
      mergeKeys[j] === "buy_quantity"
      || mergeKeys[j] === "buy_price"
      || mergeKeys[j] === "sell_quantity"
      || mergeKeys[j] === "sell_price"
    ){
      if(typeof toMerge[mergeKeys[j]] === "number"){
        tmp[accessor][mergeKeys[j]].push(toMerge[mergeKeys[j]])
      }
      if(typeof toMerge[mergeKeys[j]] === "object"){
        for(let k=0;k<toMerge[mergeKeys[j]].length;k++){
          if(typeof toMerge[mergeKeys[j]][k] === "number"){
            tmp[accessor][mergeKeys[j]].push(toMerge[mergeKeys[j]][k])
          }
        }
      }

      continue
    }

    if(
      mergeKeys[j] === "count"
      || mergeKeys[j] === "sell_listed"
      || mergeKeys[j] === "sell_delisted"
      || mergeKeys[j] === "sell_sold"
      || mergeKeys[j] === "buy_listed"
      || mergeKeys[j] === "buy_delisted"
      || mergeKeys[j] === "buy_sold"
      || mergeKeys[j] === "sell_value"
      || mergeKeys[j] === "buy_value"
      || mergeKeys[j] === "sell_delisted_value"
    ){
      if(typeof toMerge[mergeKeys[j]] === "number"){
        tmp[accessor][mergeKeys[j]] += toMerge[mergeKeys[j]]
        continue
      }
    }
    if(mergeKeys[j].indexOf("_min") !== -1){
      let newKey = mergeKeys[j].replace("_min","")
      tmp[accessor][newKey].push(toMerge[mergeKeys[j]])
      continue
    }
    if(mergeKeys[j].indexOf("_max") !== -1){
      let newKey = mergeKeys[j].replace("_max","")
      tmp[accessor][newKey].push(toMerge[mergeKeys[j]])
      continue
    }
    if(mergeKeys[j].indexOf("_avg") !== -1){
      let newKey = mergeKeys[j].replace("_avg","")
      tmp[accessor][newKey].push(toMerge[mergeKeys[j]])
      //continue
    }

  }
  return tmp
}

async function processHours(db, ids){
  let idChunked = functions.chunkArray (ids, 200)
  for(let i=0;i<idChunked.length;i++){
    let days = []
    let allData = []
    let promises = idChunked[i].map(async (id) => {
      let tmp = {}
      let lastDay = {}
      let itemData = await db.collection(compressedDB).find({ itemID: id, type:"hour" }).sort({ iso: 1 }).toArray().catch((err) => { console.log('error', err) })

      for(let j=0;j<itemData.length;j++){
        let date = functions.dateAgo("days", 0, itemData[j].date, 1)
        let entryID = date + '_' + id + "_day"
        tmp  = mergeSmaller(tmp,itemData[j] , undefined, entryID, date, "day", undefined,fields, "day", false)

        if(itemData[j].date >= oneDayAgo){
          lastDay = mergeSmaller(lastDay,itemData[j] , undefined, "1d", date, "hour", undefined,fields, "day")
        }

        if(itemData[j].date >= twoDayAgo){
          lastDay = mergeSmaller(lastDay,itemData[j] , undefined, "2d", date, "hour", undefined,fields, "day")
        }

        if(itemData[j].date >= sevenDayAgo){
          lastDay = mergeSmaller(lastDay,itemData[j] , undefined, "7d", date, "hour", undefined,fields, "day")
        }
      }

      let itemKeys = Object.keys(tmp)
      for(let j=0;j<itemKeys.length;j++){
        tmp[itemKeys[j]] = functions.minMaxAverage (tmp[itemKeys[j]], fields)
        for(let k=0;k<fields.length;k++){
          delete tmp[itemKeys[j]][fields[k]]
        }
        tmp.date2 = new Date(tmp.date).getTime()
        days.push(tmp[itemKeys[j]])
      }

      let dayKeys = Object.keys(lastDay)
      for(let j=0;j<dayKeys.length;j++){
        let day = dayKeys[j]
        if(typeof lastDay[day] === "undefined"){continue}
        let temp = {
          id:lastDay[day].itemID,
          lastUpdated: new Date().toISOString(),
        }

        lastDay[day] = functions.minMaxAverage (lastDay[day], fields)
        for(let k=0;k<keys.length;k++){
          temp[day+"_"+keys[k]] = lastDay[day][keys[k]]
        }
        allData.push(temp)
      }
    })
    await Promise.all(promises)
    let compressedResults = custom.dataToDbArray(days, 25000, 'id')
    await functions.addToDB (db, compressedDB,  compressedResults)

    let compressedAllInfo = custom.dataToDbArray(allData, 25000, 'id')
    await functions.addToDB (db, "allInfo",  compressedAllInfo)
  }
}

async function processDays(db, ids){
  let idChunked = functions.chunkArray (ids, 200)
  for(let i=0;i<idChunked.length;i++){
    let allData = []
    let promises = idChunked[i].map(async (id) => {
      let lastMonths = {}
      let itemData = await db.collection(compressedDB).find({ itemID: id, type:"day", date2:{$gt:thirteenMonthAgo2 } }).sort({ iso: 1 }).toArray().catch((err) => { console.log('error', err) })

      for(let j=0;j<itemData.length;j++){
        let date = functions.dateAgo("days", 0, itemData[j].date, 1)

        if(itemData[j].date >= oneMonthAgo){
          lastMonths = mergeSmaller(lastMonths,itemData[j] , undefined, "1m", date, "hour", undefined,fields, "none")
        }

        if(itemData[j].date >= threeMonthAgo){
          lastMonths = mergeSmaller(lastMonths,itemData[j] , undefined, "3m", date, "hour", undefined,fields, "none")
        }

        if(itemData[j].date >= twelveMonthAgo){
          lastMonths = mergeSmaller(lastMonths,itemData[j] , undefined, "12m", date, "hour", undefined,fields, "none")
        }
      }

      let monthsKeys = Object.keys(lastMonths)
      for(let j=0;j<monthsKeys.length;j++){
        let day = monthsKeys[j]
        if(typeof lastMonths[day] === "undefined"){continue}
        let temp = {
          id:lastMonths[day].itemID,
          lastUpdated: new Date().toISOString(),
        }

        lastMonths[day] = functions.minMaxAverage (lastMonths[day], fields)
        for(let k=0;k<keys.length;k++){
          temp[day+"_"+keys[k]] = lastMonths[day][keys[k]]
        }
        allData.push(temp)
      }
    })
    await Promise.all(promises)

    let compressedAllInfo = custom.dataToDbArray(allData, 25000, 'id')
    await functions.addToDB (db, "allInfo",  compressedAllInfo)
  }
}