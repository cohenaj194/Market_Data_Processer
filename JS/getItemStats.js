const request 	= require('request');
const http 		= require('http');
const https 	= require('https');
const data 		= require("../data.json");
const custom 	= require("./custom.js");
var format 	= process.argv[2]


var serverOutput = []
var epochTime 	= new Date();
var ids2 		= []
var itemDataBulk2 = []
var totalLength2 = 0
var completed2 = 0


var getItemsOptions ={
	method: 'GET',
	uri: 'http://127.0.0.1:'+ data.port +'/gw2/v1/items/json/refreshstats2?beautify=min',
	headers: {'auth': data.key}
}

request(getItemsOptions,pullingItems)

function pullingItems(error, response, body) {
	if (error) {return console.error('Download failed:', error);}
	var body = JSON.parse(body)
	
	
	var itemCount = body.length
	for (i=0; i< itemCount;i++){
		if (typeof body[i].statID != 'undefined' && ids2.indexOf(body[i].statID) == -1 && typeof body[i].statName == 'undefined'){
			ids2.push(body[i].statID)
		}
		if (typeof body[i].statID != 'undefined' && typeof body[i].statName == 'undefined'){
			serverOutput.push(body[i])
		}
	}
	if(body.length > 0){
		itemStatController()
	}
}

function itemStatController(){
	var limiter = 200

	totalLength2 = Math.trunc(ids2.length/limiter)
	
	
	for (i=0; i< (ids2.length/limiter )+1;i++){
		
		var currentStart 	= i * limiter
		
		if( (currentStart + limiter) > ids2.length){
			var currentEnd 		= ids2.length
		}else{
			var currentEnd 		= (i * limiter) + limiter
		}

		var tmpArray 		= []
		for(j= currentStart; j< currentEnd; j++){
			tmpArray.push(ids2[j])
		}
		var urlIDs = tmpArray.join()
		
		
		var optionsStatData = {
			method: 'GET',
			url:'https://api.guildwars2.com/v2/itemstats?ids='+ urlIDs
		}	
		request(optionsStatData,pullingStatData)
	}
}



function pullingStatData(error, response, body) {
	if (error) {return console.error('Download failed:', error);}
	if(custom.IsJsonString(body)){
		var json = JSON.parse(body)

		for(i=0;i<json.length;i++){
			var itemData = {}
			itemData.statID = json[i].id
			itemData.statName = json[i].name
			
			
			itemDataBulk2.push(itemData)
		}
		
		onCompleteStats()
		completed2 = completed2 +1
		
	}
}


function statIDtoName(id){
	var statName = "ErrorSilver"
	for(j = 0;j<itemDataBulk2.length;j++){
		if(itemDataBulk2[j].statID ==  id){
			statName = itemDataBulk2[j].statName 
		}
	}
	return statName
}

function onCompleteStats(){
	if((totalLength2 +1) == completed2){
		itemDataController()
	}
}

function itemDataController(){
	for(i=0;i<serverOutput.length;i++){
		serverOutput[i].id = serverOutput[i].id - 0
		if (typeof serverOutput[i].statID != 'undefined'){
			serverOutput[i].statName = statIDtoName(serverOutput[i].statID)
		}
	}

	request(
			{
				method: 'POST',
				uri: 'http://127.0.0.1:'+ data.port +'/gw2/v1/items',
				json: JSON.stringify(serverOutput),
				headers: {'auth': data.key, "contents": "dataInfo"}
			},
			function (error, response, body) {if (error) {return console.error('upload failed:', error);}}
		)
}