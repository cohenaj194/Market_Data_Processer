let custom = require('silveress_custom')
let data = require('../config/data.json')
let ua = require('universal-analytics')
let uuid = require('uuid-by-string')
let json2csv = require('json2csv')

async function defaultPath (db, req, res, endpoint, path, active, defaultFields, modifier, defaultFind, defaultSort, defaultHeaders) {
  if (req.header('auth') !== data.key) { custom.sendPageView(ua, uuid, req, data.ga) }
  if (typeof defaultSort === 'undefined') { defaultSort = { id: 1 } }
  let sortedQuery = custom.querySorter(req.query, active, endpoint, defaultFields, defaultFind)

  let result
  switch (modifier) {
    case 'key': {
      const keysOutput = await db.collection(endpoint).find({}).limit(1000).sort(defaultSort).toArray()
      let keys = []
      for (let i = 0; i < keysOutput.length; i++) {
        let itemKeys = Object.keys(keysOutput[i])
        for (let ii = 0; ii < itemKeys.length; ii++) {
          if (keys.indexOf(itemKeys[ii]) === -1 && itemKeys[ii] !== '_id') {
            keys.push(itemKeys[ii])
          }
        }
      }
      result = custom.uniq(keys)
      res.sendRaw(200, custom.beautifyJSON(result, sortedQuery.beautify), { 'Content-Type': 'application/json; charset=utf-8' })
      break
    }
    case 'csv': {
      result = await db.collection(endpoint).find(sortedQuery.find).sort(defaultSort).toArray()
      let decimal = req.query.decimal || '.'

      let convertedArray = []
      for (let i = 0; i < result.length; i++) {
        let jsonString = JSON.stringify(result[i])
        jsonString.replace(/./g, decimal)
        convertedArray.push(JSON.parse(jsonString))
      }

      let fields = sortedQuery.fields.split(',')
      if (typeof defaultHeaders !== 'undefined') { fields = defaultHeaders }
      result = json2csv({ data: convertedArray, fields: fields })
      res.send(200, result, { 'Content-Type': 'text/csv; charset=utf-8' })
      break
    }
    default: {
      result = await db.collection(endpoint).find(sortedQuery.find).project(sortedQuery.project).sort(defaultSort).toArray()
      res.sendRaw(200, custom.beautifyJSON(result, sortedQuery.beautify), { 'Content-Type': 'application/json; charset=utf-8' })
    }
  }

  let misc = custom.bumpRequests(path, { requests: { count: 0, times: {} } })
  await custom.logToDB(db, 'monitoring', 'requestsIn', path, 'success', misc, false, 100)
}

module.exports = {
  defaultPath: defaultPath
}
