const json2csv = require('json2csv')
const custom = require('silveress_custom')
const customExtra = require('silveress_custom/silveress_custom_extra')
const data = require('../config/data.json')
const key = data.key

module.exports = function (ctx) {
  const db = ctx.db
  const server = ctx.server
  const ga = ctx.ga

  server.get('/gw2/v1/items/csv', async (req, res, next) => {
    if (req.header('auth') !== key) { customExtra.sendPageview(req, ga) }
    let sortedQuery = custom.querySorter(req.query, { beautify: false, fields: true, project: false, filter: true, ids: false, start: false, end: false }, 'items')
    const decimal = req.query.decimal || '.'

    db.collection('allInfo')
      .find(sortedQuery.find)
      .sort({ id: 1 })
      .project({ _id: 0 })
      .toArray()
      .then(function (json) {
        try {
          if (decimal !== '.') {
            let convertedArray = []
            for (let i = 0; i < json.length; i++) {
              let jsonString = JSON.stringify(json[i])
              jsonString.replace(/./g, decimal)
              convertedArray.push(JSON.parse(jsonString))
            }
            json = convertedArray
          }
        } catch (err) {
          console.log(err)
        }
        try {
          return json2csv({ data: json, fields: sortedQuery.fields.split(',') })
        } catch (err) {
          console.log(err)
        }
      })
      .then(csv => res.send(200, csv, { 'Content-Type': 'text/csv; charset=utf-8' }))
      .catch(err => res.send(500, err))

    let group = '/gw2/v1/items/csv'
    await custom.logToDB(db, 'monitoring', 'requestsIn', group, 'success', custom.bumpRequests(group, { requests: { count: 0, times: {} } }), false, 100)
    next()
  })

  server.get('/gw2/v1/items/json', async (req, res, next) => {
    if (req.header('auth') !== key) { customExtra.sendPageview(req, ga) }
    let sortedQuery = custom.querySorter(req.query, { beautify: true, fields: true, project: true, filter: true, ids: false, start: false, end: false }, 'items')

    db.collection('allInfo')
      .find(sortedQuery.find)
      .project(sortedQuery.project)
      .sort({ id: 1 })
      .toArray()
      .then(result => res.sendRaw(200, custom.beautifyJSON(result, sortedQuery.beautify), { 'Content-Type': 'application/json; charset=utf-8' }))
      .catch(err => res.send(500, err))

    let group = '/gw2/v1/items/json'
    await custom.logToDB(db, 'monitoring', 'requestsIn', group, 'success', custom.bumpRequests(group, { requests: { count: 0, times: {} } }), false, 100)
    next()
  })
  // personal use stuff
  server.get('/gw2/v1/items/json/:sorting', (req, res, next) => {
    if (req.header('auth') !== key) { customExtra.sendPageview(req, ga) }
    let sortedQuery = custom.querySorter(req.query, { beautify: true, fields: true, project: true, filter: true, ids: false, start: false, end: false }, 'items')
    let sorting = req.params.sorting.toString().toLowerCase()

    if (sorting === 'new') {
      let project = sortedQuery.project
      project.firstAdded = 1
      db.collection('allInfo')
        .find(sortedQuery.find)
        .project(project)
        .sort({ firstAdded: -1 })
        .toArray()
        .then(result => res.sendRaw(200, custom.beautifyJSON(result, sortedQuery.beautify), { 'Content-Type': 'application/json; charset=utf-8' }))
        .catch(err => res.send(500, err))
    }
    next()
  })

  server.get('/gw2/v1/items/keys', async (req, res, next) => {
    if (req.header('auth') !== key) { customExtra.sendPageview(req, ga) }
    const keysOutput = await db.collection('allInfo')
      .find({})
      .limit(1000)
      .toArray()
      .catch(err => res.send(500, err))

    let keys = []
    for (let i = 0; i < keysOutput.length; i++) {
      let itemKeys = Object.keys(keysOutput[i])
      for (let ii = 0; ii < itemKeys.length; ii++) {
        if (keys.indexOf(itemKeys[ii]) === -1 && itemKeys[ii] !== '_id') {
          keys.push(itemKeys[ii])
        }
      }
    }
    res.sendRaw(200, custom.beautifyJSON(keys.sort(), 'human'), { 'Content-Type': 'application/json; charset=utf-8' })
    let group = '/gw2/v1/items/keys'
    await custom.logToDB(db, 'monitoring', 'requestsIn', group, 'success', custom.bumpRequests(group, { requests: { count: 0, times: {} } }), false, 100)
    next()
  })
}
