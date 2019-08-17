let config = require('./config/config')
let restify = require('restify')
let mongodb = require('mongodb').MongoClient
//let corsMiddleware = require('restify-cors-middleware')
let ga = config.ga

// setup server
let server = restify.createServer({ name: config.name, version: config.version })
server.use(restify.plugins.bodyParser({ mapParams: true }))
server.use(restify.plugins.acceptParser(server.acceptable))
server.use(restify.plugins.queryParser({ mapParams: true }))
server.use(restify.plugins.fullResponse())

// cors
//let cors = corsMiddleware({ origins: ['*'], allowHeaders: [] })
//server.pre(cors.preflight)
//server.use(cors.actual)

server.listen(config.port, async () => {
  let client = await mongodb.connect(config.db.uri, { useNewUrlParser: true }).catch((err) => { console.log('error', err); process.exit(1) })
  let db = client.db(config.db.database)

  // create indexes
  await require('./config/indexes.js')(db)

  // add routes
  require('./config/routeController.js')({ db, server, ga })

  // report success
  console.log(
    'info: %s v%s ready to accept connections on port %s in %s environment.',
    server.name,
    config.version,
    config.port,
    config.env
  )
})
