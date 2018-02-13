const data 			= require("./data.json");
const packageData 	= require("./package.json");
const port 			= data.port
const https 		= data.https
const db 			= data.db
const ga 			= data.ga
const enviroment 	= data.env
module.exports = {
    name: packageData.name,
    version: packageData.version,
    env: process.env.NODE_ENV || enviroment,
    port: process.env.PORT || port,
	https: process.env.PORT || https,
	ga: ga,
    db: {
        uri: 'mongodb://localhost:27017/' + db,
    }
}