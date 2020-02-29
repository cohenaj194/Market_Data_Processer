let rp = require('request-promise-native')
let custom = require('silveress_custom')
let functions = require('../JS/functions')

let startTimer = Date.now()
let timer = {}
let requests = { requests: { count: 0, times: {} } }

controller()
async function controller () {
  let [db, client] = await functions.connectToDB ();
  timer.connection = (Date.now() - startTimer) / 1000

  let result = await custom.getURL(rp, 'https://api.guildwars2.com/v2/build')
  if (typeof result.body === 'undefined' || typeof result.error !== 'undefined') { return null }
  let serverBuild = JSON.parse(result.body)
  requests = custom.bumpRequests('controller_build', requests)

  const build = await db.collection('build').find({ id: { $eq: serverBuild.id } }).project({ _id: 0 }).toArray().catch((err) => { console.log('error', err) })
  timer.getBuild = (Date.now() - startTimer) / 1000

  let iso = new Date().toISOString()
  let runScripts = false
  let newBuild = false

  if (build.length === 0) {
    let tmp = { id:serverBuild.id, iso: iso, epoch: Date.parse(iso) }
    await db.collection('build').insertOne(tmp).catch((err) => { console.log('error', err) })

    // run teh gemstore script on a new build
    functions.runScript('./controller_gemstore.js', "Finished Gemstore", [serverBuild.id])

    runScripts = true
    newBuild = true
  }

  if (build.length === 1) {
    runScripts = calculateRunScript (iso, build)
  }

  if(runScripts){
    await scriptController(newBuild, db)
  }
  timer.finish = (Date.now() - startTimer) / 1000

  await functions.logging(db, "controller_build", timer, requests);
  await functions.disconnectFromDB (client);
}

async function scriptController (newBuild) {
  let data = [
    {
      successMsg:"Finished Achievements",
      url:"https://api.guildwars2.com/v2/achievements",
      controller: "controller_achievements",
      collection:"achievements",
      queryLength:170,
      id:"id"
    },
    {
      successMsg:"Finished Currencies",
      url:"https://api.guildwars2.com/v2/currencies",
      controller: "controller_currencies",
      collection:"currencies",
      queryLength:170,
      id:"id"
    },
    {
      successMsg:"Finished Items",
      url:"https://api.guildwars2.com/v2/items",
      controller: "controller_items",
      collection:"items",
      queryLength:170,
      id:"id"
    },
    {
      successMsg:"Finished Skins",
      url:"https://api.guildwars2.com/v2/skins",
      controller: "controller_skins",
      collection:"skins",
      queryLength:170,
      id:"id"
    },
    {
      successMsg:"Finished Recipes",
      url:"https://api.guildwars2.com/v2/recipes",
      controller: "controller_recipes",
      collection:"recipes",
      queryLength:170,
      id:"id"
    },
    {
      successMsg:"Finished Item Stats",
      url:"https://api.guildwars2.com/v2/itemstats",
      controller: "controller_itemStats",
      collection:"itemStats",
      queryLength:170,
      id:"id"
    },
  ]
  for(let i=0;i<data.length;i++){
    let params = [newBuild, data[i].url, data[i].controller, data[i].collection, data[i].queryLength, data[i].id]
    functions.runScript('./controller_general.js', data[i].successMsg, params)
  }
  // run the localisation
  functions.runScript('./controller_locale.js', "Finished Locale", [newBuild])
}

function calculateRunScript (iso, build){yarn
  let timeGapMin = Math.floor(((Date.parse(iso) - build[0].epoch) / 1000) / 60)
  let run = 0

  if (
        timeGapMin <= 2
    || (timeGapMin >= 30  && timeGapMin < 60    && timeGapMin % 3 === 0)
    || (timeGapMin >= 60  && timeGapMin < 180   && timeGapMin % 7 === 0)
    || (timeGapMin >= 180 && timeGapMin < 360   && timeGapMin % 15 === 0)
    || (timeGapMin >= 360 && timeGapMin < 720   && timeGapMin % 30 === 0)
    || (timeGapMin >= 720 && timeGapMin < 1440  && timeGapMin % 60 === 0)
    || (timeGapMin > 1440                       && timeGapMin % 1440 === 0)
  ) {run += 1}

  return run > 0
}