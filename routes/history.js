const json2csv = require('json2csv')
const custom = require('silveress_custom')
const customExtra = require('silveress_custom/silveress_custom_extra')
const data = require('../data.json')
const key = data.key

module.exports = function (ctx) {
  const db = ctx.db
  const server = ctx.server
  const logger = ctx.logger
  const ga = ctx.ga

  server.get('/gw2/v1/history', async (req, res, next) => {
    if (req.header('auth') !== key) { customExtra.sendPageview(req, ga) }
    let sortedQuery = custom.querySorter(req.query, { beautify: true, fields: false, project: false, filter: true, itemID: true, start: true, end: true }, 'history')

    db.collection('marketDataArchive')
      .find(sortedQuery.find)
      .project(sortedQuery.project)
      .toArray()
      .then((result) => {
        for (let i = 0; i < result.length; i++) {
          // change itemID to id
          result[i].id = result[i].itemID
          delete result[i].itemID
        }
        res.sendRaw(200, custom.beautifyJSON(result, sortedQuery.beautify), { 'Content-Type': 'application/json; charset=utf-8' })
      })
      .catch((err) => { logger.log('error', err); res.send(500, 'Error') })
    let group = '/gw2/v1/history'
    await custom.logToDB(db, 'monitoring', 'requestsIn', group, 'success', custom.bumpRequests(group, { requests: { count: 0, times: {} } }), false, 100)
    next()
  })

  server.get('/gw2/v2/history/json', async (req, res, next) => {
    if (req.header('auth') !== key) { customExtra.sendPageview(req, ga) }
    let sortedQuery = custom.querySorter(req.query, { beautify: true, fields: false, project: false, filter: true, itemID: true, start: true, end: true }, 'history')

    db.collection('marketDataArchive')
      .find(sortedQuery.find)
      .project(sortedQuery.project)
      .toArray()
      .then((result) => {
        for (let i = 0; i < result.length; i++) {
        // change itemID to id
          result[i].id = result[i].itemID
          delete result[i].itemID
        }
        res.sendRaw(200, custom.beautifyJSON(result, sortedQuery.beautify), { 'Content-Type': 'application/json; charset=utf-8' })
      })
      .catch((err) => { logger.log('error', err); res.send(500, 'Error') })
    let group = '/gw2/v2/history/json'
    await custom.logToDB(db, 'monitoring', 'requestsIn', group, 'success', custom.bumpRequests(group, { requests: { count: 0, times: {} } }), false, 100)
    next()
  })

  server.get('/gw2/v2/history/csv', async (req, res, next) => {
    if (req.header('auth') !== key) { customExtra.sendPageview(req, ga) }
    let sortedQuery = custom.querySorter(req.query, { beautify: true, fields: false, project: false, filter: true, itemID: true, start: true, end: true }, 'history')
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
          result[i].id = result[i].itemID
          delete result[i].itemID

          // This gets teh headers
          let tempKeys = Object.keys(result[i])
          for (let j = 0; j < tempKeys.length; j++) {
            fieldsRaw[tempKeys[j]] = 0
          }

          // this gets the main body
          if (decimal === '.') {
            convertedArray.push(JSON.parse(result[i]))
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
      .catch((err) => { logger.log('error', err); res.send(500, 'Error') })
    let group = '/gw2/v2/history/csv'
    await custom.logToDB(db, 'monitoring', 'requestsIn', group, 'success', custom.bumpRequests(group, { requests: { count: 0, times: {} } }), false, 100)
    next()
  })
}
