let startTimer = Date.now()

let custom = require('silveress_custom')
let functions = require('../JS/functions')

controller()
async function controller(){
  let timer = {}

  let [db, client] = await functions.connectToDB ();
  timer.connection = (Date.now() - startTimer) / 1000;

  let items = await db.collection("items").find({}).toArray().catch((err) => { console.log('error', err) })
  timer.items = (Date.now() - startTimer) / 1000;

  let itemStats = await functions.getExistingItems(db, "itemStats", {}, { _id: 0 })
  timer.itemStats = (Date.now() - startTimer) / 1000;

  let result = processItemData (items, itemStats)
  timer.processItemData = (Date.now() - startTimer) / 1000;

  let dbArray = custom.dataToDbArray(result,25000, "id", { firstAdded: new Date().toISOString() });
  timer.dbArray = (Date.now() - startTimer) / 1000;

  await functions.addToDB (db, "allInfo",  dbArray);
  timer.addToDB = (Date.now() - startTimer) / 1000;

  timer.finish = (Date.now() - startTimer) / 1000;

  await functions.logging(db, "controller_itemData", timer, { requests: { count: 0, times: {} } });

  await functions.disconnectFromDB (client);
}

function processItemData (items, stats) {
  let result = []
  for(let i=0;i<items.length;i++){
    let item = items[i]

    let itemData = {}
    itemData.lastUpdate = item.lastUpdate
    itemData.id = item.id
    itemData.name = item.name
    itemData.level = item.level
    itemData.img = functions.getDarthsCDN(item.icon)
    itemData.img_official = item.icon
    itemData.type = item.type
    itemData.rarity = item.rarity
    itemData.vendor_value = item.vendor_value
    itemData.chat_link = item.chat_link
    itemData.description = item.description
    itemData.default_skin = item.default_skin
    itemData.AccountBound = false
    if (typeof item.details !== 'undefined') {
      itemData.weaponType = item.details.type
      if (typeof item.details.infix_upgrade !== 'undefined') {
        if (typeof item.details.infix_upgrade.id !== 'undefined' && item.details.infix_upgrade.id !== '') {
          itemData.statID = item.details.infix_upgrade.id
          if (typeof stats[itemData.statID] !== 'undefined') {
            itemData.statName = stats[itemData.statID].name
          }
        }
      }
      if (typeof item.details.suffix_item_id !== 'undefined' && item.details.suffix_item_id !== '') {
        itemData.upgrade1 = item.details.suffix_item_id - 0 || 0
      }
      if (typeof item.details.secondary_suffix_item_id !== 'undefined' && item.details.secondary_suffix_item_id !== '') {
        itemData.upgrade2 = item.details.secondary_suffix_item_id - 0 || 0
      }
    }
    itemData.binding = 'None'
    if (typeof item.flags !== 'undefined') {
      for (let ii = 0; ii < item.flags.length; ii++) {
        itemData[item.flags[ii]] = true
        if (item.flags[ii] === 'AccountBound') {
          itemData.binding = 'Account'
        }
        if (item.flags[ii] === 'SoulbindOnAcquire') {
          itemData.binding = 'Soul'
        }
      }
    }
    if (typeof item.description !== 'undefined' && item.description.indexOf('Element:') !== -1) {
      itemData.charm = item.description.slice(item.description.indexOf('c>') + 2, item.description.indexOf('<br'))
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
