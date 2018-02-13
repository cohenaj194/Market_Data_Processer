var request 	= require('request');
const data 		= require("../data.json");
const http 		= require('http');
const https 	= require('https');
var epochTime 	= new Date();
var currentHour = epochTime.getHours()

http.globalAgent.maxSockets = 10;
https.globalAgent.maxSockets = 10;

var characterOptions ={
	method: 'GET',
	//uri: 'https://api.silveress.ie/bns/v3/character/rankingsrefresh/',
	uri: 'http://127.0.0.1:'+ data.port +'/bns/v3/character/rankingsrefresh/',
	headers: {'auth': data.key}
}
function characterPost(error, response, body) {
	if (error) {return console.error('upload failed:', error);}
	var json = JSON.parse(body)

	for(i=0;i<Math.trunc(json.length/(24*(60/6)));i++){	
		var getCharacterOptions ={}
		getCharacterOptions.method = 'GET'
		getCharacterOptions.uri = 'http://127.0.0.1:'+ data.port +'/bns/v3/character/ranking2/'+json[i].region+'/'+json[i].characterName
		request(getCharacterOptions,getCharacter)
	}
}
function getCharacter(error, response, body) {
	if (error) {return console.error('upload failed:', error);}
}
request(characterOptions,characterPost)