const request 	= require('request');
const http 		= require('http');
const https 	= require('https');
const data 		= require("../data.json");
const custom 	= require("./custom.js");


var ISO 		= new Date().toISOString()

// To slow down requests, too fast and it doesent return values, lower = slower
http.globalAgent.maxSockets = 10;
https.globalAgent.maxSockets = 10;

var options = {
	method: 'GET',
	url: 'https://api.guildwars2.com/v2/commerce/prices',
	headers: {'auth': data.key}
}

function pullPage(error, response, body) {
	result = {}
	result.ids = []

	var json = JSON.parse(body)
	for(i=0; i<json.length;i++){
		result.ids.push(json[i])
	}
	//console.log(result)
	request(
		{
			method: 'POST',
			uri: 'http://127.0.0.1:'+ data.port +'/gw2/v1/ids/',
			json: JSON.stringify(result),
			headers: {'auth': data.key}
		},
		function (error, response, body) {
			if (error) {return console.error('upload failed:', error);}
		}
	)
}

request(options,pullPage,console.log("\b"))