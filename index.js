'use strict'

/**
 * Module Dependencies
 */
const	config  	= require('./config')
const	restify 	= require('restify')
const	mongodb 	= require('mongodb').MongoClient
const	ObjectId 	= require('mongodb').ObjectID
const 	ua 			= require('universal-analytics')
const 	uuid 		= require('uuid-by-string')
const 	ga 			= config.ga

// Logging	  
const { createLogger, format, transports } = require('winston');
const { combine, timestamp, label, printf } = format;
const myFormat = printf(info => {return `${info.timestamp} ${info.level + "\t"}: ${info.message}`;});
	  
const levels = {error: 0, warn: 1, query: 2,characters: 3,info: 4,http: 5, verbose: 6, debug: 7, silly: 8};
const colors = {error: 'red',warn: 'yellow', query: 'white',info: 'green',characters: 'green',http: 'green',verbose: 'cyan', debug: 'blue',silly: 'magenta'};
const myLevels = {levels: levels, colors: colors};

const logger = createLogger({
  format: combine(
	timestamp(),
	format.splat(),
	myFormat
  ),
  transports: [
    new transports.Console(),
    new transports.File({ filename: './logs/error.log', level: 'error' }),
	new transports.File({ filename: './logs/query.log', level: 'query' }),
	new transports.File({ filename: './logs/info.log', level: 'info' }),
	new transports.File({ filename: './logs/characters.log', level: 'characters' }),
    new transports.File({ filename: './logs/combined.log' })
  ],
  exceptionHandlers: [
	new transports.Console(),
    new transports.File({ filename: './logs/exceptions.log' })
  ],
  levels: myLevels.levels 
});
	  
/**
 * Initialize Server
 */
const server = restify.createServer({
    name    : config.name,
    version : config.version
})

/**
 * Bundled Plugins (http://restify.com/#bundled-plugins)
 */
server.use(restify.plugins.bodyParser({ mapParams: true }))
server.use(restify.plugins.acceptParser(server.acceptable))
server.use(restify.plugins.queryParser({ mapParams: true }))
server.use(restify.plugins.fullResponse())

/**
 * Lift Server, Connect to DB & Require Route File
 */
server.listen(config.port, () => {
    // establish connection to mongodb atlas
    mongodb.connect(config.db.uri, (err, db) => {

        if (err) {
            logger.log("error", 'An error occurred while attempting to connect to MongoDB', err)
            process.exit(1)
        }
		
		db.collection("allInfo").createIndex( { "id": 1 } );   
		db.collection("allInfo").createIndex( { "lastHourlyUpdate": 1 } ); 
		db.collection("allInfo").createIndex( { "lastStatsUpdate": 1 } );
		db.collection("allInfo").createIndex( { "lastUpdate": 1 } ); 
		db.collection("baseInfo2").createIndex( { "id": 1 } );   
		db.collection("baseInfo2").createIndex( { "data.ISO": 1 } );  
		db.collection("recipeInfo").createIndex( { "id": 1 } );
		
		logger.log("info",
            '%s v%s ready to accept connections on port %s in %s environment.',
            server.name,
            config.version,
            config.port,
            config.env
        )
		
		

        require('./routeController.js')({ db, server, ObjectId, logger, ua, ga, uuid})

    })

})