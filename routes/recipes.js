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
    let defaultHeaders = [
      { label: 'id', value: 'id' },
      { label: 'lastUpdated', value: 'lastUpdated' },
      { label: 'createdBy', value: 'csv.disciplines' },
      { label: 'output', value: 'output_item_id' },
      { label: 'outputQuantity', value: 'output_item_count' },
      { label: 'item_1_id', value: 'csv.ingredients.1.id' },
      { label: 'item_1_quantity', value: 'csv.ingredients.1.quantity' },
      { label: 'item_2_id', value: 'csv.ingredients.2.id' },
      { label: 'item_2_quantity', value: 'csv.ingredients.2.quantity' },
      { label: 'item_3_id', value: 'csv.ingredients.3.id' },
      { label: 'item_3_quantity', value: 'csv.ingredients.3.quantity' },
      { label: 'item_4_id', value: 'csv.ingredients.4.id' },
      { label: 'item_4_quantity', value: 'csv.ingredients.4.quantity' }
    ]

    await functions.defaultPath(db, req, res, collection, req.url, active, defaultFields, 'csv', defaultFind, undefined, defaultHeaders)
    next()
  })
}
