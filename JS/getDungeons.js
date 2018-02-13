const request 	= require('request');
const data 		= require("../data.json");
const key 		= data.key
const port 		= data.port
const googleKey = data.googleSheets

var optionsPullDailies = {
	method: 'GET',
	url: "https://sheets.googleapis.com/v4/spreadsheets/13BpIftmaAoU3wiXqX2PPDNI7vscjjLIzfkCgDldH3Ok/values/Dailies?key=" + googleKey
};
var optionsPullQuests = {
	method: 'GET',
	url: "https://sheets.googleapis.com/v4/spreadsheets/13BpIftmaAoU3wiXqX2PPDNI7vscjjLIzfkCgDldH3Ok/values/Quests?key=" + googleKey
};

function pullingDailies(error, response, body) {
	var body2 = JSON.parse(body)
	
	var dailies 	= {}
	dailies.startDate= new Date(body2.values[1][2]).toISOString();
	
	for (i=3; i<  body2.values.length; i++){
		if (typeof dailies[body2.values[i][1]] == "undefined"){
			dailies[body2.values[i][1]] = []
		}
		dailies[body2.values[i][1]].push(body2.values[i][2])
	}
	
	request(
		{
			method: 'POST',
			uri: 'http://127.0.0.1:'+ port +'/bns/v3/dungeons/daily/',
			json: JSON.stringify(dailies),
			headers: {'auth': key}
		},
		function (error, response, body) {
			if (error) {return console.error('upload failed:', error);}
			console.log("Dailies added");
		}
	)
}

function pullingQuests(error, response, body) {
	var body2 = JSON.parse(body)
	
	var quests 		= []
	for (i=1; i<  body2.values.length; i++){
		var temp = {}
		for(j=0; j<8; j++){
			if(j == 0 || j == 3 || j == 6||j == 7){
				temp[body2.values[0][j]] = body2.values[i][j] -0
			}else{
				temp[body2.values[0][j]] = body2.values[i][j]
			}
			
		}
		quests.push(temp)
		
	}
	
	request(
		{
			method: 'POST',
			uri: 'http://127.0.0.1:'+ port +'/bns/v3/dungeons/questsbase/',
			json: JSON.stringify(quests),
			headers: {'auth': key}
		},
		function (error, response, body) {
			if (error) {return console.error('upload failed:', error);}
			console.log("Quests-base added:");
		}
	)
}

request(optionsPullDailies,pullingDailies)
request(optionsPullQuests,pullingQuests)