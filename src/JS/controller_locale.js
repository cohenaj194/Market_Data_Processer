let custom = require('silveress_custom')
let functions = require('../JS/functions')

mainFunction(
  process.argv[2]
)
async function mainFunction(patch){
  let baseURL = "https://api.guildwars2.com/v2/items"
  let collection = "items"
  let controller = "controller_items"
  //let patch = "true"
  let perQuery = 180
  let accessor = "id"

  let locales = ["es", "de", "fr"]

  let startTimer = Date.now()
  let timer = {}
  let requests = { requests: { count: 0, times: {} } }
  let ids

  timer.patch = patch
  timer.controller = controller

  let [db, client] = await functions.connectToDB ();
  timer.connection = (Date.now() - startTimer) / 1000;

  let existing = await functions.getExistingIDs(db, patch, collection);
  timer.existing = (Date.now() - startTimer) / 1000;

  [ids, requests] = await functions.getIDs (existing, baseURL, controller, requests);
  timer.ids = (Date.now() - startTimer) / 1000;

  let idStr = functions.getIDStrings (ids, perQuery);
  timer.idStr = (Date.now() - startTimer) / 1000;

  let allData = []
  for(let i=0;i<locales.length;i++){
    let data;
    [data, requests] = await processForLang(locales[i],idStr, baseURL, controller, requests)
    allData.push(...data)

    if(i<locales.length -1){
      sleep(60000)
    }
  }
  timer.processForLang = (Date.now() - startTimer) / 1000;

  let processed = processData(allData)
  timer.processData = (Date.now() - startTimer) / 1000;

  let dbArray = custom.dataToDbArray(processed,25000, accessor, { firstAdded: new Date().toISOString() });
  timer.dbArray = (Date.now() - startTimer) / 1000;

  await functions.addToDB (db, "allInfo",  dbArray);
  timer.addToDB_allInfo = (Date.now() - startTimer) / 1000;

  timer.finish = (Date.now() - startTimer) / 1000;

  await functions.logging(db, controller, timer, requests);

  await functions.disconnectFromDB (client);
}

async function processForLang(lang,idStr, baseURL, controller, requests){
  let results

  // process idStr for the lang
  // add &lang=lang onto the end of each one
  let idStrLang = []
  for(let i=0;i<idStr.length;i++){
    idStrLang.push(idStr[i] + "&lang=" + lang)
  }

  // data = {}
  [results, requests] = await functions.getDetailsController (idStrLang, baseURL, controller, requests, undefined);

  let data = []
  // cycle through results
  for(let i=0;i<results.length;i++){
    let tmp = {id: results[i].id}
    tmp["name_"+ lang] = results[i].name
    tmp["description_"+ lang] = results[i].description
    data.push(tmp)
  }

  return [data, requests]
}

function processData(data){
  let items = {}
  let results = []

  for(let i=0;i<data.length;i++){
    if(!items[data[i].id]){
      items[data[i].id] = {}
    }
    // merges all arrays together
    items[data[i].id] = Object.assign(items[data[i].id], data[i])
  }

  let ids = Object.keys(items)

  for(let i=0;i<ids.length;i++){
    results.push(items[ids[i]])
  }
  return results
}

function sleep(milliseconds) {
  const date = Date.now();
  let currentDate = null;
  do {
    currentDate = Date.now();
  } while (currentDate - date < milliseconds);
}