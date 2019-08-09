const json2csv = require('json2csv')
const custom = require('silveress_custom')
const data = require('../config/data.json')
let ua = require('universal-analytics')
let uuid = require('uuid-by-string')
module.exports = function (ctx) {
  const db = ctx.db
  const server = ctx.server

  let defaultFields = '' +
    'count,date,itemID,type,' +
    'buy_delisted,buy_listed,buy_sold,buy_value,' +
    'buy_price,buy_price_avg,buy_price_max,buy_price_min,buy_price_stdev,' +
    'buy_quantity,buy_quantity_avg,buy_quantity_max,buy_quantity_min,buy_quantity_stdev,' +
    'sell_delisted,sell_listed,sell_sold,sell_value,' +
    'sell_price,sell_price_avg,sell_price_max,sell_price_min,sell_price_stdev,' +
    'sell_quantity,sell_quantity_avg,sell_quantity_max,sell_quantity_min,sell_quantity_stdev,' +
    ''
  server.get('/gw2/v1/history', async (req, res, next) => {
    if (req.header('auth') !== data.key) { custom.sendPageView(ua, uuid, req, data.ga) }
    let sortedQuery = custom.querySorter(req.query, { beautify: true, fields: false, project: true, filter: true, itemID: true, start: true, end: true }, undefined, defaultFields)

    db.collection('marketDataArchive')
      .find(sortedQuery.find)
      .project(sortedQuery.project)
      .toArray()
      .then((result) => {
        res.sendRaw(200, custom.beautifyJSON(result, sortedQuery.beautify), { 'Content-Type': 'application/json; charset=utf-8' })
      })
      .catch((err) => { console.log('error', err); res.send(500, 'Error') })
    let group = '/gw2/v1/history'
    await custom.logToDB(db, 'monitoring', 'requestsIn', group, 'success', custom.bumpRequests(group, { requests: { count: 0, times: {} } }), false, 100)
    next()
  })

  server.get('/gw2/v2/history/json', async (req, res, next) => {
    if (req.header('auth') !== data.key) { custom.sendPageView(ua, uuid, req, data.ga) }
    let sortedQuery = custom.querySorter(req.query, { beautify: true, fields: false, project: true, filter: true, itemID: true, start: true, end: true }, undefined, defaultFields)

    db.collection('marketDataArchive')
      .find(sortedQuery.find)
      .project(sortedQuery.project)
      .toArray()
      .then((result) => {
        res.sendRaw(200, custom.beautifyJSON(result, sortedQuery.beautify), { 'Content-Type': 'application/json; charset=utf-8' })
      })
      .catch((err) => { console.log('error', err); res.send(500, 'Error') })
    let group = '/gw2/v2/history/json'
    await custom.logToDB(db, 'monitoring', 'requestsIn', group, 'success', custom.bumpRequests(group, { requests: { count: 0, times: {} } }), false, 100)
    next()
  })

  server.get('/gw2/v2/history/csv', async (req, res, next) => {
    if (req.header('auth') !== data.key) { custom.sendPageView(ua, uuid, req, data.ga) }
    let sortedQuery = custom.querySorter(req.query, { beautify: true, fields: false, project: true, filter: true, itemID: true, start: true, end: true }, undefined, defaultFields)
    let decimal = req.query.decimal || '.'

    db.collection('marketDataArchive')
      .find(sortedQuery.find)
      .project(sortedQuery.project)
      .toArray()
      .then((result) => {
        let fieldsRaw = {}
        let convertedArray = []
        for (let i = 0; i < result.length; i++) {
        // change itemID to id
          // This gets teh headers
          let tempKeys = Object.keys(result[i])
          for (let j = 0; j < tempKeys.length; j++) {
            fieldsRaw[tempKeys[j]] = 0
          }

          // this gets the main body
          if (decimal === '.') {
            convertedArray.push(result[i])
          } else {
            let jsonString = JSON.stringify(result[i])
            jsonString.replace(/./g, decimal)
            convertedArray.push(JSON.parse(jsonString))
          }
        }
        result = convertedArray

        let fields = Object.keys(fieldsRaw)
        let csv = json2csv({ data: result, fields: fields })
        res.send(200, csv, { 'Content-Type': 'text/csv; charset=utf-8' })
      })
      .catch((err) => { console.log('error', err); res.send(500, 'Error') })
    let group = '/gw2/v2/history/csv'
    await custom.logToDB(db, 'monitoring', 'requestsIn', group, 'success', custom.bumpRequests(group, { requests: { count: 0, times: {} } }), false, 100)
    next()
  })
}
