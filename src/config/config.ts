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

let cutoffPercentagesRaw = process.env.cutoffPercentages || "0,0.0005,0.001,0.005,0.01,0.015,0.02,0.05,0.1,0.2,0.25,0.3,0.4,0.5"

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
  key: process.env.key,
  proxy: process.env.proxy || "",
  logDB: process.env.logDB || "logging",
  cutoffPercentages: cutoffPercentagesRaw.split(","),
  googleSheets: process.env.googleSheets || "",
}

export default config
export const { name, version, env, db,port, ga, proxy, logDB, cutoffPercentages, key, googleSheets} = config