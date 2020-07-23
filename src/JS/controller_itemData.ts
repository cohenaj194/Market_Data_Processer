let startTimer = Date.now()

import { logging, getExistingItems,  getDarthsCDN } from "./functions"
import { liftDB, addItemBulk, dataToDbArray, getItems } from "../config/db"

controller().then(() => console.log("Complete")).catch((err) => console.error(err));
async function controller(){
  let timer = {}

  let {db, client} = await liftDB()
  timer["connection"] = (Date.now() - startTimer) / 1000;

  let items =  await getItems(db, "items").catch((err) => { console.log('error', err) })
  timer["items"] = (Date.now() - startTimer) / 1000;

  let itemStats = await getExistingItems(db, "itemStats", {}, { _id: 0 })
  timer["itemStats"] = (Date.now() - startTimer) / 1000;

  let result = processItemData (items, itemStats)
  timer["processItemData"] = (Date.now() - startTimer) / 1000;

  let dbArray = dataToDbArray(result,25000, "id", { firstAdded: new Date().toISOString() });
  timer["dbArray"] = (Date.now() - startTimer) / 1000;

  await addItemBulk (db, "allInfo",  dbArray)
  timer["addToDB"] = (Date.now() - startTimer) / 1000;

  timer["finish"] = (Date.now() - startTimer) / 1000;

  await logging(db, "controller_itemData", timer, { requests: { count: 0, times: {} } });

  await client.close();
}

function processItemData (items, stats) {
  let result = []
  for(let i=0;i<items.length;i++){
    let item = items[i]

    let itemData = {}
    itemData["lastUpdate"] = item.lastUpdate
    itemData["id"] = item.id
    itemData["name"] = item.name
    itemData["level"] = item.level
    itemData["img"] = getDarthsCDN(item.icon)
    itemData["img_official"] = item.icon
    itemData["type"] = item.type
    itemData["rarity"] = item.rarity
    itemData["vendor_value"] = item.vendor_value
    itemData["chat_link"] = item.chat_link
    itemData["description"] = item.description
    itemData["default_skin"] = item.default_skin
    itemData["AccountBound"] = false
    if (item.details) {
      itemData["weaponType"] = item.details.type
      if (item.details.infix_upgrade) {
        if (item.details.infix_upgrade.id && item.details.infix_upgrade.id !== '') {
          itemData["statID"] = item.details.infix_upgrade.id
          if (stats[itemData["statID"]]) {
            itemData["statName"] = stats[itemData["statID"]].name
          }
        }
      }
      if (item.details.suffix_item_id && item.details.suffix_item_id !== '') {
        itemData["upgrade1"] = item.details.suffix_item_id - 0 || 0
      }
      if (item.details.secondary_suffix_item_id && item.details.secondary_suffix_item_id !== '') {
        itemData["upgrade2"] = item.details.secondary_suffix_item_id - 0 || 0
      }

      if(item.details.weight_class){
        itemData["weight"] = item.details.weight_class
      }
    }
    itemData["binding"] = 'None'
    if (item.flags) {
      for (let ii = 0; ii < item.flags.length; ii++) {
        itemData[item.flags[ii]] = true
        if (item.flags[ii] === 'AccountBound') {
          itemData["binding"] = 'Account'
        }
        if (item.flags[ii] === 'SoulbindOnAcquire') {
          itemData["binding"] = 'Soul'
        }
      }
    }
    if (item.description && item.description.indexOf('Element:') !== -1) {
      itemData["charm"] = item.description.slice(item.description.indexOf('c>') + 2, item.description.indexOf('<br'))
    }

    for (let propName in itemData) {
      if (itemData[propName] === null || itemData[propName] === undefined || itemData[propName] === '') {
        delete itemData[propName]
      }
    }
    result.push(itemData)
  }
  return result
}
