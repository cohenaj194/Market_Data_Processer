let functions = require('../JS/functions')
let custom = require('silveress_custom')

mainFunction(
  "https://api.guildwars2.com/v2/commerce/listings",
  "controller_listings",
  // TODO: Modify to put it into marketDataArchive
  "marketDataArchive_test",
  150,
)

let startTimer = Date.now()
async function mainFunction(baseURL, controller, collection, perQuery){
  let timer, db, client, ids, requests, idStr, existingItems, results, allInfo, compressed, compressedResults, allInfoArray

  timer = {};
  requests = { requests: { count: 0, times: {} } };
  timer.controller = controller;

  [db, client] = await functions.connectToDB ();
  timer.connection = (Date.now() - startTimer) / 1000;

  [ids, requests] = await functions.getIDs ({}, baseURL, controller, requests);
  timer.ids = (Date.now() - startTimer) / 1000;

  idStr = functions.getIDStrings (ids, perQuery);
  timer.idStr = (Date.now() - startTimer) / 1000;

  existingItems = await functions.getExistingItems(db, 'allInfo', { marketable: true }, { id: 1, month_sell_max: 1, month_sell_avg: 1, week_sell_avg: 1, buy_price: 1, sell_price: 1, buy_cutoff_price: 1, sell_cutoff_price: 1 });
  timer.existingItems = (Date.now() - startTimer) / 1000;

  [results, requests, allInfo] = await functions.getDetailsController (idStr, baseURL, controller, requests, existingItems);
  timer.getDetailsController = (Date.now() - startTimer) / 1000;

  compressed = compressItem(results)
  timer.compressed = (Date.now() - startTimer) / 1000;

  compressedResults = custom.dataToDbArray(compressed, 25000, 'id')
  await functions.addToDB (db, collection,  compressedResults)
  timer.dbArray = (Date.now() - startTimer) / 1000;

  if(allInfo.length >0){
    allInfoArray = custom.dataToDbArray(allInfo,25000, "id", { firstAdded: new Date().toISOString() });
    timer.allInfoArray = (Date.now() - startTimer) / 1000;
    await functions.addToDB (db, "allInfo",  allInfoArray);
    timer.addToDB = (Date.now() - startTimer) / 1000;
  }

  timer.finish = (Date.now() - startTimer) / 1000;

  await functions.logging(db, controller, timer, requests);

  await functions.disconnectFromDB (client);
}

function compressItem (marketData) {
  let tmp = []
  let currentTime = new Date().toISOString()
  for (let i = 0; i < marketData.length; i++) {
    console.log(new Date(functions.dateAgo("hours", -3)).getTime())
    marketData[i].deleteDate = new Date(functions.dateAgo("hours", -3)).getTime()
    marketData[i].type = "minute"
    marketData[i].date = currentTime
    //tmp.push(marketData[i])
  }
  return tmp
}