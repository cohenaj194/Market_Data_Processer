/*
  This handles everything that needs to update when the build changes
*/

import Proxy from "../classes/Proxy"
import { DB_Manager } from "../config/db"
import { Build } from "../config/db_entities"
import { db } from "../config/config"

const proxy = new Proxy()

controller().then(() => console.log("Complete")).catch((err) => console.log(err))
async function controller () {
  let build_result = await proxy.get(`https://api.guildwars2.com/v2/build`).catch(err => {console.log(err);return err})
  if (typeof build_result === 'undefined' || build_result.status !== 200 || typeof build_result.data === 'undefined' || typeof build_result.data.text !== 'undefined') {  return  }
  let build_server:Build = build_result.data

  let dbManager = new DB_Manager();
  await dbManager.lift(db.uri, db.database)

  let build_own = await dbManager.get_items(Build, {id:build_server.id})

  if (build_own.length === 0) {
    await dbManager.update_bulk(Build, [{id: build_server.id, iso: new Date().toISOString()}])
  }

  await dbManager.down();
}