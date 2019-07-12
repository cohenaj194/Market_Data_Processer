let startTimer = Date.now()

let functions = require('../JS/functions')
const custom = require('silveress_custom')
const dataJson = require('../config/data')

let timer = {}
let breakDate = functions.dateAgo("hours", 2);
let uncompressedDB = "listings"
let compressedDB = "listings_compressed"

controller()
async function controller () {
  let [db, client] = await functions.connectToDB ();
  timer.connection = (Date.now() - startTimer) / 1000;

  let existingItems = await functions.getExistingItems(db, "allInfo", { marketable: true }, { id: 1 })
  timer.gotAllInfo = (Date.now() - startTimer) / 1000

  let ids = functions.existingItemsToIDArray(existingItems)
  timer.ids = (Date.now() - startTimer) / 1000;

  await processItems(db, ids,breakDate)
  timer.processItems = (Date.now() - startTimer) / 1000;

  await functions.deleteItems (db, compressedDB, { deleteDate: { $lt: new Date().toISOString() } })
  timer["deleteItems"+ compressedDB] = (Date.now() - startTimer) / 1000;

  await functions.deleteItems (db, uncompressedDB, { iso: { $lt: functions.dateAgo("hours", 4) } })
  timer["deleteItems"+ uncompressedDB] = (Date.now() - startTimer) / 1000;

  timer.finish = (Date.now() - startTimer) / 1000
  await custom.logToDB(db, dataJson.logDB, 'info', 'controller_listingProcessing', 'success', timer, true)
  client.close()
}

async function processItems (db, ids, breakDate) {
  let idChunked = chunkIds (ids, 200)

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

function chunkIds (ids, perChunk){
  if(typeof perChunk !== "number"){return}
  let output = []
  let tmp = []
  for(let i=0;i<ids.length;i++){
    if(tmp.length < perChunk){
      tmp.push(ids[i])
    }else{
      output.push(tmp)
      tmp = [ids[i]]
    }
  }
  if(tmp.length > 0){output.push(tmp)}
  return output
}

function compressItem (marketData) {
  let tempData = {}
  let fields = ["buy_price", "sell_price","buy_quantity", "sell_quantity" ]
  for (let i = 0; i < marketData.length; i++) {
    // reformat to use the indivual timestamps
    let itemDate = marketData[i].lastUpdated

    const template = {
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

    let minuteID = itemDate + '_' + marketData[i].itemID + "_minute"
    if (typeof tempData[minuteID] === 'undefined') {
      tempData[minuteID] = template

      tempData[minuteID].id = minuteID
      tempData[minuteID].date = itemDate
      tempData[minuteID].type = "minute"
      tempData[minuteID].deleteDate = functions.dateAgo("hours", -7)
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

    let hourDate = functions.dateAgo("hours", 0, itemDate)

    let hourID = hourDate + '_' + marketData[i].itemID + "_hour"
    if (typeof tempData[hourID] === 'undefined') {
      tempData[hourID] = template

      tempData[hourID].id = hourID
      tempData[hourID].date = hourDate
      tempData[hourID].type = "hour"
      tempData[hourID].deleteDate = functions.dateAgo("days", -7)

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
      tempData[keys[i]] = functions.minMaxAverage (tempData[keys[i]], fields)
    }
    tmp.push(tempData[keys[i]])
  }
  return tmp
}