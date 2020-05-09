let custom = require('silveress_custom')
let functions = require('../JS/functions')
let rp = require('request-promise-native')

mainFunction()
async function mainFunction(){
  let startTimer = Date.now()
  let timer = {}
  let requests = { requests: { count: 0, times: {} } }

  let forgeRecipes =  "https://raw.githubusercontent.com/gw2efficiency/custom-recipes/master/recipes.json"
  let result = await custom.getURL(rp, forgeRecipes, { gzip:true })
  if (
    typeof result.body === 'undefined'
    || typeof result.error !== 'undefined'
    || !custom.IsJsonString(result.body)
  ) {
   return
  }
  result = JSON.parse(result.body)

  for(let i=0;i<result.length;i++){
    // give ID
    result[i].id = (i+1) * -1
    // set type
    result[i].type = "MysticForge"
    // update lastUpdated
    result[i].lastUpdated = new Date().toISOString()
  }

  let collection = "recipes"
  let accessor = "id"

  let [db, client] = await functions.connectToDB ();
  timer.connection = (Date.now() - startTimer) / 1000;

  let dbArray = custom.dataToDbArray(result,25000, accessor, { firstAdded: new Date().toISOString() });
  timer.dbArray = (Date.now() - startTimer) / 1000;

  await functions.addToDB (db, collection,  dbArray);
  timer.addToDB = (Date.now() - startTimer) / 1000;


  timer.addToDB = (Date.now() - startTimer) / 1000;
  timer.finish = (Date.now() - startTimer) / 1000;

  await functions.logging(db, "controller_recipes_forge", timer, requests);

  await functions.disconnectFromDB (client);
}