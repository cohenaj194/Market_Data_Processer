let custom = require('silveress_custom')
let ua = require('universal-analytics')
let uuid = require('uuid-by-string')
let mongodb = require('mongodb').MongoClient
let config = require('../config/config')
let childProcess = require('child_process')
let csv = require('fast-csv');
const JsonStreamStringify = require('json-stream-stringify');
let Feed = require('feed').Feed;

import {key, ga, cutoffPercentages} from "../config/config"
import Proxy from "../classes/Proxy"
import {Logger} from "../classes/Logger"
const proxy = new Proxy()
const logger = new Logger()

const functions = {
  defaultPath: defaultPath,
  getExistingIDs: getExistingIDs,
  getIDs:getIDs,
  getIDStrings:getIDStrings,
  getDetails:getDetails,
  connectToDB:connectToDB,
  addToDB:addToDB,
  logging:logging,
  disconnectFromDB:disconnectFromDB,
  getDetailsController:getDetailsController,
  runScript:runScript,
  getExistingItems:getExistingItems,
  calculateSold:calculateSold,
  dateAgo:dateAgo,
  arrayAvg:arrayAvg,
  getSD:getSD,
  minMaxAverage:minMaxAverage,
  deleteItems:deleteItems,
  existingItemsToIDArray:existingItemsToIDArray,
  chunkArray:chunkArray,
  getDarthsCDN:getDarthsCDN,

}
export default functions

export function getDarthsCDN (url) {
  // using Darth's CDN
  let imgRegex = /https:\/\/render\.guildwars2\.com\/file\/(.*?)\.png/
  let imgDarth = 'https://darthmaim-cdn.de/gw2treasures/icons/$1.png'
  if (typeof url !== 'undefined') {
    return url.replace(imgRegex, imgDarth)
  } else {
    return ''
  }
}

export function array_to_keyed_object<T>(array:T[],key: string ): {[propName: string]: T}{
  let tmp = {};
  for(let i=0;i<array.length;i++){
    tmp[array[i][key]] = array[i]
  }
  return tmp
  }


export function chunkArray<T> (array:Array<T>, perChunk): Array<Array<T>>{
  if(typeof perChunk !== "number"){return [array]}
  let output = []
  let tmp = []
  for(let i=0;i<array.length;i++){
    if(tmp.length < perChunk){
      tmp.push(array[i])
    }else{
      output.push(tmp)
      tmp = [array[i]]
    }
  }
  if(tmp.length > 0){output.push(tmp)}
  return output
}

export function existingItemsToIDArray (existingItems){
  let ids = []
  let idsStr = Object.keys(existingItems)
  for(let i=0;i<idsStr.length;i++){
    let number = parseInt(idsStr[i], 10)
    if(!isNaN(number)){
      ids.push(number)
    }
  }
  return ids.sort()
}

export async function deleteItems (db, collection, deletionQuery) {
  await db.collection(collection).deleteMany(deletionQuery).catch((err) => { console.log('error', err); return null })
}

export function minMaxAverage (allData, fields, naming?, deleteFields?) {
  let defaultNames = {
    min:"_min",
    max:"_max",
    avg:"_avg",
    std:"_stdev"
  }

  if(typeof naming !== "undefined"){
    let vars = ["min", "max", "avg", "std"]
    for(let i=0;i<vars.length;i++){
      if(typeof naming[vars[i]] !== "undefined"){
        defaultNames[vars[i]] = naming[vars[i]]
      }
    }
  }

  if(typeof deleteFields=== "undefined"){
    deleteFields = true
  }
  for(let i=0;i<fields.length;i++){
    if(typeof allData[fields[i]] === "undefined"){continue}
    allData[fields[i]+ defaultNames.min] = Math.min(...allData[fields[i]])
    allData[fields[i]+ defaultNames.max] = Math.max(...allData[fields[i]])
    allData[fields[i]+ defaultNames.avg] = arrayAvg(allData[fields[i]])
    allData[fields[i]+ defaultNames.std] = getSD(allData[fields[i]], allData[fields[i]+ "_avg"])

    allData[fields[i]+ defaultNames.min] = Math.round(allData[fields[i]+ defaultNames.min])
    allData[fields[i]+ defaultNames.max] = Math.round(allData[fields[i]+ defaultNames.max])
    allData[fields[i]+ defaultNames.avg] = Math.round(allData[fields[i]+ defaultNames.avg])
    allData[fields[i]+ defaultNames.std] = Math.round(allData[fields[i]+ defaultNames.std]*100)/100
    if(deleteFields){
      delete allData[fields[i]]
    }
  }
  return allData
}

export function getSD (data, m) {
  return Math.sqrt(
    data.reduce(function (sq, n) {return sq + Math.pow(n - m, 2)}, 0) / (data.length - 1)
  )
}

export function arrayAvg (arr) {
  return arr.reduce((a, b) => a + b, 0) / arr.length
}

export function dateAgo(type, quantity, customStart?, seconds?){
  let date = new Date()
  if(typeof type !== "string"){return date.toISOString()}
  if(typeof customStart === "string"){date = new Date(customStart)}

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

  if(typeof seconds === "number"){
    date.setUTCSeconds(seconds, 0)
  }
  return date.toISOString()
}

export async function defaultPath (db, req, res, endpoint, path, active, defaultFields, modifier, defaultFind, defaultSort, defaultHeaders, transform) {
  if (req.header('auth') !== key) { custom.sendPageView(ua, uuid, req, ga) }
  if (typeof defaultSort === 'undefined') { defaultSort = { id: 1 } }
  let sortedQuery = querySorter(req.query, active, endpoint, defaultFields, defaultFind)
  let limit = 0
  if(req.query.limit){
    if(!isNaN(req.query.limit -0)){
      limit = req.query.limit -0
    }
  }

  switch (modifier) {
    case 'key': {
      await defaultPathKey (db,res,endpoint,defaultSort,sortedQuery)
      break
    }
    case 'csv': {
      await defaultPathCsv(db,res,endpoint,defaultSort,defaultFields,defaultHeaders,sortedQuery, limit, path,transform)
      break
    }
    case "history":{
      await defaultPathHistory(db,res,endpoint,defaultSort,defaultFields,defaultHeaders,sortedQuery, limit)
      break
    }
    case "feed":{
      await defaultPathFeed(req, res, db,endpoint, path, defaultSort)
      break
    }
    default: {
      await defaultPathDefault(db,res,endpoint,defaultSort,defaultFields,defaultHeaders,sortedQuery, limit)
    }
  }

  let misc = custom.bumpRequests(path, { requests: { count: 0, times: {} } })
  await custom.logToDB(db, 'monitoring', 'requestsIn', path, 'success', misc, false, 100)
}

export async function defaultPathDefault(db,res,endpoint,defaultSort,defaultFields,defaultHeaders,sortedQuery, limit){
  let result = await db.collection(endpoint).find(sortedQuery.find).project(sortedQuery.project).sort(defaultSort).limit(limit).toArray()
  res.sendRaw(200, custom.beautifyJSON(result, sortedQuery.beautify), { 'Content-Type': 'application/json; charset=utf-8' })
}

export async function defaultPathKey (db,res,endpoint,defaultSort,sortedQuery){
  const keysOutput = await db.collection(endpoint).find({}).sort(defaultSort).limit(1000).toArray()
  let keys = {}
  for (let i = 0; i < keysOutput.length; i++) {
    keys =  Object.assign({},keys,keysOutput[i]);
  }
  delete keys["_id"]
  let result = Object.keys(keys)
  res.sendRaw(200, custom.beautifyJSON(result, sortedQuery.beautify), { 'Content-Type': 'application/json; charset=utf-8' })
}

export async function defaultPathCsv(db,res,endpoint,defaultSort,defaultFields,defaultHeaders,sortedQuery, limit, path,transform){
  const cursor = db.collection(endpoint).find(sortedQuery.find).project(sortedQuery.project).sort(defaultSort).limit(limit)
  const filename = `api-datawars2-ie${path.split("?")[0].replace(/\//gi, '_').replace("_csv", '.csv')}`

  // Set approrpiate download headers
  res.setHeader('Content-disposition', `attachment; filename=${filename}`);
  res.writeHead(200, { 'Content-Type': 'text/csv' });

  // Flush the headers before we start pushing the CSV content
  res.flushHeaders();

  // Pipe/stream the query result to the response via the CSV transformer stream
  let options = {}
  if (typeof defaultFields !== 'undefined' && typeof defaultHeaders === 'undefined') { options["headers"] = defaultFields.split(",") }
  let fields = sortedQuery.fields.split(',')
  if(fields.length >0 ){options["headers"] = fields}
  if (typeof defaultHeaders !== 'undefined') { options["headers"] = defaultHeaders }

  if(sortedQuery.fields === "IAmEvonGnashblade"){
    options["headers"] = true
  }

  if (typeof transform !== 'undefined') { options["transform"] = transform }

  cursor.stream()
  .pipe(csv.format(options))
  .pipe(res)
}

export async function defaultPathHistory(db,res,endpoint,defaultSort,defaultFields,defaultHeaders,sortedQuery, limit){
  if(endpoint === "marketDataArchiveTemp"){
    sortedQuery.find.type = "hour"
  }
  const cursor = db.collection(endpoint).find(sortedQuery.find).project(sortedQuery.project).limit(limit).stream();
  // Set approrpiate download headers
  res.setHeader('Content-disposition', 'application/json; charset=utf-8');
  res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
  res.flushHeaders();

  new JsonStreamStringify(cursor).pipe(res);
}

export async function defaultPathFeed(req, res, db,endpoint, path, defaultSort){
  let link = "https://api.datawars2.ie" + path.substring(0,path.lastIndexOf("/") + 1)
  let feedLinks = {
    json: link + "json",
    rss: link + "rss",
    atom: link + "atom"
  }
  const feed = new Feed({
    title: "DataWars2 Feeds",
    description: "Feeds for DataWars2",
    id: link,
    link: link,
    language: "en",
    favicon: "https://datawars2.ie/favicon.ico",
    copyright: "BlueOak-1.0.0",
    feedLinks: feedLinks,
    author: {
      name: "DataWars2",
      email: "support@datawars2.ie",
      link: "https://datawars2.ie"
    }
  })

  const latestFifty = await db.collection(endpoint).find({}).sort(defaultSort).limit(50).toArray()

  let type = req.params.type.toString().toLowerCase()
  let newLine = "\n"
  switch(type){
    case "json":{newLine = "\n"; break}
    case "atom":{newLine = "<br />"; break}
    case "rss":{newLine = "<br />"; break}
  }

  if(link.indexOf("catalogue") !== -1){
    latestFifty.forEach(item => {
      let img = "https://services.staticwars.com/gw2/img/content/" + item.imageHash +"_large.png"
      let content = ""

      if(item.name){
        content += "New Gemstore item: "+ item.name
        content += newLine
        content += newLine
      }

      if(item.blurb){
        content += item.blurb.replace(/(?:\r\n|\r|\n)/g, newLine);
        content += newLine
        content += newLine
      }

      if(item.description){
        content += item.description.replace(/(?:\r\n|\r|\n)/g, newLine);
        content += newLine
        content += newLine
      }

      if(item.latestStartDate){
        content += "Start Date: " + new Date(item.latestStartDate).toUTCString()
        content += newLine
      }

      if(item.latestEndDate){
        content += "End Date: " + new Date(item.latestEndDate).toUTCString()
        content += newLine
      }

      let link = "http://api.datawars2.ie/gw2/v1/gemstore/catalogue/json?filter=uuid:" + item.uuid
      if(item.dataId){
        content += "Item ID: " + item.dataId
        content += newLine
        content += "Official API: https://api.guildwars2.com/v2/items?ids=" + item.dataId
        content += newLine
        content += "DataWars2 API: https://api.datawars2.ie/gw2/v1/items/json?filter=id:eq:" + item.dataId
        content += newLine
        link = "https://api.datawars2.ie/gw2/v1/items/json?filter=id:eq:" + item.dataId
      }

      feed.addItem({
        title: item.name,
        id: link,
        description: item.description,
        content: content,
        date: new Date(item.firstAdded),
        image: img,
        link: link
      });
    });
  }

  if(link.indexOf("items") !== -1){
    latestFifty.forEach(item => {
      let img = item.img
      let content = ""
      if(item.name){
        content += "New item: "+ item.name
        content += newLine
        content += newLine
      }

      if(item.description){
        content += item.description.replace(/(?:\r\n|\r|\n)/g, newLine);
        content += newLine
        content += newLine
      }

      if(item.id){
        content += "Item ID: " + item.id
        content += newLine
        content += "Official API: https://api.guildwars2.com/v2/items?ids=" + item.id
        content += newLine
        content += "DataWars2 API: https://api.datawars2.ie/gw2/v1/items/json?filter=id:eq:" + item.id
        content += newLine
      }
      let link = "https://api.datawars2.ie/gw2/v1/items/json?filter=id:eq:" + item.id
      if(item.chat_link){
        content += "Wiki: " + "https://wiki.guildwars2.com/wiki/?search=" + encodeURIComponent(item.chat_link)
        content += newLine
        link = "https://wiki.guildwars2.com/wiki/?search=" + encodeURIComponent(item.chat_link)
      }
      if(item.rarity){
        content += "Rarity: " + item.rarity
        content += newLine
      }
      if(item.type){
        content += "Type: " + item.type
        content += newLine
      }
      if(item.weaponType){
        content += "Sub-Type: " + item.weaponType
        content += newLine
      }
      if(item.level){
        content += "Level: " + item.level
        content += newLine
      }
      if(item.binding){
        content += "Binding: " + item.binding
        content += newLine
      }

      feed.addItem({
        title: item.name,
        id: link,
        description: item.description,
        content: content,
        date: new Date(item.firstAdded),
        image: img,
        link: link
      });
    });
  }

  let maxAge = 120
  switch(type){
    case "json":{
      res.sendRaw(200, feed.json1(), { 'Content-Type': 'application/json; charset=utf-8', "Cache-Control": "max-age="+ maxAge })
      break
    }
    case "atom":{
      res.sendRaw(200, feed.atom1(), { 'Content-Type': 'text/xml; charset=utf-8', "Cache-Control": "max-age="+ maxAge })
      break
    }
    case "rss":{
      res.sendRaw(200, feed.rss2(), { 'Content-Type': 'application/rss+xml; charset=utf-8', "Cache-Control": "max-age="+ maxAge })
      break
    }
    default:{
      res.sendRaw(200, custom.beautifyJSON(feedLinks, "human"), { 'Content-Type': 'application/json; charset=utf-8', "Cache-Control": "max-age="+ maxAge })
    }
  }
}

export async function getExistingIDs(db, patch, collection, find = {}){
  let existing = {}
  if (patch !== 'true') {
    let idsDB0 = await db.collection(collection).find(find).project({ id: 1 }).toArray().catch(err => {logger.console(err); return []})
    for (let i = 0; i < idsDB0.length; i++) { existing[idsDB0[i].id] = true }
  }
  return existing
}

export async function getIDs ( baseURL, existing= {}):Promise<Array<number>> {
  let initial = await proxy.get(baseURL).catch(err => logger.console(err))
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

export function getIDStrings (ids: string[] | number[], length = 200): string[]{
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

export async function getDetailsController (idsStrs: Array<string>, baseURL:string, controller:string, existingItems) {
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
/*
  if(proxy.useProxy){
    // if using the proxy send all teh requests there
    let promises = idsStrs.map(async (idStr) => {
      await getDetails(idStr, baseURL)
          .then((result) => {processResults(result)})
          .catch((err) => {logger.console(err)});
    })
    await Promise.all(promises)
  }else{

  */

    // if not then batch it inhouse
    let chunked = chunkArray (idsStrs, 50)
    for(let i=0;i<chunked.length;i++){
      let promises = idsStrs.map(async (idStr) => {
        await getDetails(idStr, baseURL)
            .then((result) => {processResults(result)})
            .catch((err) => {logger.console(err)});
      })
      await Promise.all(promises)
    }
  //}

  return [details, allInfo]
}

export async function getDetails (idStr:string, baseURL:string):Promise<Array<object>> {
  let initial = await proxy.get(`${baseURL}?ids=${idStr}`).catch(err => logger.console(err))

  if (typeof initial === 'undefined' || initial.status !== 200 || typeof initial.data === 'undefined' || typeof initial.data.text !== 'undefined') {
    return []
  }

  return initial.data
}

export async function connectToDB () {
  let client = await mongodb.connect(config.db.uri, { useNewUrlParser: true, useUnifiedTopology: true }).catch((err) => { console.log('error', err); process.exit(1) })
  return [client.db(config.db.database), client]
}

export async function addToDB (db, collection,  dbArray){
  for (let i = 0; i < dbArray.arrays + 1; i++) {
    if (dbArray[i].length > 0) {
      await db.collection(collection).bulkWrite(dbArray[i], { ordered: false }).catch((err) => { console.log('error', collection +': ' + err) })
    }
  }
}

export async function logging(db, controller, timer, requests,timerCollection= "logging", requestsCollection= "monitoring"){
  if(typeof controller !== "string"){return null}
  if(typeof timer !== "object"){return null}
  if(typeof requests !== "object"){return null}

  await logToDB(db, timerCollection, 'info', controller, 'success', timer, true)

  if (typeof requests.requests !== "undefined" && requests.requests.count > 0) {
    await logToDB(db, requestsCollection, 'requests', controller, 'success', requests, true, 100)
  }
}

export async function disconnectFromDB (client) {
  await client.close()
}

export async function runScript (scriptPath, successMsg, parms) {
  let invoked = false
  let process = childProcess.fork(scriptPath, parms)

  await process.on('exit', function (code) {
    if (invoked) { return } else { invoked = true }
    let err = code === 0 ? null : 'exit code ' + code
    if (err === null) {
      console.log('success', successMsg)
    } else {
      console.log('error', err)
    }
    return
  })
}

export async function getExistingItems(db, collection, filter, project, field ="id"){
  let existingItemsRaw = await db.collection(collection).find(filter).project(project).toArray().catch((err) => { console.log('error', err) })
  let existingItems = {}
  for (let i = 0; i < existingItemsRaw.length; i++) {
    existingItems[existingItemsRaw[i][field]] = existingItemsRaw[i]
  }
  return existingItems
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
  snipeItTmpArray = snipeItTmpArray.sort((a, b) => custom.sorter(a['sorting'], b['sorting'], false))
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

export function calculateSold (total, cutoff) {
  let listed = 0
  let delisted = 0
  let sold = 0

  // if total is negative then there is a reduced amount if items / sold + delisted
  if (total <= 0) {
    // then if cutoff is negative then roughly that many sold
    if (cutoff <= 0) {
      // then if cutoff is negative then roughly that many sold
      sold += (cutoff * -1)

      if (total > cutoff) {
        // if more sold than the total change then some were listed
        listed += (cutoff * -1) + total
      } else {
        delisted += (total * -1) - (cutoff * -1)
      }
    }

    if (cutoff > 0) {
      if ((total *-1) > cutoff) {
        listed += (total * -1)
        delisted += (total * -1) + cutoff
      } else {
        listed += cutoff
        delisted += (total * -1) + cutoff
      }
    }
  }

  // if total is positive then there is an increased amount if items
  if (total > 0) {
    if (cutoff <= 0) {
      // then if cutoff is negative then roughly that many sold
      sold += (cutoff * -1)
      // then if that many sold then there more listed
      listed += total - cutoff
    }

    if (cutoff > 0) {
      // cutoff is positive then there were some listed
      listed += cutoff

      if (total < cutoff) {
        // if more listed than the total change then some were delisted
        delisted += cutoff - total
      } else {
        listed += total - cutoff
      }
    }
  }
  return [sold, listed, delisted]
}

// these are ones  I will have to refactor soon
export function querySorter (query, active, endpoint, defaultFields, defaultFind) {
  let result = {}
  if (active.beautify) {
    result["beautify"] = query.beautify || 'human'
  }

  result["fields"] = query.fields || defaultFields || 'id,name,lastUpdate,buy_quantity,buy_price,sell_quantity,sell_price'

  result["project"] = { _id: 0 }
  if (active.project) {
    if(result["fields"] !== "IAmEvonGnashblade"){
      let fieldsArray = result["fields"].split(',')
      for (let i = 0; i < fieldsArray.length; i++) {
        result["project"][fieldsArray[i]] = 1
      }
    }
  }

  result["find"] = { $and: [] }

  if (active.ids) {
    let ids = []
    if (typeof query.ids !== 'undefined') {
      ids = query.ids.split(',')
    }
    let idQuery = { $or: [] }
    for (let i = 0; i < ids.length; i++) {
      idQuery.$or.push({ 'id': ids[i] - 0 })
    }
    if (idQuery.$or.length > 0) {
      result["find"].$and.push(idQuery)
    }
  }

  if (active.itemID) {
    let ids = []
    if (typeof query.itemID !== 'undefined') {
      ids = query.itemID.split(',')
    }
    let idQuery = { $or: [] }
    for (let i = 0; i < ids.length; i++) {
      idQuery.$or.push({ 'itemID': ids[i] - 0 })
    }
    if (idQuery.$or.length > 0) {
      result["find"].$and.push(idQuery)
    }
  }

  if (active.start) {
    if (typeof query.start !== 'undefined') {
      result["find"].$and.push({ date: { $gte: new Date(query.start).toISOString() } })
    }
  }
  if (active.end) {
    if (typeof query.end !== 'undefined') {
      result["find"].$and.push({ date: { $lte: new Date(query.end).toISOString() } })
    }
  }

  if (active.filter) {
    if (result["find"].$and.length === 0) {
      if (typeof query.filter !== 'undefined') {
        result["find"] = filterSorter(query.filter)
      }
    } else {
      if (typeof query.filter !== 'undefined') {
        let filterResult = filterSorter(query.filter)
        let keys = Object.keys(filterResult)
        for (let i = 0; i < keys.length; i++) {
          let tmp = {}
          tmp[keys[i]] = filterResult[keys[i]]
          result["find"].$and.push(tmp)
        }
      }
    }
  }

  if (typeof result["find"].$and !== 'undefined' && result["find"].$and.length === 0) {
    result["find"] = {}
    if (typeof defaultFind === 'object') {
      result["find"] = defaultFind
    }
  }
  return result
}

export function filterSorter (filterQuery) {
  let filter = {}
  if (filterQuery.length >= 3 && filterQuery.indexOf(':') !== -1) {
    let splitFilter = filterQuery.split(',')
    let fieldObject = {}
    if (typeof splitFilter === 'object') {
      for (let i = 0; i < splitFilter.length; i++) {
        if (splitFilter[i].length >= 3) {
          let field = splitFilter[i]
          let c = field.split(':')
          let searchTerm = c[1]
          let tmp = {}
          // boolean sorting
          if (searchTerm === 'TRUE' || searchTerm === 'FALSE') {
            if (searchTerm === 'TRUE') {
              searchTerm = true
            }
            if (searchTerm === 'FALSE') {
              searchTerm = false
            }
          }
          // handing numerical operators
          if (searchTerm === 'gt' || searchTerm === 'gte' || searchTerm === 'lt' || searchTerm === 'lte' || searchTerm === 'eq' || searchTerm === 'ne') {
            tmp['$' + searchTerm] = c[2] - 0
            searchTerm = tmp
          }
          // handing array search
          if (searchTerm === 'in' || searchTerm === 'nin') {
            tmp['$' + searchTerm] = c[2].split('.')
            searchTerm = tmp
          }
          // handling regex search
          if (searchTerm === 'cts') {
            tmp['$regex'] = c[2]
            tmp['$options'] = 'ix'
            searchTerm = tmp
          }

          fieldObject[c[0]] = searchTerm
        }
      }
    }
    filter = fieldObject
  }
  return filter
}

export async function logToDB (db, logCollection, type, location, message, misc, consoleFlag, maxSize= 1024) {
  if (typeof logCollection === 'undefined') { logCollection = 'logging' }
  let tmp = {
    time: new Date().toISOString(),
    type: type,
    location: location,
    message: message
  }

  let size = 52428800
  if (typeof maxSize === 'number') {
    // converts it to bytes
    size = 51200 * maxSize
  }

  if (typeof misc !== 'undefined') {
    let keys = Object.keys(misc)
    for (let i = 0; i < keys.length; i++) {
      tmp[keys[i]] = misc[keys[i]]
    }
  }
  if (consoleFlag) {
    let miscTmp
    if (typeof misc === 'undefined') {
      miscTmp = {}
    } else {
      if (typeof misc !== 'object') {
        miscTmp = {}
      } else {
        miscTmp = JSON.stringify(misc)
      }
    }

    console.log(new Date().toISOString(), type, location, message, miscTmp)
  }
  // creates collection if not exist
  await db.createCollection(logCollection, { capped: true, size: size })
  // logs to console if itself has an issue
  await db.collection(logCollection).insertOne(tmp)
}

export function sorter (a: number | string, b: number | string, reverse: boolean = false) {
  if (reverse) {
    if (a < b) { return 1 }
    if (a > b) { return -1 }
  } else {
    if (a < b) { return -1 }
    if (a > b) { return 1 }
  }
  return 0
}