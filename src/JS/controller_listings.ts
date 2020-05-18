import { getIDs, getDetailsController, getIDStrings, logging, getExistingItems, dateAgo} from "./functions"
import { liftDB, addItemBulk, dataToDbArray } from "../config/db"
import {Logger} from "../classes/Logger"
const logger = new Logger()

mainFunction(
  "https://api.guildwars2.com/v2/commerce/listings",
  "controller_listings",
  "marketDataArchiveTemp",
  175,
).then(() => console.log("Complete")).catch((err) => logger.console(err));

let startTimer = Date.now()
async function mainFunction(baseURL, controller, collection, perQuery){
  let timer, requests,  allInfoArray

  timer = {};
  requests = { requests: { count: 0, times: {} } };
  timer["controller"] = controller;

  let {db, client} = await liftDB()
  timer["connection"] = (Date.now() - startTimer) / 1000;

  let ids = await getIDs (baseURL);
  timer["ids"] = (Date.now() - startTimer) / 1000;

  let idStr = getIDStrings (ids, perQuery);
  timer["idStr"] = (Date.now() - startTimer) / 1000;

  let existingItems = await getExistingItems(db, 'allInfo', { marketable: true }, { id: 1, month_sell_max: 1, month_sell_avg: 1, week_sell_avg: 1, buy_price: 1, sell_price: 1, buy_cutoff_price: 1, sell_cutoff_price: 1 });
  timer["existingItems"] = (Date.now() - startTimer) / 1000;

  let [results, allInfo] = await getDetailsController (idStr, baseURL, controller, existingItems);
  timer["getDetailsController"] = (Date.now() - startTimer) / 1000;

  let compressed = compressItem(results)
  timer["compressed"] = (Date.now() - startTimer) / 1000;

  let compressedResults = dataToDbArray(compressed )
  await addItemBulk (db, collection,  compressedResults)
  timer["dbArray"] = (Date.now() - startTimer) / 1000;

  if(allInfo.length >0){
    allInfoArray = dataToDbArray(allInfo,25000, "id", { firstAdded: new Date().toISOString() });
    timer["allInfoArray"] = (Date.now() - startTimer) / 1000;
    await addItemBulk (db, "allInfo",  allInfoArray);
    timer["addToDB"] = (Date.now() - startTimer) / 1000;
  }

  timer.finish = (Date.now() - startTimer) / 1000;

  await logging(db, controller, timer, requests);

  await client.close()
}

function compressItem (marketData) {
  let tmp = []
  let currentTime = new Date().toISOString()
  for (let i = 0; i < marketData.length; i++) {
    marketData[i].deleteDate = new Date(dateAgo("hours", -3)).getTime()
    marketData[i].type = "minute"
    marketData[i].date = currentTime
    marketData[i].iso = currentTime
    marketData[i].lastUpdated = currentTime
    marketData[i].id = currentTime + '_' + marketData[i].itemID
    tmp.push(marketData[i])
  }
  return tmp
}