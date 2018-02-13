const request 	= require('request');
const cheerio	= require('cheerio');
const data 		= require("../data.json");
var region 		= process.argv[2]
var region2 	= region.toLowerCase()

var options = {
	url: 'http://' + region + '-bnsmarket.ncsoft.com/bns/bidder/home.web?npc=false',
	headers: { 
		'User-Agent': 'BnsIngameBrowser',
		'Cookie': "GPVLU=" + data.GPVLU,
		'Reason': data.cookieMisc
	}
};

function pullData(error, response, body) {
	console.log("Keeping key active")
}

request(options, pullData)