let startTimer = Date.now()

const rp = require('request-promise-native')
const mongodb = require('mongodb').MongoClient
const config = require('../config')
const custom = require('silveress_custom')
const dataJson = require('../data')
let patch = process.argv[2]
// patch = "true";

let ids = []
let idsStr = []
let stats = {}
let updateArrayItemData = { arrays: 0, 0: [] }
let keys = []

function uniq (a) { let seen = {}; return a.filter(function (item) { return seen.hasOwnProperty(item) ? false : (seen[item] = true) }) }

let timer = {}
let requests = { requests: { count: 0, times: {} } }
function bumpRequests (type) {
  requests.requests.count += 1

  let time0 = new Date().toISOString()
  time0 = time0.slice(0, 16) + ':00Z'
  if (typeof requests.requests.times[time0] === 'undefined') {
    requests.requests.times[time0] = { total: 0 }
  }
  if (typeof requests.requests.times[time0][type] === 'undefined') {
    requests.requests.times[time0][type] = 0
  }
  requests.requests.times[time0].total += 1
  requests.requests.times[time0][type] += 1
}

controller()
async function controller () {
  const client = await mongodb.connect(config.db.uri, { useNewUrlParser: true }).catch((err) => { console.log('error', err); process.exit(1) })
  const db = client.db(config.db.database)
  timer.connection = (Date.now() - startTimer) / 1000
  timer.patch = patch

  let idsDB = {}
  if (patch !== 'true') {
    const idsDB0 = await db.collection('allInfo').find({}).project({ id: 1 }).toArray().catch((err) => { console.log('error', err) })
    for (let i = 0; i < idsDB0.length; i++) { idsDB[idsDB0[i].id] = true }
  }

  requests.timeStamp = new Date().toISOString()
  requests.startTime = (Date.now() - startTimer) / 1000
  await getStats()
  timer.getStats = (Date.now() - startTimer) / 1000

  await getIDs(idsDB)
  timer.getIDs = (Date.now() - startTimer) / 1000

  await getDetails()
  timer.getDetails = (Date.now() - startTimer) / 1000

  keys = uniq(keys)
  if (keys.length > 0) {
    let tmp = {}
    for (let i = 0; i < keys.length; i++) {
      if (keys[i] !== 'name' && keys[i] !== 'id') {
        tmp[keys[i]] = keys[i]
      }
    }

    await db.collection('allInfo')
      .updateOne({ id: -1 }, { $set: tmp }, { upsert: true })
      .catch((err) => { console.log('error', 'settingItems: ' + err) })
  }

  timer.keys = (Date.now() - startTimer) / 1000
  for (let i = 0; i < updateArrayItemData.arrays + 1; i++) {
    if (updateArrayItemData[i].length > 0) {
      await db.collection('allInfo').bulkWrite(updateArrayItemData[i], { ordered: false }).catch((err) => { console.log('error', 'settingItems: ' + err) })
    }
  }
  timer.finish = (Date.now() - startTimer) / 1000
  await custom.logToDB(db, dataJson.logDB, 'info', 'controller_item', 'success', timer, true)

  if (requests.requests.count > 0) {
    await custom.logToDB(db, 'monitoring', 'requests', 'controller_item', 'success', requests, true, 100)
  }

  client.close()
}

async function getURL (url) { return rp(url).then((result) => { return JSON.parse(result) }).catch((err) => { console.log(err); return [] }) }

async function getIDs (idsDB) {
  ids = await getURL('https://api.guildwars2.com/v2/items')
  bumpRequests('controller_item')
  let tmp = []
  for (let i = 0; i < ids.length; i++) {
    if (idsDB[ids[i]] !== true) {
      if (tmp.length < 200) {
        tmp.push(ids[i])
      } else {
        idsStr.push(tmp.join(','))
        tmp = [ids[i]]
      }
    }
  }
  if (tmp.length > 0) { idsStr.push(tmp.join(',')) }
  // idsStr = ["24549,24559,24561"]
}

async function getStats () {
  let statsIDs = await getURL('https://api.guildwars2.com/v2/itemstats')
  bumpRequests('controller_item')
  let statsStr = []
  let tmp = []
  for (let i = 0; i < statsIDs.length; i++) {
    if (tmp.length < 200) {
      tmp.push(statsIDs[i])
    } else {
      statsStr.push(tmp.join(','))
      tmp = [statsIDs[i]]
    }
  }
  if (tmp.length > 0) { statsStr.push(tmp.join(',')) }

  for (let i = 0; i < statsStr.length; i++) {
    tmp = await getURL('https://api.guildwars2.com/v2/itemstats?ids=' + statsStr[i])
    bumpRequests('controller_item')
    for (let j = 0; j < tmp.length; j++) {
      stats[tmp[j].id] = tmp[j]
    }
  }
}

async function getDetails () {
  let tmp = []
  for (let i = 0; i < idsStr.length; i++) {
    tmp = await getURL('https://api.guildwars2.com/v2/items?ids=' + idsStr[i])
    bumpRequests('controller_item')
    for (let j = 0; j < tmp.length; j++) {
      let data = processItemData(tmp[j])

      let updateParameter = {
        updateOne:
                    {
                      'filter': { 'id': tmp[j].id },
                      'update': {
                        $set: data,
                        $setOnInsert: {
                          firstAdded: new Date().toISOString(),
                          lastUpdate: new Date().toISOString(),
                          lastHourlyUpdate: new Date(1).toISOString(),
                          lastStatsUpdate: new Date(1).toISOString()

                        }
                      },
                      'upsert': true
                    }
      }
      if (updateArrayItemData[updateArrayItemData.arrays].length < 25000) {
        updateArrayItemData[updateArrayItemData.arrays].push(updateParameter)
      } else {
        updateArrayItemData.arrays += 1
        updateArrayItemData[updateArrayItemData.arrays] = [updateParameter]
      }
    }
  }
}

function processItemData (item) {
  let itemData = {}
  itemData.lastUpdate = new Date().toISOString()
  itemData.id = item.id
  itemData.name = item.name
  itemData.level = item.level
  itemData.img = item.icon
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
  if (typeof item.flags !== 'undefined') {
    for (let ii = 0; ii < item.flags.length; ii++) {
      itemData[item.flags[ii]] = true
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

  let tmpKeys = Object.keys(itemData)
  for (let i = 0; i < tmpKeys.length; i++) {
    keys.push(tmpKeys[i])
  }

  return itemData
}
