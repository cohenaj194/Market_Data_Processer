import {Ctx} from "../Gw2_API";
import {defaultPath} from '../JS/functions';
import {All_Info} from "../config/db_entities"

export const Items = (ctx: Ctx) =>  {
  const {database,server} = ctx;

  let active = { beautify: true, fields: true, project: true, filter: true, ids: false, itemID: false, start: false, end: false }
  let defaultFields = 'id,name,lastUpdate,buy_quantity,buy_price,sell_quantity,sell_price'
  let defaultFind = { name: { $exists: true }, marketable: true }

  server.get('/gw2/v1/items/csv', async (req, res, next) => {
    await defaultPath(database, req, res, All_Info, req.url, active, defaultFields, 'csv', defaultFind)
    next()
  })

  server.get('/gw2/v1/items/json', async (req, res, next) => {
    await defaultPath(database, req, res, All_Info, req.url, active, defaultFields, undefined, defaultFind)
    next()
  })

  server.get('/gw2/v1/items/feed/:type', async (req, res, next) => {
    await defaultPath(database, req, res, All_Info, req.url, active, defaultFields, "feed", undefined, {firstAdded: -1})
    next()
  })

  server.get('/gw2/v1/items/json/:sorting', async (req, res, next) => {
    let sorting = req.params.sorting.toString().toLowerCase()
    let defaultSort = {}
    switch (sorting) {
      case 'new': { defaultSort['firstAdded'] = -1; break }
      case 'old': { defaultSort['firstAdded'] = 1; break }
      default: { defaultSort['id'] = 1 }
    }
    await defaultPath(database, req, res, All_Info, req.url, active, defaultFields, undefined, defaultFind, defaultSort)
    next()
  })

  server.get('/gw2/v1/items/keys', async (req, res, next) => {
    await defaultPath(database, req, res, All_Info, req.url, active, defaultFields, 'key')
    next()
  })
}
