let startTimer = Date.now()

let functions = require('../JS/functions')
const custom = require('silveress_custom')
const dataJson = require('../config/data')

let timer = {}
let breakDate = functions.dateAgo("hours", 2);
let uncompressedDB = "listings"
let compressedDB = "marketDataArchive"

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
    await processItems(db, ids,breakDate)
    timer.processItems = (Date.now() - startTimer) / 1000;

    await functions.deleteItems (db, compressedDB, { deleteDate: { $lt: new Date().toISOString() } })
    timer["deleteItems"+ compressedDB] = (Date.now() - startTimer) / 1000;

    await functions.deleteItems (db, uncompressedDB, { iso: { $lt: functions.dateAgo("hours", 4) } })
    timer["deleteItems"+ uncompressedDB] = (Date.now() - startTimer) / 1000;
  }else{
    await processDays(db, ids)
    timer.processDays = (Date.now() - startTimer) / 1000;
  }

  timer.finish = (Date.now() - startTimer) / 1000
  await custom.logToDB(db, dataJson.logDB, 'info', 'controller_listingProcessing', 'success', timer, true)
  client.close()
}

async function processItems (db, ids, breakDate) {
  let idChunked = functions.chunkArray (ids, 200)

  for(let i=0;i<idChunked.length;i++){
    let results = []
    let promises = idChunked[i].map(async (id) => {
      let itemData = await db.collection(uncompressedDB).find({ itemID: id, iso:{$gt:breakDate} }).sort({ iso: 1 }).toArray().catch((err) => { console.log('error', err) })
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
  for (let j = 0; j < progressionValues.length; j++) {
    if (currentMarketData[category + "_cutoff_qty_after"][progressionValues[j]] === 0) { continue }
    cutoffChange = currentMarketData[category + "_cutoff_qty_after"][progressionValues[j]] - lastMarketData[category + "_cutoff_qty_before"][progressionValues[j]]
    break
  }

  let [sold, listed, delisted] = functions.calculateSold(totalChanged, cutoffChange)
  tmp[accessor][category + "_listed"] += listed
  tmp[accessor][category + "_delisted"] += delisted
  tmp[accessor][category + "_sold"] += sold
  tmp[accessor][category + "_value"] += (sold * currentMarketData[category + "_price"])

  return tmp
}

function compressItem (marketData) {
  let tempData = {}
  let fields = ["buy_price", "sell_price","buy_quantity", "sell_quantity" ]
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
      tempData[minuteID].deleteDate = functions.dateAgo("hours", -6)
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
    tempData =  mergeSmaller(tempData,tempData[minuteID] , undefined, hourID, hourDate, "hour", functions.dateAgo("days", -7),fields, "hour")
  }

  let tmp = []
  let keys = Object.keys(tempData)
  for (let i = 0; i < keys.length; i++) {
    if(tempData[keys[i]].type === "hour"){
      tempData[keys[i]] = functions.minMaxAverage (tempData[keys[i]], fields,undefined, false)
    }
    tmp.push(tempData[keys[i]])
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
    if(typeof deleteDate === "string"){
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
    ){
      if(typeof toMerge[mergeKeys[j]] === "number"){
        tmp[accessor][mergeKeys[j]] += toMerge[mergeKeys[j]]
      }
    }
  }
  return tmp
}

async function processDays(db, ids){
  let idChunked = functions.chunkArray (ids, 200)
  let fields = ["buy_price", "sell_price","buy_quantity", "sell_quantity" ]
  let oneDayAgo = functions.dateAgo("hours", 23)
  let twoDayAgo = functions.dateAgo("hours", 47)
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
          lastDay = mergeSmaller(lastDay,itemData[j] , undefined, "today", date, "hour", undefined,fields, "day")
        }

        if(itemData[j].date >= twoDayAgo && oneDayAgo > itemData[j].date){
          lastDay = mergeSmaller(lastDay,itemData[j] , undefined, "yesterday", date, "hour", undefined,fields, "day")
        }
      }

      let itemKeys = Object.keys(tmp)
      for(let j=0;j<itemKeys.length;j++){
        tmp[itemKeys[j]] = functions.minMaxAverage (tmp[itemKeys[j]], fields)
        for(let k=0;k<fields.length;k++){
          delete tmp[itemKeys[j]][fields[k]]
        }
        days.push(tmp[itemKeys[j]])
      }

      let dayKeys = Object.keys(lastDay)
      let keys = ["sell_listed", "sell_delisted", "sell_sold", "buy_listed","buy_delisted","buy_sold", "sell_value", "buy_value" , "buy_price_avg","sell_price_avg","buy_quantity_avg", "sell_quantity_avg"]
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