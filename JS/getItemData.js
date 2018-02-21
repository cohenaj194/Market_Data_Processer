const request 	= require('request');
const http 		= require('http');
const https 	= require('https');
const data 		= require("../data.json");
const custom 	= require("./custom.js");
const gpvlu 	= "GPVLU=" + data.GPVLU
const format 	= process.argv[2]

var epochTime 	= new Date();
var ids 		= []

// To slow down requests, too fast and it doesent return values, lower = slower
http.globalAgent.maxSockets = 2;
https.globalAgent.maxSockets = 2;

if(epochTime.getHours() == 0 && 32 <= epochTime.getMinutes() && epochTime.getMinutes() < 37){
	format = "full"
}

var getItemsOptions ={
	method: 'GET',
	uri: 'http://127.0.0.1:'+ data.port +'/gw2/v1/output/json/refreshstats2?beautify=min',
	headers: {'auth': data.key}
}

request(getItemsOptions,pullingItems)

function pullingItems(error, response, body) {
	if (error) {return console.error('Download failed:', error);}
	
	var body = JSON.parse(body)
	
	var itemCount = body.length
	for (i=0; i< itemCount;i++){
		if (typeof body[i].name == 'undefined' && typeof format == 'undefined'){
			ids.push(body[i].id)
		}
		if (typeof format != 'undefined'){
			ids.push(body[i].id)
		}
	}

	itemDataController()
}

function itemDataController(){
	for (i=0; i< ids.length;i++){
		var optionsItemData = {
			method: 'GET',
			url:'https://api.guildwars2.com/v2/items/'+ ids[i]
		}	
		request(optionsItemData,pullingItemData)
	}
}
	
function pullingItemData(error, response, body) {
	if(custom.IsJsonString(body) && JSON.parse(body).id > 0){
		var json = JSON.parse(body)

		var itemData = {}
		
		itemData.id = json.id
		itemData.name = json.name
		itemData.img = json.icon
		itemData.type = json.type
		itemData.rarity = json.rarity
		itemData.vendor_value = json.vendor_value
		itemData.chat_link = json.chat_link
		itemData.description = json.description
		itemData.default_skin = json.default_skin
		
		
		
		
		
		var itemData = JSON.stringify(itemData)
		var itemData = "[" + itemData + "]"
		request(
		{
			method: 'POST',
			uri: 'http://127.0.0.1:'+ data.port +'/bns/v3/items/',
			json: itemData,
			headers: {'auth': data.key}
		},
		function (error, response, body) {if (error) {return console.error('upload failed:', error);}}
	)
		
	}
}