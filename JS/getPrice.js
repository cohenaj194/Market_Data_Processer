const request 	= require('request');
const http 		= require('http');
const https 	= require('https');
const data 		= require("../data.json");
const custom 	= require("./custom.js");

var output = {}
var dataTemp = []
var requestsTotal = 0
var requestsFinished = 0
output.ISO = new Date().toISOString()

var optionsIDs = {
	method: 'GET',
	url: 'http://127.0.0.1:'+ data.port +'/gw2/v1/items/json/refreshstats2?beautify=min',
	headers: {'auth': data.key}
}

function pullIDs(error, response, body) {
	var json = JSON.parse(body)
	var ids = []
	var limiter = 200
	
	for(i=0;i<json.length;i++){
		ids.push(json[i].id)
	}

	requestsTotal = Math.trunc(ids.length/limiter)
	
	for(i=0; i< (ids.length/limiter )+1;i++){
		var currentStart 	= i * limiter
		
		if( ((i * limiter) + limiter) > ids.length){
			var currentEnd 		= ids.length
		}else{
			var currentEnd 		= (i * limiter) + limiter
		}
		
		var tmpArray 		= []
		for(j= currentStart; j< currentEnd; j++){
			tmpArray.push(ids[j])
		}
		var urlIDs = tmpArray.join()
		
		var optionsListings = {
			method: 'GET',
			url: 'https://api.guildwars2.com/v2/commerce/prices?ids=' + urlIDs
		}

		request(optionsListings,processListings,console.log("\b"))
	}
}

function processListings(error, response, body){
	requestsFinished = requestsFinished +1
	var json = JSON.parse(body)
	if(typeof json.length != "undefined"){
		for(i=0;i<json.length;i++){
			var temp = {}
			temp.id 				= json[i].id
			temp.marketable			= true
			temp.buy_quantity 		= json[i].buys.quantity
			temp.buy_price 			= json[i].buys.unit_price
			temp.sell_quantity 		= json[i].sells.quantity
			temp.sell_price 		= json[i].sells.unit_price
			
			dataTemp.push(temp)
			
		}
		isComplete()
	}

}

function isComplete(){	
	if(requestsTotal == requestsFinished){
		output.info = dataTemp

		request(
			{
				method: 'POST',
				uri: 'http://127.0.0.1:'+ data.port +'/gw2/v1/input/',
				json: JSON.stringify(output),
				headers: {'auth': data.key}
			},
			function (error, response, body) {
				if (error) {return console.error('upload failed:', error);}
			}
		)
	}
	
}

request(optionsIDs,pullIDs,console.log("\b"))