// Logging
const { createLogger, format, transports } = require('winston');
const { combine, timestamp, printf } = format;
const myFormat = printf(info => {return `${info.timestamp} ${info.level + "\t"}: ${info.message}`;});

const levels = {error: 0, warn: 1, query: 2,info: 3,http: 4, verbose: 5, debug: 6, silly: 7};
const colors = {error: 'red',warn: 'yellow', query: 'white',info: 'green',http: 'green',verbose: 'cyan', debug: 'blue',silly: 'magenta'};
const myLevels = {levels: levels, colors: colors};

const logger = createLogger({
    format: combine(
        timestamp(),
        format.splat(),
        myFormat
    ),
    transports: [
        new transports.Console({colorize: 'true'}),
        new transports.File({ filename: './logs/error.log', level: 'error' }),
        new transports.File({ filename: './logs/query.log', level: 'query' }),
        new transports.File({ filename: './logs/info.log', level: 'info' }),
        new transports.File({ filename: './logs/combined.log' })
    ],
    exceptionHandlers: [
        new transports.Console({colorize: 'true'}),
        new transports.File({ filename: './logs/exceptions.log' })
    ],
    levels: myLevels.levels
});

function bulkLogger(type,text){
    logger.log(type,text);
}

module.exports.bulkLogger 	= bulkLogger;