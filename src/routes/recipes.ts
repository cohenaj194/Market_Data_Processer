import {Ctx} from "../config/routeController";
import {defaultPath} from '../JS/functions';

export const recipes = (ctx: Ctx) =>  {
  const {db,server} = ctx;

  let active = { beautify: true, fields: true, project: true, filter: true, ids: false, start: false, end: false }
  let defaultFind = {}

  // TODO: recipeInfo will be gone after the migration
  server.get('/gw2/v1/recipes/csv', async (req, res, next) => {
    let collection = 'recipeInfo'
    let defaultFields = 'id,createdBy,output,outputQuantity,item_1_id,item_1_quantity,item_2_id,item_2_quantity,item_3_id,item_3_quantity,item_4_id,item_4_quantity,lastUpdate'

    await defaultPath(db, req, res, collection, req.url, active, defaultFields, 'csv', defaultFind, undefined, undefined, undefined)
    next()
  })

  server.get('/gw2/v1/recipes/json', async (req, res, next) => {
    let collection = 'recipeInfo'
    let defaultFields = 'id,createdBy,output,outputQuantity,item_1_id,item_1_quantity,item_2_id,item_2_quantity,item_3_id,item_3_quantity,item_4_id,item_4_quantity,lastUpdate'

    await defaultPath(db, req, res, collection, req.url, active, defaultFields, undefined, defaultFind, undefined, undefined, undefined)
    next()
  })

  // V2 recipes
  server.get('/gw2/v2/recipes', async (req, res, next) => {
    let collection = 'recipes'
    let defaultFields = 'id,chat_link,disciplines,firstAdded,flags,ingredients,min_rating,output_item_count,output_item_id,time_to_craft_ms,type,lastUpdate'

    await defaultPath(db, req, res, collection, req.url, active, defaultFields, undefined, {id: {$gte:0}}, undefined, undefined, undefined)
    next()
  })

  server.get('/gw2/v2/recipes/csv', async (req, res, next) => {
    let collection = 'recipes'
    let defaultFields = undefined
    let defaultHeaders = true

    const transform = (row) => {
      let result = {
        id: row.id,
        createdBy: row.disciplines.join(","),
        output: row.output_item_id,
        outputQuantity: row.output_item_count,
        lastUpdate: undefined
      }
      for(let i=0;i<5;i++){
        result["item_"+ (i+1) + "_id"] = ""
        result["item_"+ (i+1)  + "_quantity"] = ""

        if(typeof row.ingredients[i] !== "undefined"){
          result["item_"+  (i+1)  + "_id"] = row.ingredients[i].item_id
          result["item_"+  (i+1)  + "_quantity"] = row.ingredients[i].count
        }
        if(i === 3){
          result.lastUpdate = row.lastUpdate
        }
      }
      return result
    }

    active.project = false
    await defaultPath(db, req, res, collection, req.url, active, defaultFields, 'csv', {id: {$gte:0}}, undefined, defaultHeaders, transform)
    next()
  })
}
