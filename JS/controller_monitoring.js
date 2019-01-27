let startTimer = Date.now()

const mongodb = require('mongodb').MongoClient
const config = require('../config')
const data = require('../data')
const custom = require('silveress_custom')

let zeroed = new Date(new Date().setUTCHours(0, 0, 0, 0))
let oneWeekAgo = new Date().setDate(zeroed.getDate() - 7)
oneWeekAgo = new Date(oneWeekAgo).toISOString()

let eightWeekAgo = new Date().setDate(zeroed.getDate() - 56)
eightWeekAgo = new Date(eightWeekAgo).toISOString()

let timer = {}
controller()
async function controller () {
  const client = await mongodb.connect(config.db.uri, { useNewUrlParser: true }).catch((err) => { console.log('error', err); process.exit(1) })
  const db = client.db(config.db.database)
  timer.connection = (Date.now() - startTimer) / 1000

  let logs, processed
  logs = await db.collection('monitoring').find({ time: { $gte: oneWeekAgo }, type: 'requests' }).toArray().catch((err) => { console.log('error', err) })
  processed = processLogs(logs)
  await dbController(db, processed, 'requestsToOfficialAPI')

  logs = await db.collection('monitoring').find({ time: { $gte: oneWeekAgo }, type: 'requestsIn' }).toArray().catch((err) => { console.log('error', err) })
  processed = processLogs(logs)
  await dbController(db, processed, 'requestsIn')

  timer.finish = (Date.now() - startTimer) / 1000
  await custom.logToDB(db, data.logDB, 'info', 'controller_monitoring', 'success', timer, true)
  client.close()
}

function processLogs (logs) {
  let tmp = {}
  for (let i = 0; i < logs.length; i++) {
    let dates = Object.keys(logs[i].requests.times)
    for (let j = 0; j < dates.length; j++) {
      let date = new Date(dates[j]).toISOString()
      let min = date.slice(0, 16) + ':00Z'
      let hour = date.slice(0, 13) + ':00:00Z'
      let day = date.slice(0, 10) + 'T00:00:00Z'

      if (typeof tmp[min] === 'undefined') {
        tmp[min] = { counter: 0 }
      }
      if (typeof tmp[hour] === 'undefined') {
        tmp[hour] = { counter: 0 }
      }
      if (typeof tmp[day] === 'undefined') {
        tmp[day] = { counter: 0 }
      }

      let keys = Object.keys(logs[i].requests.times[dates[j]])
      for (let k = 0; k < keys.length; k++) {
        if (typeof tmp[min][keys[k]] === 'undefined') {
          tmp[min][keys[k]] = 0
        }
        if (typeof tmp[hour][keys[k]] === 'undefined') {
          tmp[hour][keys[k]] = 0
        }
        if (typeof tmp[day][keys[k]] === 'undefined') {
          tmp[day][keys[k]] = 0
        }
        tmp[min][keys[k]] += logs[i].requests.times[dates[j]][keys[k]]
        tmp[hour][keys[k]] += logs[i].requests.times[dates[j]][keys[k]]
        tmp[day][keys[k]] += logs[i].requests.times[dates[j]][keys[k]]

        tmp[min].counter += 1
        tmp[hour].counter += 1
        tmp[day].counter += 1
      }
    }
  }
  let allDates = Object.keys(tmp)
  let temp = []
  for (let i = 0; i < allDates.length; i++) {
    let divider = tmp[allDates[i]].counter
    if (allDates[i].indexOf(':00Z') !== -1) {
      tmp[allDates[i]].type = 'min'
    }
    if (allDates[i].indexOf(':00:00Z') !== -1) {
      tmp[allDates[i]].type = 'hour'
    }
    if (allDates[i].indexOf('T00:00:00Z') !== -1) {
      tmp[allDates[i]].type = 'day'
    }
    tmp[allDates[i]].date = allDates[i]
    tmp[allDates[i]].id = tmp[allDates[i]].type + '_' + allDates[i]
    tmp[allDates[i]].active = tmp[allDates[i]].type === 'min'

    let keys = Object.keys(tmp[allDates[i]])
    for (let j = 0; j < keys.length; j++) {
      if (keys[j] === 'id') { continue }
      if (keys[j] === 'date') { continue }
      if (keys[j] === 'type') { continue }
      if (keys[j] === 'active') { continue }
      tmp[allDates[i]][keys[j]] = (tmp[allDates[i]][keys[j]] / divider).toFixed(4) - 0
    }
    temp.push(tmp[allDates[i]])
  }
  return dataToDbArray(temp, 25000)
}

function dataToDbArray (data, limit) {
  let tmp = { arrays: 0, 0: [] }
  for (let j = 0; j < data.length; j++) {
    let updateParameter = {
      updateOne: {
        'filter': { 'id': data[j].id },
        'update': { $set: data[j] },
        'upsert': true
      }
    }
    if (tmp[tmp.arrays].length < limit) {
      tmp[tmp.arrays].push(updateParameter)
    } else {
      tmp.arrays += 1
      tmp[tmp.arrays] = [updateParameter]
    }
  }
  return tmp
}

async function dbController (db, processed, collection) {
  if (typeof processed !== 'undefined') {
    for (let i = 0; i < processed.arrays + 1; i++) {
      if (processed[i].length > 0) {
        await db.collection(collection).bulkWrite(processed[i], { ordered: false }).catch((err) => { console.log('error', 'settingCharacters: ' + err) })
      }
    }
    timer['processed_' + collection] = (Date.now() - startTimer) / 1000
  }
  // make hours visible
  await db.collection(collection).updateMany({ type: 'hour', date: { $lte: oneWeekAgo } }, { $set: { active: true } }).catch((err) => { console.log('error', 'settingCharacters: ' + err) })
  // make days visible
  await db.collection(collection).updateMany({ type: 'day', date: { $lte: eightWeekAgo } }, { $set: { active: true } }).catch((err) => { console.log('error', 'settingCharacters: ' + err) })
  timer['madeVisible_' + collection] = (Date.now() - startTimer) / 1000

  // delete excess min
  await db.collection(collection).deleteMany({ type: 'min', date: { $lt: oneWeekAgo }, active: true }).catch((err) => { console.log('error', err) })
  // delete excess hours
  await db.collection(collection).deleteMany({ type: 'hour', date: { $lt: eightWeekAgo }, active: true }).catch((err) => { console.log('error', err) })
  timer['deleted_' + collection] = (Date.now() - startTimer) / 1000
}
