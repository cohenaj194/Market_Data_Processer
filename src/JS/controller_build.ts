import {runScript, logging} from "./functions"
import { liftDB } from "../config/db"
import Proxy from "../classes/Proxy"
import {Logger} from "../classes/Logger"

const proxy = new Proxy()
const logger = new Logger()

let startTimer = Date.now()
let timer = {}
let requests = { requests: { count: 0, times: {} } }

controller().then(() => console.log("Complete")).catch((err) => logger.console(err))
async function controller () {
  let {db, client} = await liftDB()
  timer["connection"] = (Date.now() - startTimer) / 1000

  let result = await proxy.get(`https://api.guildwars2.com/v2/build`).catch(err => {logger.console(err);return {status:500}})
  if (typeof result === 'undefined' || result.status !== 200 || typeof result.data === 'undefined' || typeof result.data.text !== 'undefined') { await client.close(); return  }
  let serverBuild = result.data

  const build = await db.collection('build').find({ id: { $eq: serverBuild.id } }).project({ _id: 0 }).toArray().catch(err => {logger.console(err); return []})
  timer["getBuild"] = (Date.now() - startTimer) / 1000

  let iso = new Date().toISOString()
  let runScripts = false
  let newBuild = false

  if (build.length === 0) {
    let tmp = { id:serverBuild.id, iso: iso, epoch: Date.parse(iso) }
    await db.collection('build').insertOne(tmp).catch(err => {logger.console(err); return []})

    // run teh gemstore script on a new build
    await runScript('./build/src/JS/controller_gemstore.js', "Finished Gemstore", [serverBuild.id])

    runScripts = true
    //newBuild = true
  }

  if (build.length === 1) {
    runScripts = calculateRunScript (iso, build)
  }

  if(runScripts){
    await scriptController(newBuild)
  }
  timer["finish"] = (Date.now() - startTimer) / 1000

  await logging(db, "controller_build", timer, requests);
  await client.close()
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

  let running = []
  for(let i=0;i<data.length;i++){
    let params = [newBuild, data[i].url, data[i].controller, data[i].collection, data[i].queryLength, data[i].id]
    running.push(runScript('./build/src/JS/controller_general.js', data[i].successMsg, params))
  }
  // run the localisation
  running.push(runScript('./build/src/JS/controller_locale.js', "Finished Locale", [newBuild]))

  await Promise.all(running).then(()=>{console.log("here")})
}

function calculateRunScript (iso, build){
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