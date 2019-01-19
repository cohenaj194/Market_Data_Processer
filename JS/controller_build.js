let startTimer = Date.now()

const rp = require('request-promise-native')
const mongodb = require('mongodb').MongoClient
const childProcess = require('child_process')
const config = require('../config')
const custom = require('silveress_custom')
const dataJson = require('../data')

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

  let serverBuild = await getURL('https://api.guildwars2.com/v2/build')
  bumpRequests('controller_build')

  const build = await db.collection('build').find({ id: { $eq: serverBuild.id } }).project({ _id: 0 }).toArray().catch((err) => { console.log('error', err) })
  timer.getBuild = (Date.now() - startTimer) / 1000

  let iso = new Date().toISOString()
  let epoch = Date.parse(iso)

  if (build.length === 0) {
    let tmp = {}
    tmp.id = serverBuild.id
    tmp.iso = iso
    tmp.epoch = epoch

    db.collection('build')
      .insertOne(tmp)
      .catch((err) => { console.log('error', err) })

    await scriptController(true, db)
  }

  if (build.length === 1) {
    let timeGapMin = Math.floor(((epoch - build[0].epoch) / 1000) / 60)
    let run = 0

    if (timeGapMin >= 1 && timeGapMin < 30) {
      run += 1
    }
    if (timeGapMin >= 30 && timeGapMin < 60 && timeGapMin % 3 === 0) {
      run += 1
    }
    if (timeGapMin >= 60 && timeGapMin < 180 && timeGapMin % 7 === 0) {
      run += 1
    }
    if (timeGapMin >= 180 && timeGapMin < 360 && timeGapMin % 15 === 0) {
      run += 1
    }
    if (timeGapMin >= 360 && timeGapMin < 720 && timeGapMin % 30 === 0) {
      run += 1
    }
    if (timeGapMin >= 720 && timeGapMin < 1440 && timeGapMin % 60 === 0) {
      run += 1
    }
    if (timeGapMin > 1440 && timeGapMin % 1440 === 0) {
      run += 1
    }

    if (run > 0) {
      await scriptController(false, db)
    }
  }

  timer.finish = (Date.now() - startTimer) / 1000
  await custom.logToDB(db, dataJson.logDB, 'info', 'controller_build', 'success', timer, true)

  if (requests.requests.count > 0) {
    await custom.logToDB(db, 'monitoring', 'requests', 'controller_build', 'success', requests, true, 100)
  }

  client.close()
}

async function scriptController (newBuild) {
  timer.NewBuild = newBuild
  runScript('./controller_recipe.js', 'Finished Recipes', [newBuild])
  runScript('./controller_skin.js', 'Finished Skins', [newBuild])
  runScript('./controller_item.js', 'Finished Items', [newBuild])
  runScript('./controller_achievements.js', 'Finished Achievements', [newBuild])
}

function runScript (scriptPath, successMsg, parms) {
  let invoked = false
  let process = childProcess.fork(scriptPath, parms)

  process.on('exit', function (code) {
    if (invoked) { return } else { invoked = true }
    let err = code === 0 ? null : 'exit code ' + code
    if (err === null) { console.log('success', successMsg) } else { console.log('error', err) }
  })
}

async function getURL (url) { return rp(url).then((result) => { return JSON.parse(result) }).catch((err) => { console.log(err); return [] }) }

// runScript('./controller_recipe.js','Finished Recipes',[]);
