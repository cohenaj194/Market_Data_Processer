import {logging, chunkArray} from "./functions"
import { liftDB, addItemBulk, dataToDbArray  } from "../config/db"
import {cutoffPercentages} from "../config/config";
import Proxy from "../classes/Proxy"
const proxy = new Proxy()

mainFunction(
  process.argv[3],
  process.argv[4],
  process.argv[5],
  process.argv[6],
  process.argv[2],
  process.argv[7],
).then(() => console.log("Complete")).catch((err) => console.log(err))

async function mainFunction(baseURL, controller, collection, perQuery, patch, accessor){
  let startTimer = Date.now()
  let timer = {}
  let requests = { requests: { count: 0, times: {} } }
  //let ids, results, allInfo

  timer["patch"] = patch
  timer["controller"] = controller

  let {db, client} = await liftDB()
  timer["connection"] = (Date.now() - startTimer) / 1000;

  let existing = await getExistingIDs(db, patch, collection);
  timer["existing"] = (Date.now() - startTimer) / 1000;

  let ids = await getIDs (baseURL, existing);
  timer["ids"] = (Date.now() - startTimer) / 1000;

  let idStr = getIDStrings (ids, perQuery);
  timer["idStr"] = (Date.now() - startTimer) / 1000;

  let existingItems
  if(controller === "controller_listings"){
    existingItems = await getExistingItems(db, 'allInfo', { marketable: true }, { id: 1, month_sell_max: 1, month_sell_avg: 1, week_sell_avg: 1, buy_price: 1, sell_price: 1, buy_cutoff_price: 1, sell_cutoff_price: 1 })
  }

  let [results, allInfo] = await getDetailsController (idStr, baseURL, controller, existingItems);
  timer["results"] = (Date.now() - startTimer) / 1000;

  // deleteDate
  if(controller === "controller_listings"){
    for(let i=0;i<results.length;i++){
      results[i].deleteDate = new Date(results[i].iso).getTime()
    }
  }

  let dbArray = dataToDbArray(results,25000, accessor, { firstAdded: new Date().toISOString() });
  timer["dbArray"] = (Date.now() - startTimer) / 1000;

  await addItemBulk(db, collection,  dbArray);

  if(allInfo.length >0){
    // for allInfo if it is filled
    let allInfoArray = dataToDbArray(allInfo,25000, "id", { firstAdded: new Date().toISOString() });
    timer["allInfoArray"] = (Date.now() - startTimer) / 1000;
    await addItemBulk (db, "allInfo",  allInfoArray);
  }

  timer["addToDB"] = (Date.now() - startTimer) / 1000;
  timer["finish"] = (Date.now() - startTimer) / 1000;

  await logging(db, controller, timer, requests);

  await client.close()
}

export async function getExistingIDs(db, patch, collection, find = {}){
  let existing = {}
  if (patch !== 'true') {
    let idsDB0 = await db.collection(collection).find(find).project({ id: 1 }).toArray().catch(err => {console.log(err); return []})
    for (let i = 0; i < idsDB0.length; i++) { existing[idsDB0[i].id] = true }
  }
  return existing
}

export async function getIDs ( baseURL, existing= {}):Promise<Array<number>> {
  let initial = await proxy.get(baseURL).catch(err => console.log(err))
  if (typeof initial === 'undefined' || initial.status !== 200 || typeof initial.data === 'undefined' || typeof initial.data.text !== 'undefined') { return [] }

  let ids = initial.data
  let tmp = []
  for (let i = 0; i < ids.length; i++) {
    if (existing[ids[i]] !== true) {
      tmp.push(ids[i])
    }
  }
  return tmp
}

export function getIDStrings (ids, length = 200){
  if(typeof ids === "undefined"){return []}
  let idsStr = []
  let tmp = []
  for (let i = 0; i < ids.length; i++) {
    if (tmp.length < length) {
      tmp.push(ids[i])
    } else {
      idsStr.push(tmp.join(','))
      tmp = [ids[i]]
    }
  }
  if (tmp.length > 0) {
    idsStr.push(tmp.join(','))
  }
  return idsStr
}

export async function getExistingItems(db, collection, filter, project, field ="id"){
  let existingItemsRaw = await db.collection(collection).find(filter).project(project).toArray().catch((err) => { console.log('error', err) })
  let existingItems = {}
  for (let i = 0; i < existingItemsRaw.length; i++) {
    existingItems[existingItemsRaw[i][field]] = existingItemsRaw[i]
  }
  return existingItems
}



export async function getDetailsController (idsStrs: string[], baseURL:string, controller:string, existingItems) {
  //idsStr = ["19721"]
  let details = []
  let allInfo = []

  // function to process tehr esults, hense the name
  const processResults = (result) =>{
    for (let j = 0; j < result.length; j++) {
      let time = new Date().toISOString()
      if (controller === "controller_listings") {
        let [tmp, marketData] = processRawDataForAllData(result[j], existingItems)
        allInfo.push(tmp)
        result[j] = marketData
      }
      result[j]["lastUpdate"] = time
      details.push(result[j])
    }
  }

  // if not then batch it inhouse
  let chunked = chunkArray (idsStrs, 50)
  for(let i=0;i<chunked.length;i++){
    let promises = idsStrs.map(async (idStr) => {
      await getDetails(idStr, baseURL)
          .then((result) => {processResults(result)})
          .catch((err) => {console.log(err)});
    })
    await Promise.all(promises)
  }
  //}

  return [details, allInfo]
}

export async function getDetails (idStr:string, baseURL:string):Promise<Array<object>> {
  let initial = await proxy.get(`${baseURL}?ids=${idStr}`).catch(err => console.log(err))

  if (typeof initial === 'undefined' || initial.status !== 200 || typeof initial.data === 'undefined' || typeof initial.data.text !== 'undefined') {
    return []
  }

  return initial.data
}

export function processRawDataForAllData (dataRaw, existingItems) {
  let tmp = {}
  tmp["id"] = dataRaw.id
  tmp["marketable"] = true
  tmp["AccountBound"] = false
  tmp["lastUpdate"] = new Date().toISOString()

  let progressionValues = cutoffPercentages.map(number => parseFloat(number))
  let ownData = [existingItems[tmp["id"]]]

  let example = [{ buy_cutoff_price: {}, sell_cutoff_price: {} }]
  for (let l = 0; l < progressionValues.length; l++) {
    example[0].buy_cutoff_price[progressionValues[l]] = 0
    example[0].sell_cutoff_price[progressionValues[l]] = 0
  }

  if (typeof ownData[0] === 'undefined') { ownData = example }

  // regular vars
  tmp["buy_quantity"] = 0
  tmp["buy_price"] = 0
  tmp["buy_listings"] = 0
  tmp["sell_quantity"] = 0
  tmp["sell_price"] = 0
  tmp["sell_listings"] = 0

  // for cutoff
  // using current price
  tmp["buy_cutoff_price_before"] = {}
  tmp["buy_cutoff_qty_before"] = {}

  // using last price data
  tmp["buy_cutoff_price_after"] = ownData[0].buy_cutoff_price || example[0].buy_cutoff_price
  tmp["buy_cutoff_qty_after"] = {}

  // using current price
  tmp["sell_cutoff_price_before"] = {}
  tmp["sell_cutoff_qty_before"] = {}

  // using last price data
  tmp["sell_cutoff_price_after"] = ownData[0].sell_cutoff_price || example[0].sell_cutoff_price
  tmp["sell_cutoff_qty_after"] = {}

  // get snatchIt
  if (typeof dataRaw.sells[1] !== 'undefined') {
    tmp["snatchIt"] = {
      buy: dataRaw.sells[0].unit_price,
      sell: dataRaw.sells[1].unit_price,
      quantity: dataRaw.sells[0].quantity
    }
  }

  let snipeItTmpArray = []
  let snipeItQuantityTemp = 0
  let snipeItValueTemp = 0

  for (let k = 0; k < dataRaw.sells.length; k++) {
    let progression:number = k / dataRaw.sells.length
    for (let l = 0; l < progressionValues.length; l++) {
      // Before =  the current one
      // after is based on last runs prices

      // create teh before qty element
      if (typeof tmp["sell_cutoff_qty_before"][progressionValues[l]] === 'undefined') {tmp["sell_cutoff_qty_before"][progressionValues[l]] = 0}

      // create teh after qty element
      if (typeof tmp["sell_cutoff_qty_after"][progressionValues[l]] === 'undefined') {tmp["sell_cutoff_qty_after"][progressionValues[l]] = 0}

      // use progression to get the before values
      if (progression <= progressionValues[l]) {
        // price cutoff for teh next run
        tmp["sell_cutoff_price_before"][progressionValues[l]] = dataRaw.sells[k].unit_price

        // uses current price to do the current breakdown
        tmp["sell_cutoff_qty_before"][progressionValues[l]] += dataRaw.sells[k].quantity
      }

      ///*
      if (dataRaw.sells[k].unit_price <= tmp["sell_cutoff_price_after"][progressionValues[l]]) {
        // uses previous price to do the current breakdown
        tmp["sell_cutoff_qty_after"][progressionValues[l]] += dataRaw.sells[k].quantity
      }

      //*/
    }

    tmp["sell_quantity"] += dataRaw.sells[k].quantity
    tmp["sell_listings"] += dataRaw.sells[k].listings

    snipeItQuantityTemp += dataRaw.sells[k].quantity
    snipeItValueTemp += dataRaw.sells[k].quantity * dataRaw.sells[k].unit_price

    let temp = {}
    temp["buyMin"] = dataRaw.sells[0].unit_price
    temp["buyMax"] = dataRaw.sells[k].unit_price
    temp["quantity"] = snipeItQuantityTemp
    temp["avgBuyPrice"] = snipeItValueTemp / snipeItQuantityTemp
    temp["sellPrice"] = dataRaw.sells[k].unit_price

    temp["profit"] = ((temp["sellPrice"] * 0.85) * temp["quantity"]) - snipeItValueTemp
    temp["sorting"] = temp["profit"] / Math.pow(temp["quantity"], 2)
    snipeItTmpArray.push(temp)
  }
  //console.log(snipeItTmpArray)
  /*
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
*/
  snipeItTmpArray = snipeItTmpArray.sort((a, b) => sorter(a['sorting'], b['sorting'], false))
//console.log(snipeItTmpArray)
  if (snipeItTmpArray.length > 0) {
    delete snipeItTmpArray[0].profit
    delete snipeItTmpArray[0].sorting
    tmp["snipeIt"] = snipeItTmpArray[0]
  } else {
    tmp["snipeIt"] = {}
  }

  for (let k = 0; k < dataRaw.buys.length; k++) {
    tmp["buy_quantity"] += dataRaw.buys[k].quantity
    tmp["buy_listings"] += dataRaw.buys[k].listings

    let progression = k / dataRaw.sells.length
    for (let l = 0; l < progressionValues.length; l++) {
      // Before =  the current one
      // after is based on last runs prices

      // create teh before qty element
      if (typeof tmp["buy_cutoff_qty_before"][progressionValues[l]] === 'undefined') {tmp["buy_cutoff_qty_before"][progressionValues[l]] = 0}

      // create teh after qty element
      if (typeof tmp["buy_cutoff_qty_after"][progressionValues[l]] === 'undefined') {tmp["buy_cutoff_qty_after"][progressionValues[l]] = 0}

      if (progression <= progressionValues[l]) {
        // price cutoff for teh next run
        tmp["buy_cutoff_price_before"][progressionValues[l]] = dataRaw.buys[k].unit_price

        // uses current price to do the current breakdown
        tmp["buy_cutoff_qty_before"][progressionValues[l]] += dataRaw.buys[k].quantity
      }

      if (dataRaw.buys[k].unit_price >= tmp["buy_cutoff_price_after"][progressionValues[l]]) {
        // uses previous price to do the current breakdown
        tmp["buy_cutoff_qty_after"][progressionValues[l]] += dataRaw.buys[k].quantity
      }
    }
  }

  if (dataRaw.sells.length > 0) {
    tmp["sell_price"] = dataRaw.sells[0].unit_price
  }
  if (dataRaw.buys.length > 0) {
    tmp["buy_price"] = dataRaw.buys[0].unit_price
  }

  let marketData = processMarketData(tmp)

  tmp["buy_cutoff_price"] = tmp["buy_cutoff_price_before"]
  tmp["sell_cutoff_price"] = tmp["sell_cutoff_price_before"]

  tmp["profit"] = ((tmp["sell_price"] * 0.85) - tmp["buy_price"]) || 0

  let roi = ((tmp["profit"]/tmp["buy_price"])*10000).toFixed(3)
  tmp["roi"] = parseInt(roi,10)/10000 || 0
  tmp["profit"] = tmp["profit"].toFixed(0) -0 || 0

  // if there are no listings then dont return these values to all data
  if(dataRaw.sells.length === 0){
    delete tmp["sell_quantity"]
    delete tmp["sell_price"]
    delete tmp["roi"]
    delete tmp["profit"]
  }
  if(dataRaw.buys.length === 0){
    delete tmp["buy_quantity"]
    delete tmp["buy_price"]
    delete tmp["roi"]
    delete tmp["profit"]
  }

  delete tmp["buy_cutoff_price_before"]
  delete tmp["buy_cutoff_qty_before"]
  delete tmp["buy_cutoff_price_after"]
  delete tmp["buy_cutoff_qty_after"]
  delete tmp["sell_cutoff_price_before"]
  delete tmp["sell_cutoff_qty_before"]
  delete tmp["sell_cutoff_price_after"]
  delete tmp["sell_cutoff_qty_after"]

  return [tmp, marketData ]
}

function sorter (a, b, reverse) {
  if (reverse) {
    if (a < b) { return 1 }
    if (a > b) { return -1 }
  } else {
    if (a < b) { return -1 }
    if (a > b) { return 1 }
  }
  return 0
}

export function processMarketData (tmp) {
  let marketDataTmp = {}
  marketDataTmp["id"] = tmp.lastUpdate + '_' + tmp.id
  marketDataTmp["iso"] = tmp.lastUpdate
  marketDataTmp["itemID"] = tmp.id

  if(tmp.buy_quantity > 0){
    marketDataTmp["buy_quantity"] = tmp.buy_quantity
    marketDataTmp["buy_price"] = tmp.buy_price
    marketDataTmp["buy_listings"] = tmp.buy_listings
  }

  if(tmp.sell_quantity > 0){
    marketDataTmp["sell_quantity"] = tmp.sell_quantity
    marketDataTmp["sell_price"] = tmp.sell_price
    marketDataTmp["sell_listings"] = tmp.sell_listings
  }

  marketDataTmp["buy_cutoff_qty_before"] = tmp.buy_cutoff_qty_before
  marketDataTmp["buy_cutoff_qty_after"] = tmp.buy_cutoff_qty_after
  marketDataTmp["sell_cutoff_qty_before"] = tmp.sell_cutoff_qty_before
  marketDataTmp["sell_cutoff_qty_after"] = tmp.sell_cutoff_qty_after

  marketDataTmp["buy_cutoff_price_before"] = tmp.buy_cutoff_price_before
  marketDataTmp["buy_cutoff_price_after"] = tmp.buy_cutoff_price_after
  marketDataTmp["sell_cutoff_price_before"] = tmp.sell_cutoff_price_before
  marketDataTmp["sell_cutoff_price_after"] = tmp.sell_cutoff_price_after

  return marketDataTmp
}