/*
  This handles everything that needs to be updated, independant of build
*/

import {array_to_keyed_object, chunkArray} from "./functions"
import Proxy from "../classes/Proxy"
import {PG_Manager} from "../config/db"
import { achievements, currencies, item, skins, recipes, item_stats } from "../config/db_entities"
import {EntityTarget} from "typeorm";

const proxy = new Proxy()

let end_messages = [];

controller().then(() => console.log("Complete")).catch((err) => console.log(err))

async function controller (full_refresh?:boolean) {
  let timer = Date.now();

  let pg = new PG_Manager();
  await pg.lift()

  if (!full_refresh){
    // run in paralell
    let running = [
      controller_general<achievements>(pg, "https://api.guildwars2.com/v2/achievements", "achievements", achievements, 170, full_refresh),
      controller_general<currencies>(pg, "https://api.guildwars2.com/v2/currencies", "currencies", currencies, 170, full_refresh),
      controller_general<item>(pg, "https://api.guildwars2.com/v2/items", "items", item, 170, full_refresh),
      controller_general<skins>(pg, "https://api.guildwars2.com/v2/skins", "skins", skins, 170, full_refresh),

      controller_general<recipes>(pg, "https://api.guildwars2.com/v2/recipes", "recipes", recipes, 170, full_refresh),
      controller_general<item_stats>(pg, "https://api.guildwars2.com/v2/itemstats", "item_stats", item_stats, 170, full_refresh),
    ]

    await Promise.all(running).then(()=>{console.log("Incremental Complete")})
  }else{
    // in series
    await controller_general<achievements>(pg, "https://api.guildwars2.com/v2/achievements", "achievements", achievements, 170, full_refresh)
    await controller_general<currencies>(pg, "https://api.guildwars2.com/v2/currencies", "currencies", currencies, 170, full_refresh)
    await controller_general<item>(pg, "https://api.guildwars2.com/v2/items", "items", item, 170, full_refresh)
    await controller_general<skins>(pg, "https://api.guildwars2.com/v2/skins", "skins", skins, 170, full_refresh)

    await controller_general<recipes>(pg, "https://api.guildwars2.com/v2/recipes", "recipes", recipes, 170, full_refresh)
    await controller_general<item_stats>(pg, "https://api.guildwars2.com/v2/itemstats", "item_stats", item_stats, 170, full_refresh)
  }

  let total_time =  (Date.now() - timer) / 1000;
  end_messages.push({migration: "Total", items: 0, time: total_time})

  console.table(end_messages)

  await pg.down();
}

export async function controller_general<T>(pg:PG_Manager, baseURL: string, controller: string, table: EntityTarget<T>, perQuery: number, full_refresh?:boolean){
  let timer = Date.now();

  // this gets both the previous ID's and the latest from teh api
  let idStr = await get_id_strings<T>(pg, table, baseURL, perQuery, full_refresh);

  let results = await get_endpoint_data<T> (idStr, baseURL);

  await pg.update_bulk<T>(table, results);

  let total_time =  (Date.now() - timer) / 1000;

  // to be outputed when the indivual migration is finished
  console.log(`${controller}: ${results.length} items in ${total_time}s`)

  // to be displayed at the end as a table
  end_messages.push({migration: controller, items: results.length, time: total_time})
}

// this gets the ids and puts them in teh correct format
export async function get_id_strings<T>(pg: PG_Manager, table: EntityTarget<T>, baseURL: string, perQuery: number, full_refresh?:boolean): Promise<string[]>{
  // get current
  let existing;
  if (!full_refresh){
    // when not a full refresh only get teh enw items
    existing = await pg.get_items<T>(table, {}, ["id"])
        .then((results) => array_to_keyed_object(results, "id"))
        .catch(err => {console.log(err); return {}})
  }else{
    // on a full refresh grab all items
    existing = {};
  }


  // get new
  let initial = await proxy.get(baseURL).catch(err => {console.log("err"); return err})
  if (typeof initial === 'undefined' || initial.status !== 200 || typeof initial.data === 'undefined' || typeof initial.data.text !== 'undefined') {
    // provide blank here
    initial = {data: []}
  }

  let ids = [];
  // merge
  let ids_tmp: number[] = initial.data
  for (let i = 0; i < ids_tmp.length; i++) {
    if(typeof existing[ids_tmp[i]] === "undefined"){
      ids.push(ids_tmp[i])
    }
  }

  let idsStr = []
  let tmp = []
  for (let i = 0; i < ids.length; i++) {
    if (tmp.length < perQuery) {
      tmp.push(ids[i])
    } else {
      idsStr.push(tmp.join(','))
      tmp = [ids[i]]
    }
  }
  if (tmp.length > 0) {
    idsStr.push(tmp.join(','))
  }

  return idsStr;
}

export async function get_endpoint_data<T>(idsStrs: string[], baseURL:string):Promise<T[]> {
  let details:T[] = []

  // if not then batch it inhouse
  let chunked = chunkArray (idsStrs, 50)
  for(let i=0;i<chunked.length;i++){
    let promises = idsStrs.map(async (idStr) => {
      await get_endpoint_data_sub<T>(idStr, baseURL)
          .then((result) => {details.push(...result)})
          .catch((err) => {console.log(err)});
    })
    await Promise.all(promises)
  }

  return details
}

export async function get_endpoint_data_sub<T>(idStr:string, baseURL:string):Promise<T[]> {
  let initial = await proxy.get(`${baseURL}?ids=${idStr}`).catch(err => {console.log("err"); return err})

  if (typeof initial === 'undefined' || initial.status >= 400  || typeof initial.data === 'undefined' || typeof initial.data.text !== 'undefined') {
    return []
  }

  return initial.data
}