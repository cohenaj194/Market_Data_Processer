import dotenv from 'dotenv'
import packageData from '../../package.json'

dotenv.config();

const dbPort = process.env.dbPort;
const dbLocation = process.env.dbLocation;
const dbUser = process.env.dbUser;
const dbPass = process.env.dbPass;
let dbURL = 'mongodb://' + dbUser + ':' + dbPass + '@' + dbLocation + ':' + dbPort + '/admin';
if (dbUser === '' || dbPass === '') {
  dbURL = 'mongodb://' + dbLocation + ':' + dbPort
}

if (dbLocation.indexOf(".") !== -1) {
  dbURL = 'mongodb+srv://' + dbUser + ':' + dbPass + '@' + dbLocation + '/admin?ssl=false'
}

const config = {
  name: packageData.name,
  version: packageData.version,
  env: process.env.NODE_ENV || process.env.enviroment,
  db: {
    uri: dbURL,
    database: process.env.db
  },
  port: process.env.PORT || 97,
  ga: process.env.ga,
  proxy: process.env.proxy || ""
}

export default config
export const { name, version, env, db,port, ga, proxy} = config