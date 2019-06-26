let startTimer = Date.now()

const rp = require('request-promise-native')
const mongodb = require('mongodb').MongoClient
const custom = require('silveress_custom')
const config = require('../config/config')
const dataJson = require('../config/data')

let miscSpreadsheet = '1yv-NoymsEeEd4NKj8JNM5o0NP2i5dsyxcQy1ohEcJrg'
let updateItems = { collections: [] }
let timer = {}

controller().then(() => { console.log() })
async function controller () {
  let client = await mongodb.connect(config.db.uri, { useNewUrlParser: true }).catch((err) => { console.log('error', err); process.exit(1) })
  let db = client.db(config.db.database)
  timer.connection = (Date.now() - startTimer) / 1000

  await getRaid()
  timer.getRaid = (Date.now() - startTimer) / 1000

  for (let i = 0; i < updateItems.collections.length; i++) {
    let collection = updateItems.collections[i]
    let updateArrayItems = dataToDbArray(updateItems[collection], 25000, 'row')

    for (let j = 0; j < updateArrayItems.arrays + 1; j++) {
      if (updateArrayItems[j].length > 0) {
        await db.collection(collection).bulkWrite(updateArrayItems[j], { ordered: false }).catch((err) => { console.log('error', 'setting' + collection + ': ' + err) })
      }
    }
    timer[collection] = (Date.now() - startTimer) / 1000
  }

  timer.finish = (Date.now() - startTimer) / 1000
  await custom.logToDB(db, dataJson.logDB, 'info', 'controller_misc', 'success', timer, true)
  client.close()
}

async function getURL (url) { return rp(url).then((result) => { return JSON.parse(result) }).catch((err) => { console.log(err); return [] }) }

function dataToDbArray (data, limit, id) {
  let tmp = { arrays: 0, 0: [] }
  if (typeof id === 'undefined') { return tmp }
  for (let j = 0; j < data.length; j++) {
    let updateParameter = {
      updateOne: {
        'update': { $set: data[j] },
        'upsert': true
      }
    }
    updateParameter.updateOne.filter = {}
    updateParameter.updateOne.filter[id] = data[j][id]
    if (tmp[tmp.arrays].length < limit) {
      tmp[tmp.arrays].push(updateParameter)
    } else {
      tmp.arrays += 1
      tmp[tmp.arrays] = [updateParameter]
    }
  }
  return tmp
}

async function getRaid () {
  let url = 'https://sheets.googleapis.com/v4/spreadsheets/' + miscSpreadsheet + '/values/Raids?key=' + dataJson.googleSheets
  let data = await getURL(url)
  if (typeof data.values === 'function') { return null }

  let collection = 'raidMarketable'
  if (typeof updateItems['misc_' + collection] === 'undefined') {
    updateItems['misc_' + collection] = []
    updateItems.collections.push('misc_' + collection)
  }

  let headers = data.values[0]
  for (let i = 1; i < data.values.length; i++) {
    let tmp = { row: i }
    let row = data.values[i]
    for (let j = 0; j < headers.length; j++) {
      let header = headers[j]
      let value = row[j]
      if (typeof value === 'undefined') { continue }
      // no need for the name, can pull it from ID
      if (header === 'Name') { continue }
      if (header === 'ID') { value = value - 0 }
      if (header === 'Cost') { value = value - 0 }
      if (header === 'Gold') { value = value - 0; value = value * 10000 }
      header = header.toLowerCase()
      tmp[header] = value
    }
    updateItems['misc_' + collection].push(tmp)
  }
}
