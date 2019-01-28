let startTimer = Date.now()

const rp = require('request-promise-native')
const mongodb = require('mongodb').MongoClient
const config = require('../config')
const custom = require('silveress_custom')
const dataJson = require('../data')

let timer = { accounts: [] }
let requests = { requests: { count: 0, times: {} } }

let zeroed = new Date(new Date().setUTCHours(0, 0, 0, 0))
let oneWeekAgo = new Date().setDate(zeroed.getDate() - 7)
oneWeekAgo = new Date(oneWeekAgo).toISOString()

controller()
async function controller () {
  const client = await mongodb.connect(config.db.uri, { useNewUrlParser: true }).catch((err) => { console.log('error', err); process.exit(1) })
  const db = client.db(config.db.database)
  timer.connection = (Date.now() - startTimer) / 1000

  let accounts = await db.collection('wvwStatsManager').find({ nextUpdate: { $lte: new Date().toISOString() }, active: { $eq: 0 } }).toArray().catch((err) => { console.log('error', err) })

  let accountManager
  let wvwStatsRaw;
  [accountManager, wvwStatsRaw, accounts] = await getWvwData(accounts, db)
  timer.getWvwStats = (Date.now() - startTimer) / 1000
  await dbController(db, accountManager, wvwStatsRaw, undefined)

  // process the raw stats
  let [processedStats] = await processRawStats(db, accounts)
  timer.processRawStats = (Date.now() - startTimer) / 1000
  await dbController(db, undefined, undefined, processedStats)

  await deleteOlderData(db, accounts)
  timer.deleteOlderData = (Date.now() - startTimer) / 1000

  timer.finish = (Date.now() - startTimer) / 1000
  await custom.logToDB(db, dataJson.logDB, 'info', 'controller_wvwStats', 'success', timer, true)

  if (requests.requests.count > 0) {
    await custom.logToDB(db, 'monitoring', 'requests', 'controller_wvwStats', 'success', requests, true, 100)
  }

  client.close()
}
async function getWvwData (accounts, db) {
  let accountManagerTmp = []
  let wvwStatsRawTmp = []
  let accountsTmp = []

  for (let i = 0; i < accounts.length; i++) {
    // flags it so other scripts dont pull it
    await db.collection('wvwStatsManager').updateOne({ id: accounts[i].id }, { $set: { active: -1 } }, { upsert: true }).catch(async (err) => { await custom.logToDB(db, dataJson.logDB, 'error', 'controller_wvwStats', err); return 'err' })
  }

  for (let i = 0; i < accounts.length; i++) {
    timer.accounts.push(accounts[i].id)
    let date = new Date().toISOString()
    let newAccount = false
    if (accounts[i].age === 0) {
      newAccount = true
    }

    let tmp = {}
    let characters = accounts[i].characters

    // section that gets the data
    // get v2/account
    tmp = await getAccount(tmp, accounts[i])
    // if the account has been used it proceeds here
    if (typeof tmp.age !== 'undefined' && tmp.age > accounts[i].age) {
      // get v2/account/achievements
      tmp = await getAchievements(tmp, accounts[i])
      // get v2/characters
      tmp = await getCharacters(tmp, accounts[i])
      // for each character get v2/characters/<name>
      for (let j = 0; j < tmp.characters.length; j++) {
        tmp = await getCharacter(tmp, accounts[i], tmp.characters[j])
      }
    }

    // handles errors first
    if (tmp.error) {
      if (typeof tmp.errorMsg !== 'undefined') {
        accountManagerTmp.push({
          active: 2,
          id: tmp.id
        })
      }
      continue
    }

    // if the age is the same nothing happened and no stats pulled
    // schedule next pull
    if (tmp.age === accounts[i].age) {
      accountManagerTmp.push({
        active: 0,
        id: tmp.id,
        lastUpdate: date,
        nextUpdate: custom.getNextUpdate(accounts[i].accountLevel, newAccount, accounts[i].nextUpdate, dataJson.userTiers)
      })
      continue
    }

    // if no wvw stuff happened then update teh account age but not add more data
    let lastData = { world: tmp.world, commander: tmp.commander, wvw_rank: tmp.wvw_rank, achievements: tmp.achievements }
    if (compareLastData(accounts[i].lastData, lastData)) {
      accountManagerTmp.push({
        active: 0,
        lastData: lastData,
        id: tmp.id,
        age: tmp.age,
        characters: characters,
        lastUpdate: date,
        nextUpdate: custom.getNextUpdate(accounts[i].accountLevel, newAccount, accounts[i].nextUpdate, dataJson.userTiers)
      })
      continue
    }

    // these accounts have new data thus can be added to the processing queue
    accountsTmp.push(accounts[i])
    let characterKeys = Object.keys(tmp.characterDataAccount)
    for (let j = 0; j < characterKeys.length; j++) {
      characters[characterKeys[j]] = tmp.characterDataAccount[characterKeys[j]]
    }

    accountManagerTmp.push({
      active: 0,
      lastData: lastData,
      id: tmp.id,
      age: tmp.age,
      characters: characters,
      lastUpdate: date,
      nextUpdate: custom.getNextUpdate(accounts[i].accountLevel, newAccount, accounts[i].nextUpdate, dataJson.userTiers)
    })
    wvwStatsRawTmp.push({
      id: date + '_' + tmp.id,
      time: date,
      character: tmp.id,
      age: tmp.age,
      world: tmp.world,
      commander: tmp.commander,
      wvw_rank: tmp.wvw_rank,
      achievements: tmp.achievements,
      characterData: characters
    })
  }

  accounts = accountsTmp
  let accountManager = dataToDbArray(accountManagerTmp, 25000)
  let wvwStatsRaw = dataToDbArray(wvwStatsRawTmp, 25000)
  return [accountManager, wvwStatsRaw, accounts]
}

async function getAccount (tmp, account) {
  let dataRequest = await rp({ uri: 'https://api.guildwars2.com/v2/account?access_token=' + account.apiKey, resolveWithFullResponse: true }).catch((err) => { return JSON.parse(err.error) })
  requests = custom.bumpRequests('controller_wvwStats', requests)
  if (typeof dataRequest.text !== 'undefined') {
    tmp.error = true
    tmp.errorMsg = dataRequest.text
    return tmp
  }
  let dataResult = JSON.parse(dataRequest.body)
  tmp.id = dataResult.name
  tmp.age = dataResult.age
  tmp.world = dataResult.world
  tmp.commander = dataResult.commander
  tmp.wvw_rank = dataResult.wvw_rank
  return tmp
}

async function getAchievements (tmp, account) {
  let dataRequest = await rp({ uri: 'https://api.guildwars2.com/v2/account/achievements?access_token=' + account.apiKey, resolveWithFullResponse: true }).catch((err) => { return JSON.parse(err.error) })
  requests = custom.bumpRequests('controller_wvwStats', requests)
  if (typeof dataRequest.text !== 'undefined') {
    tmp.error = true
    tmp.errorMsg = dataRequest.text
    return tmp
  }
  tmp.achievements = {}
  let dataResult = JSON.parse(dataRequest.body)
  for (let i = 0; i < dataResult.length; i++) {
    if (dataResult[i].id === 283) {
      tmp.achievements.kills = dataResult[i].current
      continue
    }
    if (dataResult[i].id === 285) {
      tmp.achievements.yakDefend = dataResult[i].current
      continue
    }
    if (dataResult[i].id === 288) {
      tmp.achievements.yakCapture = dataResult[i].current
      continue
    }
    if (dataResult[i].id === 291) {
      tmp.achievements.campCapture = dataResult[i].current
      continue
    }
    if (dataResult[i].id === 294) {
      tmp.achievements.stoneMistCapture = dataResult[i].current
      continue
    }
    if (dataResult[i].id === 297) {
      tmp.achievements.towerCapture = dataResult[i].current
      continue
    }

    if (dataResult[i].id === 300) {
      tmp.achievements.keepCapture = dataResult[i].current
      continue
    }
    if (dataResult[i].id === 303) {
      tmp.achievements.objectiveCapture = dataResult[i].current
      continue
    }
    if (dataResult[i].id === 306) {
      tmp.achievements.supplySpentRepair = dataResult[i].current
      continue
    }
    if (dataResult[i].id === 310) {
      tmp.achievements.campDefend = dataResult[i].current
      continue
    }
    if (dataResult[i].id === 313) {
      tmp.achievements.stoneMistDefend = dataResult[i].current
      continue
    }
    if (dataResult[i].id === 316) {
      tmp.achievements.keepDefend = dataResult[i].current
      continue
    }
    if (dataResult[i].id === 319) {
      tmp.achievements.objectiveDefend = dataResult[i].current
      continue
    }
    if (dataResult[i].id === 322) {
      tmp.achievements.towerDefend = dataResult[i].current
    }
  }

  return tmp
}

async function getCharacters (tmp, account) {
  let dataRequest = await rp({ uri: 'https://api.guildwars2.com/v2/characters?access_token=' + account.apiKey, resolveWithFullResponse: true }).catch((err) => { return JSON.parse(err.error) })
  requests = custom.bumpRequests('controller_wvwStats', requests)
  if (typeof dataRequest.text !== 'undefined') {
    tmp.error = true
    tmp.errorMsg = dataRequest.text
    tmp.characters = []
    return tmp
  }
  tmp.characters = JSON.parse(dataRequest.body)
  return tmp
}

async function getCharacter (tmp, account, character) {
  let dataRequest = await rp({ uri: 'https://api.guildwars2.com/v2/characters/' + character + '/core?access_token=' + account.apiKey, resolveWithFullResponse: true }).catch((err) => { return JSON.parse(err.error) })
  requests = custom.bumpRequests('controller_wvwStats', requests)
  if (typeof dataRequest.text !== 'undefined') {
    tmp.error = true
    tmp.errorMsg = dataRequest.text
    tmp.characters = []
    return tmp
  }
  let dataResult = JSON.parse(dataRequest.body)
  if (typeof tmp.characterDataAccount === 'undefined') {
    tmp.characterDataAccount = {}
  }
  tmp.characterDataAccount[dataResult.created + '_' + character] = {
    age: dataResult.age,
    deaths: dataResult.deaths
  }

  if (typeof tmp.characterData === 'undefined') {
    tmp.characterData = {}
  }
  tmp.characterData[character] = {
    age: dataResult.age,
    deaths: dataResult.deaths
  }
  return tmp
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

async function dbController (db, accountsArray, wvwStatsArray, processedStats) {
  if (typeof accountsArray !== 'undefined') {
    for (let i = 0; i < accountsArray.arrays + 1; i++) {
      if (accountsArray[i].length > 0) {
        await db.collection('wvwStatsManager').bulkWrite(accountsArray[i], { ordered: false }).catch((err) => { console.log('error', 'settingCharacters: ' + err) })
      }
    }
    timer.accountsArray = (Date.now() - startTimer) / 1000
  }
  if (typeof wvwStatsArray !== 'undefined') {
    for (let i = 0; i < wvwStatsArray.arrays + 1; i++) {
      if (wvwStatsArray[i].length > 0) {
        await db.collection('wvwStatsRaw').bulkWrite(wvwStatsArray[i], { ordered: false }).catch((err) => { console.log('error', 'settingitemsArray: ' + err) })
      }
    }
    timer.wvwStatsArray = (Date.now() - startTimer) / 1000
  }
  if (typeof processedStats !== 'undefined') {
    for (let i = 0; i < processedStats.arrays + 1; i++) {
      if (processedStats[i].length > 0) {
        await db.collection('wvwStats').bulkWrite(processedStats[i], { ordered: false }).catch((err) => { console.log('error', 'settingitemsArray: ' + err) })
      }
    }
    timer.processedStats = (Date.now() - startTimer) / 1000
  }
}

async function processRawStats (db, accounts) {
  let updateArray = []
  for (let i = 0; i < accounts.length; i++) {
    let stats = await db.collection('wvwStatsRaw').find({ character: accounts[i].id }).toArray().catch((err) => { console.log('error', err) })
    let statsSorted = sorting(stats, 'time')
    let differenceData = {}
    for (let j = 0; j < statsSorted.length; j++) {
      if (j + 1 < statsSorted.length) {
        let time0 = statsSorted[j + 1].time
        time0 = time0.slice(0, 10)

        if (typeof differenceData[time0] === 'undefined') {
          differenceData[time0] = {
            id: time0 + '_' + statsSorted[j].character,
            date: new Date(new Date(time0).setUTCHours(0, 0, 0, 0)).toISOString(),
            character: statsSorted[j].character,
            age: 0,
            wvw_rank: 0,
            kills: 0,
            yakDefend: 0,
            yakCapture: 0,
            campCapture: 0,
            stoneMistCapture: 0,
            towerCapture: 0,
            keepCapture: 0,
            objectiveCapture: 0,
            supplySpentRepair: 0,
            campDefend: 0,
            stoneMistDefend: 0,
            keepDefend: 0,
            objectiveDefend: 0,
            towerDefend: 0,
            characters: {}
          }
        }

        differenceData[time0].age += statsSorted[j + 1].age - statsSorted[j].age
        differenceData[time0].wvw_rank += statsSorted[j + 1].wvw_rank - statsSorted[j].wvw_rank
        differenceData[time0].kills += statsSorted[j + 1].achievements.kills - statsSorted[j].achievements.kills
        differenceData[time0].yakDefend += statsSorted[j + 1].achievements.yakDefend - statsSorted[j].achievements.yakDefend
        differenceData[time0].yakCapture += statsSorted[j + 1].achievements.yakCapture - statsSorted[j].achievements.yakCapture
        differenceData[time0].campCapture += statsSorted[j + 1].achievements.campCapture - statsSorted[j].achievements.campCapture
        differenceData[time0].stoneMistCapture += statsSorted[j + 1].achievements.stoneMistCapture - statsSorted[j].achievements.stoneMistCapture
        differenceData[time0].towerCapture += statsSorted[j + 1].achievements.towerCapture - statsSorted[j].achievements.towerCapture
        differenceData[time0].keepCapture += statsSorted[j + 1].achievements.keepCapture - statsSorted[j].achievements.keepCapture
        differenceData[time0].objectiveCapture += statsSorted[j + 1].achievements.objectiveCapture - statsSorted[j].achievements.objectiveCapture
        differenceData[time0].supplySpentRepair += statsSorted[j + 1].achievements.supplySpentRepair - statsSorted[j].achievements.supplySpentRepair
        differenceData[time0].campDefend += statsSorted[j + 1].achievements.campDefend - statsSorted[j].achievements.campDefend
        differenceData[time0].stoneMistDefend += statsSorted[j + 1].achievements.stoneMistDefend - statsSorted[j].achievements.stoneMistDefend
        differenceData[time0].keepDefend += statsSorted[j + 1].achievements.keepDefend - statsSorted[j].achievements.keepDefend
        differenceData[time0].objectiveDefend += statsSorted[j + 1].achievements.objectiveDefend - statsSorted[j].achievements.objectiveDefend
        differenceData[time0].towerDefend += statsSorted[j + 1].achievements.towerDefend - statsSorted[j].achievements.towerDefend

        let characters = Object.keys(statsSorted[j + 1].characterData)
        for (let k = 0; k < characters.length; k++) {
          if (typeof differenceData[time0].characters[characters[k]] === 'undefined') {
            differenceData[time0].characters[characters[k]] = { age: 0, deaths: 0 }
          }
          let age = 0
          let deaths = 0
          if (typeof statsSorted[j].characterData[characters[k]] !== 'undefined') {
            age = statsSorted[j].characterData[characters[k]].age
            deaths = statsSorted[j].characterData[characters[k]].deaths
          }
          differenceData[time0].characters[characters[k]].age += statsSorted[j + 1].characterData[characters[k]].age - age // || statsSorted[j + 1].characterData[characters[k]].age || 0
          differenceData[time0].characters[characters[k]].deaths += statsSorted[j + 1].characterData[characters[k]].deaths - deaths // || statsSorted[j + 1].characterData[characters[k]].deaths || 0
        }
      }
    }

    // clearing out misc data
    let days = Object.keys(differenceData)
    for (let j = 0; j < days.length; j++) {
      let categories = Object.keys(differenceData[days[j]])
      for (let k = 0; k < categories.length; k++) {
        if (differenceData[days[j]][categories[k]] === 0) {
          delete differenceData[days[j]][categories[k]]
        }
        if (categories[k] === 'characters') {
          let characters = Object.keys(differenceData[days[j]][categories[k]])
          for (let l = 0; l < characters.length; l++) {
            if (differenceData[days[j]][categories[k]][characters[l]].age === 0) {
              delete differenceData[days[j]][categories[k]][characters[l]]
            }
          }
        }
      }
      if (Object.keys(differenceData[days[j]]).length > 4) {
        updateArray.push(differenceData[days[j]])
      }
    }
  }
  return [dataToDbArray(updateArray, 25000)]
}

function sorting (array, attribute, reverse) {
  return array.sort(function (a, b) {
    let attrA = a[attribute]
    let attrB = b[attribute]

    if (reverse) {
      if (attrA < attrB) { return 1 }
      if (attrA > attrB) { return -1 }
    } else {
      if (attrA < attrB) { return -1 }
      if (attrA > attrB) { return 1 }
    }

    return 0
  })
}

async function deleteOlderData (db, accounts) {
  for (let i = 0; i < accounts.length; i++) {
    let character = accounts[i].id
    await db.collection('wvwStatsRaw').deleteMany({ character: character, time: { $lt: oneWeekAgo } }).catch((err) => { console.log('error', err) })
  }
}

function compareLastData (oldData, newData) {
  if (typeof oldData === 'undefined' || typeof newData === 'undefined') { return false }
  // if they have equal values it returrns true.
  let equality = true
  let mainKeys = ['world', 'commander', 'wvw_rank']
  let achievmentKeys = ['kills', 'yakDefend', 'yakCapture', 'campCapture', 'towerCapture', 'keepCapture', 'objectiveCapture', 'supplySpentRepair', 'campDefend', 'stoneMistDefend', 'keepDefend', 'objectiveDefend', 'towerDefend']

  for (let i = 0; i < mainKeys.length; i++) {
    if (typeof oldData[mainKeys[i]] !== 'undefined' && typeof newData[mainKeys[i]] !== 'undefined') {
      if (oldData[mainKeys[i]] !== newData[mainKeys[i]]) {
        equality = false
        break
      }
    }
  }
  if (typeof oldData.achievements !== 'undefined' && typeof newData.achievements !== 'undefined') {
    for (let i = 0; i < achievmentKeys.length; i++) {
      if (typeof oldData.achievements[achievmentKeys[i]] !== 'undefined' && typeof newData.achievements[achievmentKeys[i]] !== 'undefined') {
        if (oldData.achievements[achievmentKeys[i]] !== newData.achievements[achievmentKeys[i]]) {
          equality = false
          break
        }
      }
    }
  }
  return equality
}
