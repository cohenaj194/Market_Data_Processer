let custom = require('silveress_custom')
let functions = require('../JS/functions')

mainFunction(
  process.argv[3],
  process.argv[4],
  process.argv[5],
  process.argv[6],
  process.argv[2],
  process.argv[7],
)

async function mainFunction(baseURL, controller, collection, perQuery, patch, accessor){
  let startTimer = Date.now()
  let timer = {}
  let requests = { requests: { count: 0, times: {} } }
  //let ids, results, allInfo
  let allInfo, results, ids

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

  let existingItems
  if(controller === "controller_listings"){
    existingItems = await functions.getExistingItems(
      db,
      'allInfo',
      { marketable: true },
      { id: 1, month_sell_max: 1, month_sell_avg: 1, week_sell_avg: 1, buy_price: 1, sell_price: 1, buy_cutoff_price: 1, sell_cutoff_price: 1 }
    )
  }

  [results, requests, allInfo] = await functions.getDetailsController (idStr, baseURL, controller, requests, existingItems);
  timer.results = (Date.now() - startTimer) / 1000;

  results = []
  // deleteDate
  if(controller === "controller_listings"){
    for(let i=0;i<results.length;i++){
      results[i].deleteDate = new Date(results[i].iso).getTime()
    }
  }

  let dbArray = custom.dataToDbArray(results,25000, accessor, { firstAdded: new Date().toISOString() });
  timer.dbArray = (Date.now() - startTimer) / 1000;

  await functions.addToDB (db, collection,  dbArray);

  if(allInfo.length >0){
    // for allInfo if it is filled
    let allInfoArray = custom.dataToDbArray(allInfo,25000, "id", { firstAdded: new Date().toISOString() });
    timer.allInfoArray = (Date.now() - startTimer) / 1000;
    await functions.addToDB (db, "allInfo",  allInfoArray);
  }

  timer.addToDB = (Date.now() - startTimer) / 1000;
  timer.finish = (Date.now() - startTimer) / 1000;

  await functions.logging(db, controller, timer, requests);

  await functions.disconnectFromDB (client);
}