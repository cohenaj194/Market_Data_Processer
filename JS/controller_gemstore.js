// https://gemstore-fra-live.ncplatform.net/?buildid=100165&language=en&gamecode=gw2

let rp = require('request-promise-native')
let cheerio = require('cheerio');
let custom = require('silveress_custom')
let functions = require('../JS/functions')
let {itemGems}  = require('gw2e-item-value')

let timer = {}
let startTimer = new Date().getTime()

/*
Thanks to queicherius for the itemGems data, as well as anyone who updates that repo.

thanks to torsina and sutgon for pointing me to
https://wiki.guildwars2.com/wiki/Widget:Gemstore_catalogue

Where I found the link bellow which is the basis of this entire script

//*/
let baseURL = "https://gemstore-fra-live.ncplatform.net/?language=en&gamecode=gw2&buildid="

mainFunction(process.argv[2])

async function mainFunction(buildID){
  let [db, client] = await functions.connectToDB ();
  timer.connection = (Date.now() - startTimer) / 1000;

  //let buildIds = [99785, 99835, 100052, 100075, 100081, 100114, 100120, 100141, 100165,100220]
  //for(let i=0;i<buildIds.length;i++){
  //  buildID = buildIds[i]
  //buildID = 100220


  let result = await custom.getURL(rp, baseURL + buildID, { gzip:true })
  if (typeof result.body === 'undefined' || typeof result.error !== 'undefined') { return null }
  timer.sourcePage = (Date.now() - startTimer) / 1000;

  let [categoriesUrl, catalogUrl] = getDataUrls(result.body)
  timer.processUrls = (Date.now() - startTimer) / 1000;

  await processCatalog(db,catalogUrl)
  timer.processCatalog = (Date.now() - startTimer) / 1000;

  await  processCategories(db,categoriesUrl)
  timer.processCategories = (Date.now() - startTimer) / 1000;
  //}

  await functions.logging(db, "controller_gemstore", timer, { requests: { count: 0, times: {} } });
  await functions.disconnectFromDB (client);
}

async function processCatalog(db,catalogUrl){
  let collection = "gemStoreCatalog"
  let keyField = "uuid"

  let items = []
  let catalog = await custom.getURL(rp, catalogUrl, { gzip:true })
  if (typeof catalog.body === 'undefined' || typeof catalog.error !== 'undefined') { return null }
  timer.getNewCatalog = (Date.now() - startTimer) / 1000;
  let existingCatalog = await functions.getExistingItems(db, collection, {}, {}, keyField)
  timer.getOldCatalog = (Date.now() - startTimer) / 1000;

  let itemsRaw = scriptToJson(catalog.body)
  let serials =  Object.keys(itemsRaw)

  for(let i=0;i<serials.length;i++){
    let uuid = serials[i]

    let item = itemsRaw[uuid]
    let existingItem = existingCatalog[uuid] || {}

    // lifespans
    if(typeof existingItem.categoryLifespansOld === "undefined"){existingItem.categoryLifespansOld = []}
    item.categoryLifespansOld = [...existingItem.categoryLifespansOld]
    if(typeof item.categoryLifespans !== "undefined"){
      let categories = Object.keys(item.categoryLifespans)
      for(let j=0;j<categories.length;j++){
        let selectedCategory = item.categoryLifespans[categories[j]]
        for(let k=0;k<selectedCategory.length;k++){
          item.categoryLifespansOld.push({
            category: categories[j],
            start: selectedCategory[k].start,
            end: selectedCategory[k].end
          })
        }
      }
    }
    item.categoryLifespansOld = item.categoryLifespansOld.filter((v,i,a)=>a.findIndex(t=>(JSON.stringify(t) === JSON.stringify(v)))===i)


    item.latestStartDate =  existingItem.latestStartDate || undefined
    item.latestEndDate =  existingItem.latestEndDate || undefined
    if(item.categoryLifespansOld.length >0){
      let sorted = item.categoryLifespansOld.sort(function(a, b) {if (a.start < b.start) {return -1}else if (a.start > b.start) {return 1}else{return 0}}).reverse()
      // this will always be the latest
      item.latestEndDate = sorted[0].end

      // set this to the latest start date
      item.latestStartDate = sorted[0].start

      for(let j=1;j<sorted.length;j++){
        // checks if teh item is available but changed categories in said timeframe
        if(sorted[j-1].start === sorted[j].end){
          item.latestStartDate = sorted[j].start
        }else{
          break
        }
      }
    }


    // archiving categories
    if(typeof existingItem.categoriesOld === "undefined"){existingItem.categoriesOld = []}
    item.categoriesOld = [...existingItem.categoriesOld]

    if(typeof item.categories !== "undefined"){item.categoriesOld.push(...item.categories)}
    item.categoriesOld = item.categoriesOld.filter((v,i,a)=>a.findIndex(t=>(JSON.stringify(t) === JSON.stringify(v)))===i)

    if(typeof item.dataId !== "undefined"){
      let gemPrice = itemGems(item.dataId)
      if(gemPrice){
        item.gemPrice = gemPrice.gems
      }
    }

    item.uuid = uuid
    items.push(item)
  }

  // why the double? in case the gemprice changed sicne the last run
  let tmpItems = {}
  for(let i=0;i<items.length;i++){
    tmpItems[items[i].uuid] = items[i]
  }
  for(let i=0;i<items.length;i++){
    if(typeof items[i].contents === "undefined"){continue}
    let gemValue = 0

    for(let j=0;j<items[i].contents.length;j++){
      let itemDetails = tmpItems[items[i].contents[j].guid]
      if(typeof itemDetails === "undefined"){continue}
      if(typeof itemDetails.gemPrice !== "undefined"){
        gemValue += itemDetails.gemPrice
      }
    }

    if(gemValue >0){
      if(typeof items[i].gemPrice === "undefined"){
        items[i].gemPrice = gemValue
      }else{
        items[i].gemValue = gemValue
      }
    }
  }
  timer.processCatalogDetails = (Date.now() - startTimer) / 1000;

  let dbArray = custom.dataToDbArray(items,25000, keyField, { firstAdded: new Date().toISOString() });
  await functions.addToDB (db, collection,  dbArray);
  timer.addToDB = (Date.now() - startTimer) / 1000;
}

async function processCategories(db,categoriesUrl){
  let collection = "gemStoreCategories"
  let keyField = "uuid"

  let categories = await custom.getURL(rp, categoriesUrl, { gzip:true })
  if (typeof categories.body === 'undefined' || typeof categories.error !== 'undefined') { return null }

  let categoriesRaw = scriptToJson(categories.body)
  let serials =  Object.keys(categoriesRaw)

  let items = []
  for(let i=0;i<serials.length;i++){
    let uuid = serials[i]
    let item = categoriesRaw[uuid]
    item.uuid = uuid
    items.push(item)
  }

  let dbArray = custom.dataToDbArray(items,25000, keyField, { firstAdded: new Date().toISOString() });
  await functions.addToDB (db, collection,  dbArray);
}

function getDataUrls(body){
  let categories, catalog
  let $ = cheerio.load(body);
  let scripts = $('script').get()
  for(let i=0;i<scripts.length;i++){
    let url = scripts[i].attribs['src']
    if(typeof url === "undefined"){continue}
    if(url.indexOf("build")!== -1){
      if(url.indexOf("categories")!== -1){
        categories = url
      }
      if(url.indexOf("catalog")!== -1){
        catalog = url
      }
    }
  }

  return [categories, catalog]
}

function scriptToJson(body){
  let cleaned =  body.
    replace("// automatically generated","").
    replace("var gemstoreCatalog = ","").
    replace("var gemstoreCategories = ","")
  return JSON.parse(cleaned)
}