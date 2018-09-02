const request 	= require('request');
const http 		= require('http');
const https 	= require('https');
const data 		= require("../data.json");

// To slow down requests, too fast and it doesent return values, lower = slower
http.globalAgent.maxSockets = 10;
https.globalAgent.maxSockets = 10;

var output = {};
var dataTemp = [];
var requestsTotal = 0;
var requestsFinished = 0;
var itemIDs = [];
output.ISO = new Date().toISOString();

var optionsIDs = {
	method: 'GET',
	url: 'http://127.0.0.1:'+ data.port +'/gw2/v1/recipes/ids?beautify=min',
	headers: {'auth': data.key}
};

function pullIDs(error, response, body) {
	var json = JSON.parse(body);
	var ids = [];
	var limiter = 200;
	
	for(i=0;i<json.length;i++){
		//if(typeof json[i].createdBy == "undefined"){
			ids.push(json[i].id)
		//}
	}

    if(ids.length <= limiter){
        requestsTotal = 1
    }else{
        requestsTotal = Math.trunc(ids.length/limiter);
    }


    for(i=0; i< (ids.length/limiter )+1;i++){
		var currentStart 	= i * limiter;
		var currentEnd = 0;
		if( ((i * limiter) + limiter) > ids.length){
			currentEnd 		= ids.length
		}else{
			currentEnd 		= (i * limiter) + limiter
		}
		
		var tmpArray 		= [];
		for(j= currentStart; j< currentEnd; j++){
			tmpArray.push(ids[j])
		}
		var urlIDs = tmpArray.join();

		var optionsListings = {
			method: 'GET',
			url: 'https://api.guildwars2.com/v2/recipes?ids=' + urlIDs
		};

		request(optionsListings,processListings,console.log("\b"))
	}
}

function processListings(error, response, body){
	requestsFinished = requestsFinished +1;
	
	var json = JSON.parse(body);
	if(typeof json.length !== "undefined"){
		for(i=0;i<json.length;i++){
			var temp = {};
			temp.id 				= json[i].id;
			temp.createdBy 			= json[i].disciplines.join();
			temp.output 			= json[i].output_item_id;
			temp.outputQuantity 	= json[i].output_item_count;

			var ingredientsLength 	= json[i].ingredients.length;
			for(j=0;j<ingredientsLength;j++){
				if(typeof json[i].ingredients[j] !== "undefined" && typeof json[i].ingredients[j].item_id !== "undefined" && typeof json[i].ingredients[j].count !== "undefined" ){
					var counter = j+1;
					temp["item_"+counter+"_id"] = json[i].ingredients[j].item_id;
					temp["item_"+counter+"_quantity"] = json[i].ingredients[j].count;
					
					if(itemIDs.indexOf(json[i].ingredients[j].item_id) === -1){
						itemIDs.push(json[i].ingredients[j].item_id)
					}
				}
			}
			dataTemp.push(temp)
		}
		isComplete()
	}
}

function isComplete(){	
	if(requestsTotal === requestsFinished){
	
		request(
			{
				method: 'POST',
				uri: 'http://127.0.0.1:'+ data.port +'/gw2/v1/recipes/input',
				json: JSON.stringify(dataTemp),
				headers: {'auth': data.key}
			},
			function (error, response, body) {
				if (error) {return console.error('upload failed:', error);}
			}
		);
		
		result = {};
		result.ids = itemIDs;
		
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
	
}

request(optionsIDs,pullIDs,console.log("\b"));