import { getIDs, getDetailsController, getIDStrings, logging, getExistingItems, getExistingIDs} from "./functions"
import { liftDB, addItemBulk, dataToDbArray } from "../config/db"
import {Logger} from "../classes/Logger"
const logger = new Logger()

mainFunction(
  process.argv[3],
  process.argv[4],
  process.argv[5],
  process.argv[6],
  process.argv[2],
  process.argv[7],
).then(() => console.log("Complete")).catch((err) => logger.console(err))

async function mainFunction(baseURL, controller, collection, perQuery, patch, accessor){
  let startTimer = Date.now()
  let timer = {}
  let requests = { requests: { count: 0, times: {} } }
  //let ids, results, allInfo

  timer["patch"] = patch
  timer["controller"] = controller

  let {db, client} = await liftDB()
  timer["connection"] = (Date.now() - startTimer) / 1000;

  let existing = await getExistingIDs(db, patch, collection);
  timer["existing"] = (Date.now() - startTimer) / 1000;

  let ids = await getIDs (baseURL, existing);
  timer["ids"] = (Date.now() - startTimer) / 1000;

  let idStr = getIDStrings (ids, perQuery);
  timer["idStr"] = (Date.now() - startTimer) / 1000;

  let existingItems
  if(controller === "controller_listings"){
    existingItems = await getExistingItems(
      db,
      'allInfo',
      { marketable: true },
      { id: 1, month_sell_max: 1, month_sell_avg: 1, week_sell_avg: 1, buy_price: 1, sell_price: 1, buy_cutoff_price: 1, sell_cutoff_price: 1 }
    )
  }

  let [results, allInfo] = await getDetailsController (idStr, baseURL, controller, existingItems);
  timer["results"] = (Date.now() - startTimer) / 1000;

  // deleteDate
  if(controller === "controller_listings"){
    for(let i=0;i<results.length;i++){
      results[i].deleteDate = new Date(results[i].iso).getTime()
    }
  }

  let dbArray = dataToDbArray(results,25000, accessor, { firstAdded: new Date().toISOString() });
  timer["dbArray"] = (Date.now() - startTimer) / 1000;

  await addItemBulk(db, collection,  dbArray);

  if(allInfo.length >0){
    // for allInfo if it is filled
    let allInfoArray = dataToDbArray(allInfo,25000, "id", { firstAdded: new Date().toISOString() });
    timer["allInfoArray"] = (Date.now() - startTimer) / 1000;
    await addItemBulk (db, "allInfo",  allInfoArray);
  }

  timer["addToDB"] = (Date.now() - startTimer) / 1000;
  timer["finish"] = (Date.now() - startTimer) / 1000;

  await logging(db, controller, timer, requests);

  await client.close()
}