const cheerio 	= require('cheerio');
const custom 	= require("./custom.js");

function testing(body){
	if(typeof body == "undefined"){
		//logger.log("error", 'pullingCharNamesInfo failed for \t' +name, error);
		console.log("body is undefined")
		return
	}
	$ = cheerio.load(custom.cleanBody(body))
}

var body;
testing(body)