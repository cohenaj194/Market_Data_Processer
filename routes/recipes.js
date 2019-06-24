const json2csv = require('json2csv')
const data = require('../config/data.json')
const custom = require('silveress_custom')
const customExtra = require('silveress_custom/silveress_custom_extra')
const key = data.key

module.exports = function (ctx) {
  const db = ctx.db
  const server = ctx.server
  const ga = ctx.ga

  server.get('/gw2/v1/recipes/ids', async (req, res, next) => {
    if (req.header('auth') !== key) { res.send(500, 'Access denied'); return next() }
    let beautify = req.query.beautify || 'human'

    db.collection('recipeInfo')
      .find({})
      .project({ _id: 0, id: 1, createdBy: 1 })
      .sort({ id: 1 })
      .toArray()
      .then(result => res.sendRaw(200, custom.beautifyJSON(result, beautify), { 'Content-Type': 'application/json; charset=utf-8' }))
      .catch(err => res.send(500, err))

    let group = '/gw2/v1/recipes/ids'
    await custom.logToDB(db, 'monitoring', 'requestsIn', group, 'success', custom.bumpRequests(group, { requests: { count: 0, times: {} } }), false, 100)
    next()
  })

  server.get('/gw2/v1/recipes/csv', async (req, res, next) => {
    if (req.header('auth') !== key) { customExtra.sendPageview(req, ga) }
    let fields
    if (typeof req.query.fields !== 'undefined') {
      fields = req.query.fields.split(',')
    } else {
      fields = ['id', 'createdBy', 'output', 'outputQuantity', 'item_1_id', 'item_1_quantity', 'item_2_id', 'item_2_quantity', 'item_3_id', 'item_3_quantity', 'item_4_id', 'item_4_quantity,lastUpdated']
    }

    db.collection('recipeInfo')
      .find({})
      .sort({ id: 1 })
      .project({ _id: 0 })
      .toArray()
      .then(function (json) {
        return json2csv({ data: json, fields: fields })
      })
      .then(csv => res.send(200, csv, { 'Content-Type': 'text/csv; charset=utf-8' }))
      .catch(err => res.send(500, err))

    let group = '/gw2/v1/recipes/csv'
    await custom.logToDB(db, 'monitoring', 'requestsIn', group, 'success', custom.bumpRequests(group, { requests: { count: 0, times: {} } }), false, 100)
    next()
  })

  server.get('/gw2/v1/recipes/json', async (req, res, next) => {
    if (req.header('auth') !== key) { customExtra.sendPageview(req, ga) }

    let beautify = req.query.beautify || 'human'

    db.collection('recipeInfo')
      .find({})
      .project({ _id: 0 })
      .sort({ id: 1 })
      .toArray()
      .then(result => res.sendRaw(200, custom.beautifyJSON(result, beautify), { 'Content-Type': 'application/json; charset=utf-8' }))
      .catch(err => res.send(500, err))

    let group = '/gw2/v1/recipes/json'
    await custom.logToDB(db, 'monitoring', 'requestsIn', group, 'success', custom.bumpRequests(group, { requests: { count: 0, times: {} } }), false, 100)
    next()
  })

  // V2 recipes

  server.get('/gw2/v2/recipes', async (req, res, next) => {
    if (req.header('auth') !== key) { customExtra.sendPageview(req, ga) }
    let sortedQuery = custom.querySorter(req.query, { beautify: true, fields: true, project: true, filter: true, ids: false, start: false, end: false }, 'recipes', 'id,chat_link,disciplines,firstAdded,flags,ingredients,min_rating,output_item_count,output_item_id,time_to_craft_ms,type,lastUpdated')

    db.collection('recipes')
      .find(sortedQuery.find)
      .project(sortedQuery.project)
      .sort({ id: 1 })
      .toArray()
      .then(result => res.sendRaw(200, custom.beautifyJSON(result, sortedQuery.beautify), { 'Content-Type': 'application/json; charset=utf-8' }))
      .catch(err => res.send(500, err))

    let group = '/gw2/v2/recipes'
    await custom.logToDB(db, 'monitoring', 'requestsIn', group, 'success', custom.bumpRequests(group, { requests: { count: 0, times: {} } }), false, 100)
    next()
  })

  server.get('/gw2/v2/recipes/new', async (req, res, next) => {
    if (req.header('auth') !== key) { customExtra.sendPageview(req, ga) }
    let limit = req.query.limit - 0 || 1000
    let sortedQuery = custom.querySorter(req.query, { beautify: true, fields: true, project: true, filter: true, ids: false, start: false, end: false }, 'recipes', 'id,chat_link,disciplines,firstAdded,flags,ingredients,min_rating,output_item_count,output_item_id,time_to_craft_ms,type')

    db.collection('recipes')
      .find(sortedQuery.find)
      .project(sortedQuery.project)
      .sort({ firstAdded: -1 })
      .limit(limit)
      .toArray()
      .then(result => res.sendRaw(200, custom.beautifyJSON(result, sortedQuery.beautify), { 'Content-Type': 'application/json; charset=utf-8' }))
      .catch(err => res.send(500, err))

    let group = '/gw2/v2/recipes/new'
    await custom.logToDB(db, 'monitoring', 'requestsIn', group, 'success', custom.bumpRequests(group, { requests: { count: 0, times: {} } }), false, 100)
    next()
  })

  server.get('/gw2/v2/recipes/csv', async (req, res, next) => {
    if (req.header('auth') !== key) {
      customExtra.sendPageview(req, ga)
    }
    let sortedQuery = custom.querySorter(req.query, { beautify: false, fields: false, project: false, filter: true, ids: false, start: false, end: false })

    let fields = [
      {
        label: 'id',
        value: 'id'
      },
      {
        label: 'lastUpdated',
        value: 'lastUpdated'
      },
      {
        label: 'createdBy',
        value: 'csv.disciplines'
      },
      {
        label: 'output',
        value: 'output_item_id'
      },
      {
        label: 'outputQuantity',
        value: 'output_item_count'
      },
      {
        label: 'item_1_id',
        value: 'csv.ingredients.1.id'
      },
      {
        label: 'item_1_quantity',
        value: 'csv.ingredients.1.quantity'
      },
      {
        label: 'item_2_id',
        value: 'csv.ingredients.2.id'
      },
      {
        label: 'item_2_quantity',
        value: 'csv.ingredients.2.quantity'
      },
      {
        label: 'item_3_id',
        value: 'csv.ingredients.3.id'
      },
      {
        label: 'item_3_quantity',
        value: 'csv.ingredients.3.quantity'
      },
      {
        label: 'item_4_id',
        value: 'csv.ingredients.4.id'
      },
      {
        label: 'item_4_quantity',
        value: 'csv.ingredients.4.quantity'
      }
    ]

    db.collection('recipes')
      .find(sortedQuery.find)
      .sort({ id: 1 })
      .project({ _id: 0, csv: 1, id: 1, output_item_id: 1, output_item_count: 1, lastUpdated: 1 })
      .toArray()
      .then((json) => {
        return json2csv({ data: json, fields: fields })
      })
      .then(csv => res.send(200, csv, { 'Content-Type': 'text/csv; charset=utf-8' }))
      .catch(err => res.send(500, err))

    let group = '/gw2/v2/recipes/csv'
    await custom.logToDB(db, 'monitoring', 'requestsIn', group, 'success', custom.bumpRequests(group, { requests: { count: 0, times: {} } }), false, 100)
    next()
  })
}
