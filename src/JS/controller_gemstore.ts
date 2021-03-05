let cheerio = require('cheerio');
//let {itemGems}  = require('gw2e-item-value')
import { itemGems } from "gw2e-item-value";
import { liftDB, addItemBulk, dataToDbArray, addItem, getItems, Db } from "../config/db"
import Proxy from "../classes/Proxy"
const proxy = new Proxy()
import { PG_Manager } from "../config/db"
import {gem_store_categories, gem_store_catalog, gem_store_index} from "../config/db_entities"
/*
Thanks to queicherius for the itemGems data, as well as anyone who updates that repo.

thanks to torsina and sutgon for pointing me to
https://wiki.guildwars2.com/wiki/Widget:Gemstore_catalogue

Where I found the link bellow which is the basis of this entire script

//*/

main(process.argv[2]).then(() => console.log("Complete")).catch((err) => console.log(err));

async function main(build: string){

  build = "9999999999";
  // first grab the page

  let build_page = await proxy.get(`https://gemstore-fra-live.ncplatform.net/?language=en&gamecode=gw2&buildid=${build}`).catch((err) => console.log(err));

  if (typeof build_page === 'undefined' || build_page.status !== 200 || typeof build_page.data === 'undefined') {
    return null
  }

  // get the links to each sub page
  let [categoriesUrl, catalogUrl, searchIndexUrl] = getDataUrls(build_page.data)

  // tehn start up teh db
  //let {db, client} = await liftDB()

  let pg =  new PG_Manager();
  await pg.lift()

  await processCatalog(pg,catalogUrl)

  await processCategories(pg,categoriesUrl)

  //await processSearchIndex(db,searchIndexUrl, build)

  await pg.down();
}

interface Cleaned_Result<T> {
  [propName: string]:Partial<T>
}
interface Keyed_Result<T> {
  [propName: string]:T
}

async function processCatalog(pg: PG_Manager,url: string){
  // gem_store_catalog

  let items: Partial<gem_store_catalog>[] = []

  let catalog = await proxy.get(url).catch((err) => console.log(err));

  if (typeof catalog === 'undefined' || catalog.status !== 200 || typeof catalog.data === 'undefined') {
    return null
  }

  let existing_catalog: Keyed_Result<gem_store_catalog> = await pg.get_items<gem_store_catalog>(gem_store_catalog, {})
      .then((results) => array_to_keyed_object(results, "uuid"))
      .catch(err => {console.log(err); return {}})


  let itemsRaw : Cleaned_Result<gem_store_catalog> = scriptToJson(catalog.data)
  let serials =  Object.keys(itemsRaw)

  for(let i=0;i<serials.length;i++){
    let uuid = serials[i]

    let item = itemsRaw[uuid]
    let existingItem = existing_catalog[uuid] || {} as gem_store_catalog;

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
      items[i].gemPrice = gemValue
    }
  }

  await pg.update_bulk<gem_store_catalog>(gem_store_catalog, items);
}

async function processCategories(pg: PG_Manager,url: string){
  let categories = await proxy.get(url).catch((err) => console.log(err));

  if (typeof categories === 'undefined' || categories.status !== 200 || typeof categories.data === 'undefined') {
    return null
  }

  let categoriesRaw: Cleaned_Result<gem_store_categories> = scriptToJson(categories.data)
  let serials =  Object.keys(categoriesRaw)

  let items: Partial<gem_store_categories>[] = []
  for(let i=0;i<serials.length;i++){
    let uuid = serials[i]
    let item = categoriesRaw[uuid]
    item.uuid = uuid
    items.push(item)
  }

  await pg.update_bulk<gem_store_categories>(gem_store_categories, items);
}
/*
async function processSearchIndex(db: Db,url: string, build: string){
  let collection = "gemStoreIndex"

  let categories = await proxy.get(url).catch((err) => console.log(err));

  if (typeof categories === 'undefined' || categories.status !== 200 || typeof categories.data === 'undefined') {
    return null
  }

  let itemsRaw = scriptToJson(categories.data)

  let data = {
    build: parseInt(build, 10),
    items: itemsRaw.guids
  }

  await addItem(db, collection, data, "build");
}


 */
function getDataUrls(body): string[]{
  let categories, catalog, searchIndex;
  let $ = cheerio.load(body);
  let scripts = $('script').get()
  for(let i=0;i<scripts.length;i++){
    let url = scripts[i].attribs['src']
    if(typeof url === "undefined"){continue}
    if(url.indexOf("build")!== -1){
      if(url.indexOf("categories") !== -1){
        categories = url
      }
      if(url.indexOf("catalog") !== -1){
        catalog = url
      }
      if(url.indexOf("searchindex") !== -1){
        searchIndex = url
      }
    }
  }

  return [categories, catalog, searchIndex]
}


function array_to_keyed_object<T>(array:T[],key: string ): {[propName: string]: T}{
  return array.reduce((obj, item) => {return {...obj, [item[key]]: item,}}, {})
}

// cleans up the indivual script
function scriptToJson(body) {
  return JSON.parse(
      body
          .replace("// automatically generated", "")
          .replace("var gemstoreCatalog = ", "")
          .replace("var gemstoreCategories = ", "")
          .replace("var gemstoreIndex = ", "")
  )
}