import {Ctx} from "../Gw2_API";
import {defaultPath} from '../JS/functions';

export const Misc = (ctx: Ctx) =>  {
  const {database,server} = ctx;

  let active = { beautify: true, fields: true, project: true, filter: true, ids: false, start: false, end: false }
  let collection = 'misc_raidMarketable'
  let defaultFields = 'row,cost,currency,gold,id'

  server.get('/gw2/v1/misc/raid/rewards', async (req, res, next) => {
    await defaultPath(database, req, res, collection, req.url, active, defaultFields, undefined, undefined, { row: 1 })
    next()
  })

  server.get('/gw2/v1/misc/raid/rewards/keys', async (req, res, next) => {
    await defaultPath(database, req, res, collection, req.url, active, defaultFields, 'key')
    next()
  })

  server.get('/gw2/v1/misc/festival', async (req, res, next) => {
    await defaultPath(database, req, res, "misc_festivals", req.url, active, "festival,year,start,end,type,id,quantity", undefined, undefined, { row: 1 })
    next()
  })

  server.get('/gw2/v1/misc/festival/keys', async (req, res, next) => {
    await defaultPath(database, req, res, "misc_festivals", req.url, active, defaultFields, 'key')
    next()
  })
}
