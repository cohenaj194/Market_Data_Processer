var request = require('request');
const data = require("../data.json");

var characterOptions ={
	method: 'POST',
	uri: 'http://127.0.0.1:'+ data.port +'/bns/v3/equipment/count/',
	headers: {'auth': data.key}
}
function characterPost(error, response, body) {
	if (error) {return console.error('upload failed:', error);}
	console.log(body)
}

request(characterOptions,characterPost)