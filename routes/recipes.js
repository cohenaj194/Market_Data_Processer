let functions = require('../JS/functions')

module.exports = function (ctx) {
  const db = ctx.db
  const server = ctx.server

  let active = { beautify: true, fields: true, project: true, filter: true, ids: false, start: false, end: false }
  let defaultFind = {}

  server.get('/gw2/v1/recipes/csv', async (req, res, next) => {
    let collection = 'recipeInfo'
    let defaultFields = 'id,createdBy,output,outputQuantity,item_1_id,item_1_quantity,item_2_id,item_2_quantity,item_3_id,item_3_quantity,item_4_id,item_4_quantity,lastUpdated'

    await functions.defaultPath(db, req, res, collection, req.url, active, defaultFields, 'csv', defaultFind)
    next()
  })

  server.get('/gw2/v1/recipes/json', async (req, res, next) => {
    let collection = 'recipeInfo'
    let defaultFields = 'id,createdBy,output,outputQuantity,item_1_id,item_1_quantity,item_2_id,item_2_quantity,item_3_id,item_3_quantity,item_4_id,item_4_quantity,lastUpdated'

    await functions.defaultPath(db, req, res, collection, req.url, active, defaultFields, undefined, defaultFind)
    next()
  })

  // V2 recipes
  server.get('/gw2/v2/recipes', async (req, res, next) => {
    let collection = 'recipes'
    let defaultFields = 'id,chat_link,disciplines,firstAdded,flags,ingredients,min_rating,output_item_count,output_item_id,time_to_craft_ms,type,lastUpdated'

    await functions.defaultPath(db, req, res, collection, req.url, active, defaultFields, undefined, defaultFind)
    next()
  })

  server.get('/gw2/v2/recipes/csv', async (req, res, next) => {
    let collection = 'recipes'
    let defaultFields = 'id,createdBy,output,outputQuantity,item_1_id,item_1_quantity,item_2_id,item_2_quantity,item_3_id,item_3_quantity,item_4_id,item_4_quantity,lastUpdated'

    let defaultHeaders = true
    const transform = (row) => {
      let result = {
        id: row.id,
        lastUpdated: row.lastUpdated,
        output_item_id: row.output_item_id,
        output_item_count: row.output_item_count,
        disciplines: row.disciplines.join(","),
        time_to_craft_ms: row.time_to_craft_ms,
        type: row.type,
        min_rating: row.min_rating
      }
      for(let i=0;i<5;i++){
        result[i+1 + "_itemID"] = ""
        result[i+1 + "_count"] = ""

        if(typeof row.ingredients[i] !== "undefined"){
          result[i+1 + "_itemID"] = row.ingredients[i].item_id
          result[i+1 + "_count"] = row.ingredients[i].count
        }
      }
      return result
    }

    await functions.defaultPath(db, req, res, collection, req.url, active, defaultFields, 'csv', defaultFind, undefined, defaultHeaders, transform)
    next()
  })
}
