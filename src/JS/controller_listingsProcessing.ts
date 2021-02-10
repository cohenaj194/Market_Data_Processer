let startTimer = Date.now()

import { liftDB,  dataToDbArray, getItems } from "../config/db"
import { cutoffPercentages,logDB } from "../config/config"
import { logToDB,dateAgo, calculateSold, chunkArray, minMaxAverage, addToDB } from "./functions";


let timer = {}
let startTime = new Date().getTime()
let oneDayAgo = dateAgo("hours", 24)
let twoDayAgo = dateAgo("hours", 24 * 2)
let sevenDayAgo = dateAgo("hours", 24 * 7)

let month = 30
let oneMonthAgo = dateAgo("days", month)
let threeMonthAgo = dateAgo("days", month * 3)
let twelveMonthAgo = dateAgo("days", month * 12)

let compressedDB = "marketDataArchiveTemp"
let finalDB = "marketDataArchive"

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


interface AllInfo {
  id: number
}

controller(process.argv[2]).then(() => console.log("Complete")).catch((err) => console.log(err));

// .catch((err) => {console.log(err);return []})
async function controller (group: string = "min") {
  let {db, client} = await liftDB ();
  timer["connection"] = (Date.now() - startTimer) / 1000;

  let ids: number[] = await getItems<AllInfo>(db, "allInfo", { marketable: true }, { id: 1 }).then(results => results.map(item => item.id)).catch(err => {console.log(err); return []});
  timer["ids"] = (Date.now() - startTimer) / 1000;

  //ids = [19721,24]

  switch (group) {
    case "min":{
      await processMinToHours(db, ids)
      timer["processMinToHours"] = (Date.now() - startTimer) / 1000;
      timer["processMinToHours" + "Chunks"] = await deleteArchivedData(db, compressedDB, { deleteDate: { $lt: startTime }, type:"minute" }, "id")
      timer["processMinToHours" + "DeleteTime"] = (Date.now() - startTimer) / 1000;
      break
    }
    case "hour":{
      await processHoursToDays(db, ids)
      timer["processHoursToDays"] = (Date.now() - startTimer) / 1000;
      timer["processHoursToDays" + "Chunks"] = await deleteArchivedData(db, compressedDB, { deleteDate: { $lt: startTime }, type:"hour" }, "id")
      timer["processHoursToDays" + "DeleteTime"] = (Date.now() - startTimer) / 1000;
      break
    }

    case "day":{
      await processDaysToMonths(db, ids)
      timer["processDaysToMonths"] = (Date.now() - startTimer) / 1000;
      break
    }
    default: {
      break
    }
  }

  timer["finish"] = (Date.now() - startTimer) / 1000
  await logToDB(db, logDB, 'info', 'controller_listingProcessing', 'success', timer, true)
  await client.close()
}


async function deleteArchivedData(db, collection, find, id){
  let tmp = {_id:0}
  tmp[id] = 1
  // 1 million as js does not like to have more objects than this, OOM
  let items = await db.collection(collection).find(find).limit(1000000).project(tmp).toArray().catch((err) => {console.log(err);return []})
  let deleteChunks = dataToDbDeleteArray (items, 500, "id")
  for (let i = 0; i < deleteChunks.arrays + 1; i++) {
    console.log("deleting",i, deleteChunks.arrays + 1)
    if (deleteChunks[i].length > 0) {
      await db.collection(collection).bulkWrite(deleteChunks[i], { ordered: false }).catch((err) => {console.log(err);return []})
    }
  }
  return deleteChunks.arrays + 1
}

function dataToDbDeleteArray (data, limit, accessor) {
  let tmp = { arrays: 0, 0: [] }
  if (typeof limit === 'undefined') { limit = 25000 }
  if (typeof accessor === 'undefined') { accessor = 'id' }
  for (let j = 0; j < data.length; j++) {
    let temp = {
      deleteOne: {}
    }
    temp.deleteOne["filter"] = {}
    temp.deleteOne["filter"][accessor] = data[j][accessor]

    if (tmp[tmp.arrays].length < limit) {
      tmp[tmp.arrays].push(temp)
    } else {
      tmp.arrays += 1
      tmp[tmp.arrays] = [temp]
    }
  }
  return tmp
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
    [sold, listed, delisted] = calculateSold(totalChanged, cutoffChange)
  }

  tmp[accessor][category + "_listed"] += listed
  tmp[accessor][category + "_delisted"] += delisted
  tmp[accessor][category + "_sold"] += sold
  tmp[accessor][category + "_value"] += (sold * currentMarketData[category + "_price"]) || 0

  if(category === "sell"){
    tmp[accessor][category + "_delisted_value"] += (delisted * currentMarketData[category + "_price"])
  }

  return tmp
}

function compressItem (marketData) {
  let tempData = {}
  for (let i = 0; i < marketData.length; i++) {
    let itemDate = marketData[i].date
    let minuteID = itemDate + '_' + marketData[i].itemID + "_minute"
    if (typeof tempData[minuteID] === 'undefined') {
      tempData[minuteID] = {
        itemID: marketData[i].itemID,
        count: 0,
        buy_count: 0,
        sell_count: 0,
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
    }

    tempData[minuteID].count += 1

    if(marketData[i].buy_quantity){
      tempData[minuteID].buy_count += 1
      tempData[minuteID].buy_quantity += marketData[i].buy_quantity
      tempData[minuteID].buy_price += marketData[i].buy_price
    }
    if(marketData[i].sell_quantity){
      tempData[minuteID].sell_count += 1
      tempData[minuteID].sell_quantity += marketData[i].sell_quantity
      tempData[minuteID].sell_price += marketData[i].sell_price
    }

    if (typeof marketData[i - 1] !== 'undefined') {
      tempData[minuteID].keep = true
      // Offers
      tempData = calculateSoldController(tempData, minuteID, marketData[i], marketData[i - 1], cutoffPercentages, "sell")

      // requests
      tempData = calculateSoldController(tempData, minuteID, marketData[i], marketData[i - 1], cutoffPercentages, "buy")
    }
  }

  let tmp = []
  let tempDataKeys = Object.keys(tempData)
  for (let i = 0; i < tempDataKeys.length; i++) {
    if(tempData[tempDataKeys[i]].keep){
      tmp.push(tempData[tempDataKeys[i]])
    }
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
      buy_count: 0,
      sell_count: 0,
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
    let value = toMerge[mergeKeys[j]]
    // only deal in numbers from ehre on out
    if(isNaN(value) || !isFinite(value) || value === 0){
      continue
    }

    if(
      mergeKeys[j] === "buy_quantity"
      || mergeKeys[j] === "buy_price"
      || mergeKeys[j] === "sell_quantity"
      || mergeKeys[j] === "sell_price"
    ){
      if(mergeKeys[j] === "buy_quantity" || mergeKeys[j] === "buy_price"){
        if(toMerge["buy_quantity"] === 0){ continue }
      }
      if(mergeKeys[j] === "sell_quantity" || mergeKeys[j] === "sell_price"){
        if(toMerge["sell_quantity"] === 0){ continue }
      }

      if(typeof value === "number"){
        tmp[accessor][mergeKeys[j]].push(value)
      }
      if(typeof value=== "object"){
        for(let k=0;k<value.length;k++){
          if(typeof value[k] === "number"){
            tmp[accessor][mergeKeys[j]].push(value[k])
          }
        }
      }

      continue
    }

    if(
      mergeKeys[j] === "count"
        || mergeKeys[j] === "buy_count"
        || mergeKeys[j] === "sell_count"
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
      if(typeof value === "number"){
        tmp[accessor][mergeKeys[j]] += value
        continue
      }
    }
    if(mergeKeys[j].indexOf("_min") !== -1){
      let newKey = mergeKeys[j].replace("_min","")
      tmp[accessor][newKey].push(value)
      continue
    }
    if(mergeKeys[j].indexOf("_max") !== -1){
      let newKey = mergeKeys[j].replace("_max","")
      tmp[accessor][newKey].push(value)
      continue
    }
    if(mergeKeys[j].indexOf("_avg") !== -1){
      let newKey = mergeKeys[j].replace("_avg","")
      tmp[accessor][newKey].push(value)
      //continue
    }

  }
  return tmp
}

function sorter(a, b, field, reverse?){
  if(!reverse){
    if (a[field] < b[field]) {
      return -1;
    }
    if (a[field] > b[field]) {
      return 1;
    }
  }else{
    if (a[field] < b[field]) {
      return 1;
    }
    if (a[field] > b[field]) {
      return -1;
    }
  }
  return 0
}

async function processMinToHours(db, ids){
  let idChunked = chunkArray (ids, 500)
  for(let i=0;i<idChunked.length;i++){
    console.log("processMinToHours", i,idChunked.length)
    let hours = []
    let promises = idChunked[i].map(async (id) => {
      let tmp = {}

      let itemData = await db.collection(compressedDB).find({ itemID: id, type:"minute" }).toArray().catch((err) => {console.log(err);return []})
      itemData = itemData.sort((a,b)=> sorter(a, b, "date"))

      // the data now has to be
      itemData = compressItem (itemData)
      for(let j=0;j<itemData.length;j++){
        let hourDate = dateAgo("hours", 0, itemData[j].date)
        let hourID = hourDate + '_' + itemData[j].itemID + "_hour"
        tmp = mergeSmaller(tmp,itemData[j] , undefined, hourID, hourDate, "hour", new Date(dateAgo("days", -8)).getTime(),fields, "hour")
      }

      let itemKeys = Object.keys(tmp)
      for(let j=0;j<itemKeys.length;j++){
        tmp[itemKeys[j]] = minMaxAverage (tmp[itemKeys[j]], fields)
        for(let k=0;k<fields.length;k++){
          delete tmp[itemKeys[j]][fields[k]]
        }
        hours.push(tmp[itemKeys[j]])
      }
      
    })
    await Promise.all(promises)

    await addToDB (db, compressedDB,  dataToDbArray(hours, 25000, 'id'))
  }
}

async function processHoursToDays(db, ids){
  let idChunked = chunkArray (ids, 500)
  let totals = {}
  for(let i=0;i<idChunked.length;i++){
    console.log("processHoursToDays", i,idChunked.length)
    let days = []
    let allData = []
    let promises = idChunked[i].map(async (id) => {
      let tmp = {}
      let lastDay = {}
      let itemData = await db.collection(compressedDB).find({ itemID: id, type:"hour" }).toArray().catch((err) => {console.log(err);return []})
      itemData = itemData.sort((a,b)=> sorter(a, b, "date"))

      for(let j=0;j<itemData.length;j++){
        let date = dateAgo("days", 0, itemData[j].date, 1)
        let entryID = date + '_' + id + "_day"
        tmp  = mergeSmaller(tmp,itemData[j] , undefined, entryID, date, "day", undefined,fields, "day")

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
        tmp[itemKeys[j]] = minMaxAverage (tmp[itemKeys[j]], fields)
        for(let k=0;k<fields.length;k++){
          delete tmp[itemKeys[j]][fields[k]]
        }
        days.push(tmp[itemKeys[j]])
      }

      let dayKeys = Object.keys(lastDay)
      for(let j=0;j<dayKeys.length;j++){
        let day = dayKeys[j]
        if(typeof lastDay[day] === "undefined"){continue}
        let temp = {
          id:lastDay[day].itemID,
          lastUpdate: new Date().toISOString(),
        }

        lastDay[day] = minMaxAverage (lastDay[day], fields)
        for(let k=0;k<keys.length;k++){
          temp[day+"_"+keys[k]] = lastDay[day][keys[k]]
        }
        allData.push(temp)
      }
    })
    await Promise.all(promises)

    await addToDB (db, finalDB,  dataToDbArray(days, 25000, 'id'))
    await addToDB (db, "allInfo",  dataToDbArray(allData, 25000, 'id'))

    totals = processTotals(totals, days)
  }
  let totalsArray = []
  let itemKeys = Object.keys(totals)
  for(let i=0;i<itemKeys.length;i++){
    totalsArray.push(totals[itemKeys[i]])
  }
  await addToDB (db, "marketTotals",  dataToDbArray(totalsArray, 25000, 'date'))
}

async function processDaysToMonths(db, ids){
  let idChunked = chunkArray (ids, 500)
  for(let i=0;i<idChunked.length;i++){
    console.log("processDaysToMonths", i,idChunked.length)
    let allData = []
    let promises = idChunked[i].map(async (id) => {
      let lastDay = {}
      let itemData = await db.collection(finalDB).find({ itemID: id, type:"day", date:{$gte: twelveMonthAgo}  }).toArray().catch((err) => { console.log('error', err) })
      itemData = itemData.sort((a,b)=> sorter(a, b, "date"))

      for(let j=0;j<itemData.length;j++){
        let date = dateAgo("days", 0, itemData[j].date, 1)

        if(itemData[j].date >= oneMonthAgo){
          lastDay = mergeSmaller(lastDay,itemData[j] , undefined, "1m", date, "hour", undefined,fields, "none")
        }

        if(itemData[j].date >= threeMonthAgo){
          lastDay = mergeSmaller(lastDay,itemData[j] , undefined, "3m", date, "hour", undefined,fields, "none")
        }

        if(itemData[j].date >= twelveMonthAgo){
          lastDay = mergeSmaller(lastDay,itemData[j] , undefined, "12m", date, "hour", undefined,fields, "none")
        }
      }

      let dayKeys = Object.keys(lastDay)
      for(let j=0;j<dayKeys.length;j++){
        let day = dayKeys[j]
        if(typeof lastDay[day] === "undefined"){continue}
        let temp = {
          id:lastDay[day].itemID,
          lastUpdate: new Date().toISOString(),
        }

        lastDay[day] = minMaxAverage (lastDay[day], fields)
        for(let k=0;k<keys.length;k++){
          temp[day+"_"+keys[k]] = lastDay[day][keys[k]]
        }
        allData.push(temp)
      }
    })
    await Promise.all(promises)

    await addToDB (db, "allInfo",  dataToDbArray(allData, 25000, 'id'))
  }
}

function processTotals(totals, days){
  for(let i=0;i<days.length;i++){
    if(days[i].type !== "day"){continue}
    let date = days[i].date
    if(typeof totals[date] === "undefined"){
      totals[date] = {
        date: date,
        count : 0,
        sell_sold: 0,
        buy_sold: 0,
        sell_value: 0,
        buy_value: 0,
        sell_listed: 0,
        buy_listed: 0,
        sell_delisted: 0,
        buy_delisted: 0,
        sell_delisted_value: 0,
      }
    }

    totals[date].count += 1
    totals[date].sell_sold += days[i].sell_sold
    totals[date].buy_sold += days[i].buy_sold
    totals[date].sell_value += days[i].sell_value
    totals[date].buy_value += days[i].buy_value
    totals[date].sell_listed += days[i].sell_listed
    totals[date].buy_listed += days[i].buy_listed
    totals[date].sell_delisted += days[i].sell_delisted
    totals[date].buy_delisted += days[i].buy_delisted
    totals[date].sell_delisted_value += days[i].sell_delisted_value
  }
  return totals
}