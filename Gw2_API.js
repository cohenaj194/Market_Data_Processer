let config = require('./config/config')
let restify = require('restify')
let mongodb = require('mongodb').MongoClient
let ga = config.ga

// setup server
let server = restify.createServer({ name: config.name, version: config.version })
server.use(restify.plugins.bodyParser({ mapParams: true }))
server.use(restify.plugins.acceptParser(server.acceptable))
server.use(restify.plugins.queryParser({ mapParams: true }))
server.use(restify.plugins.fullResponse())

server.listen(config.port, async () => {
  let url = config.db.uri
  if(url.indexOf("readPreference") === -1){
    if(url.indexOf("?") !== -1){
      url += "&readPreference=secondary"
    }else{
      url += "?readPreference=secondary"
    }
  }

  let client = await mongodb.connect(url, { useNewUrlParser: true, useUnifiedTopology: true }).catch((err) => { console.log('error', err); process.exit(1) })
  let db = client.db(config.db.database)

  // create indexes
  //await require('./config/indexes.js')(db)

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
