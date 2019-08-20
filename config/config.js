const data = require('./data.json')
const packageData = require('../package.json')

const name = packageData.name
const version = packageData.version
const port = data.port
const https = data.https
const enviroment = data.env

const ga = data.ga

const db = data.db
const dbPort = data.dbPort
const dbLocation = data.dbLocation
const dbUser = data.dbUser
const dbPass = data.dbPass

let dbURL = 'mongodb://' + dbUser + ':' + dbPass + '@' + dbLocation + ':' + dbPort + '/admin'
if (dbUser === '' || dbPass === '') {
  dbURL = 'mongodb://' + dbLocation + ':' + dbPort
}

let split = dbLocation.split('.')
if (typeof split[split.length - 1] === 'string') {
  dbURL = 'mongodb+srv://' + dbUser + ':' + dbPass + '@' + dbLocation + '/admin?ssl=false&w=majority'
}

module.exports = {
  name: name,
  version: version,
  env: process.env.NODE_ENV || enviroment,
  port: process.env.PORT || port,
  https: process.env.PORT || https,
  ga: ga,
  db: {
    uri: dbURL,
    database: db
  }
}
