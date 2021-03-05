import { runScript } from "./functions"
import Proxy from "../classes/Proxy"
import { PG_Manager } from "../config/db"
import { build } from "../config/db_entities"

const proxy = new Proxy()

controller().then(() => console.log("Complete")).catch((err) => console.log(err))
async function controller () {
  let build_result = await proxy.get(`https://api.guildwars2.com/v2/build`).catch(err => {console.log(err);return {status:500}})
  if (typeof build_result === 'undefined' || build_result.status !== 200 || typeof build_result.data === 'undefined' || typeof build_result.data.text !== 'undefined') {  return  }
  let build_server:build = build_result.data

  let pg =  new PG_Manager();
  await pg.lift()

  let build_own = await pg.get_items<build>(build, {id:build_server.id})

  let runScripts = false
  let newBuild = false;
  if (build_own.length === 0) {
    await pg.update_bulk<build>(build, [{id: build_server.id}])

    // run teh gemstore script on a new build
    await runScript('./build/src/JS/controller_gemstore.js', "Finished Gemstore", [build_server.id])

    runScripts = true
    newBuild = true
  }

  if (build_own.length === 1) {
    runScripts = calculateRunScript (build_own[0])
  }

  if(runScripts){
    await scriptController(newBuild)
  }

  await pg.down();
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

function calculateRunScript (current_build: build): boolean{
  let timeGapMin = Math.floor(((Date.now() - current_build[0].epoch) / 1000) / 60)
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