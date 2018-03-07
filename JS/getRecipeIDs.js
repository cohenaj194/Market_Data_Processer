const request 	= require('request');
const data 		= require("../data.json");
const custom 	= require("./custom.js");

var options = {
	method: 'GET',
	url: 'https://api.guildwars2.com/v2/recipes'
}

function pullPage(error, response, body) {
	result = {}
	result.ids = []

	var json = JSON.parse(body)
	for(i=0; i<json.length;i++){
		result.ids.push(json[i])
	}

	request(
		{
			method: 'POST',
			uri: 'http://127.0.0.1:'+ data.port +'/gw2/v1/recipes/ids?beautify=min',
			json: JSON.stringify(result),
			headers: {'auth': data.key}
		},
		function (error, response, body) {
			if (error) {return console.error('upload failed:', error);}
		}
	)
}

request(options,pullPage,console.log("\b"))