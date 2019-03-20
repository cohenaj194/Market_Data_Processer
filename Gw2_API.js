'use strict'

/**
* Module Dependencies
*/
const config = require('./config')
const restify = require('restify')
const mongodb = require('mongodb').MongoClient
const ObjectId = require('mongodb').ObjectID
const corsMiddleware = require('restify-cors-middleware')
const ga = config.ga

/**
 * Initialize Server
 */
const server = restify.createServer({
  name: config.name,
  version: config.version
})

/**
 * Bundled Plugins (http://restify.com/#bundled-plugins)
 */
server.use(restify.plugins.bodyParser({ mapParams: true }))
server.use(restify.plugins.acceptParser(server.acceptable))
server.use(restify.plugins.queryParser({ mapParams: true }))
server.use(restify.plugins.fullResponse())

const cors = corsMiddleware({
  origins: ['*'],
  allowHeaders: ['apiKey', 'password', 'email', 'user', 'session', 'accountID', 'listID']
  // exposeHeaders: ['API-Token-Expiry']
})

server.pre(cors.preflight)
server.use(cors.actual)

/**
 * Lift Server, Connect to DB & Require Route File
 */

server.listen(config.port, async () => {
  const client = await mongodb.connect(config.db.uri, { useNewUrlParser: true }).catch((err) => { console.log('error', err); process.exit(1) })
  const db = client.db(config.db.database)

  // Creates teh indexes to speed up all db operations
  db.collection('allInfo').createIndex({ 'id': 1 })
  db.collection('allInfo').createIndex({ 'lastHourlyUpdate': 1 })
  db.collection('allInfo').createIndex({ 'lastStatsUpdate': 1 })
  db.collection('allInfo').createIndex({ 'lastUpdate': 1 })
  db.collection('allInfo').createIndex({ 'name': 1 })
  db.collection('allInfo').createIndex({ 'marketable': 1 })
  db.collection('baseInfo2').createIndex({ 'id': 1 })
  db.collection('baseInfo2').createIndex({ 'data.ISO': 1 })
  db.collection('recipes').createIndex({ 'id': 1 })
  db.collection('achievements').createIndex({ 'id': 1 })

  db.collection('marketData').createIndex({ 'id': 1 })
  db.collection('marketDataArchive').createIndex({ 'id': 1 })

  db.collection('marketTotals').createIndex({ 'dateSort': 1 })
  db.collection('marketTotals').createIndex({ 'date': 1 })

  db.collection('marketDataArchiveNew').createIndex({ 'id': 1, date: 1 })

  db.collection('transactionManager').createIndex({ 'guid': 1 })
  db.collection('transactionManager').createIndex({ 'email': 1 })
  db.collection('transactionManager').createIndex({ 'guid': 1, password: 1 })
  db.collection('transactionManager').createIndex({ 'nextUpdate': 1, firstRun: 1 })

  db.collection('transactionBuy').createIndex({ 'id': 1 })
  db.collection('transactionSell').createIndex({ 'id': 1 })

  db.collection('transactionSellCompacted').createIndex({ 'user': 1 })
  db.collection('transactionBuyCompacted').createIndex({ 'user': 1 })
  db.collection('transactionSellCompacted').createIndex({ 'user': 1, date: 1, active: 1 })
  db.collection('transactionBuyCompacted').createIndex({ 'user': 1, date: 1, active: 1 })

  db.collection('wvwStatsManager').createIndex({ 'nextUpdate': 1, active: 1 })
  db.collection('wvwStatsManager').createIndex({ 'id': 1 })
  db.collection('wvwStatsRaw').createIndex({ 'id': 1 })
  db.collection('wvwStats').createIndex({ 'id': 1 })
  db.collection('wvwStats').createIndex({ 'character': 1, 'date': 1 })
  db.collection('wvwStatsRaw').createIndex({ 'character': 1 })

  db.collection('requestsToOfficialAPI').createIndex({ 'active': 1 })
  db.collection('requestsIn').createIndex({ 'active': 1 })

  db.collection('requestsToOfficialAPI').createIndex({ 'type': 1, 'date': 1, 'active': 1 })
  db.collection('requestsIn').createIndex({ 'type': 1, 'date': 1, 'active': 1 })

  db.collection('monitoring').createIndex({ 'time': 1, 'type': 1 })

  db.collection('marketDataOfficial').createIndex({ 'id': 1 })
  db.collection('marketDataOfficial').createIndex({ 'itemID': 1 })

  db.collection('_marketData').createIndex({ 'id': 1 })
  db.collection('_marketData').createIndex({ 'itemID': 1 })
  db.collection('_marketDataArchive').createIndex({ 'id': 1 })
  db.collection('_marketDataArchive').createIndex({ 'itemID': 1 })
  db.collection('_marketDataArchive').createIndex({ 'itemID': 1 , 'date':1})

  db.collection('marketDataArchive').createIndex({ 'itemID': 1 })

  // _marketData
  // _marketDataArchive
  // itemID
  // marketDataOfficial
  console.log(
    'info: %s v%s ready to accept connections on port %s in %s environment.',
    server.name,
    config.version,
    config.port,
    config.env
  )

  require('./routeController.js')({ db, server, ObjectId, ga })
})
