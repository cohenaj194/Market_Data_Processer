const config = require('./config/config')
const restify = require('restify')
const mongodb = require('mongodb').MongoClient
const corsMiddleware = require('restify-cors-middleware')
const ga = config.ga

const server = restify.createServer({ name: config.name, version: config.version })
const cors = corsMiddleware({ origins: ['*'], allowHeaders: [] })

server.use(restify.plugins.bodyParser({ mapParams: true }))
server.use(restify.plugins.acceptParser(server.acceptable))
server.use(restify.plugins.queryParser({ mapParams: true }))
server.use(restify.plugins.fullResponse())
server.pre(cors.preflight)
server.use(cors.actual)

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
  db.collection('allInfo').createIndex({ 'firstAdded': 1 })
  db.collection('recipes').createIndex({ 'id': 1 })
  db.collection('achievements').createIndex({ 'id': 1 })

  db.collection('marketTotals').createIndex({ 'dateSort': 1 })
  db.collection('marketTotals').createIndex({ 'date': 1 })

  db.collection('requestsToOfficialAPI').createIndex({ 'active': 1 })
  db.collection('requestsIn').createIndex({ 'active': 1 })

  db.collection('requestsToOfficialAPI').createIndex({ 'type': 1, 'date': 1, 'active': 1 })
  db.collection('requestsIn').createIndex({ 'type': 1, 'date': 1, 'active': 1 })

  db.collection('monitoring').createIndex({ 'time': 1, 'type': 1 })

  db.collection('marketData').createIndex({ 'id': 1 })
  db.collection('marketData').createIndex({ 'itemID': 1 })
  db.collection('marketData').createIndex({ 'iso': 1 })
  db.collection('marketDataArchive').createIndex({ 'id': 1 })
  db.collection('marketDataArchive').createIndex({ 'itemID': 1 })
  db.collection('marketDataArchive').createIndex({ 'itemID': 1, 'date': 1 })
  db.collection('marketDataArchive').createIndex({ 'date': 1 })

  db.collection('currencies').createIndex({ 'id': 1 })
  console.log(
    'info: %s v%s ready to accept connections on port %s in %s environment.',
    server.name,
    config.version,
    config.port,
    config.env
  )

  require('./config/routeController.js')({ db, server, ga })
})
