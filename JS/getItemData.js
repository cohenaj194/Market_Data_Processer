const request 	= require('request');
const http 		= require('http');
const https 	= require('https');
const data 		= require("../data.json");
const custom 	= require("./custom.js");
const gpvlu 	= "GPVLU=" + data.GPVLU
var format 	= process.argv[2]

var epochTime 	= new Date();
var ids 		= []
var itemDataBulk = []
var totalLength = 0
var completed = 0

var getItemsOptions ={
	method: 'GET',
	uri: 'http://127.0.0.1:'+ data.port +'/gw2/v1/items/json/refreshstats2?beautify=min',
	headers: {'auth': data.key}
}

request(getItemsOptions,pullingItems)

function pullingItems(error, response, body) {
	//console.log(body)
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
	var limiter = 200

	totalLength = Math.trunc(ids.length/limiter)
	
	
	for (i=0; i< (ids.length/limiter )+1;i++){
		
		var currentStart 	= i * limiter
		
		if( (currentStart + limiter) > ids.length){
			var currentEnd 		= ids.length
		}else{
			var currentEnd 		= (i * limiter) + limiter
		}

		var tmpArray 		= []
		for(j= currentStart; j< currentEnd; j++){
			tmpArray.push(ids[j])
		}
		var urlIDs = tmpArray.join()
		
		
		var optionsItemData = {
			method: 'GET',
			url:'https://api.guildwars2.com/v2/items?ids='+ urlIDs
		}	
		request(optionsItemData,pullingItemData)
	}
}
	
function pullingItemData(error, response, body) {
	if (error) {return console.error('Download failed:', error);}
	if(custom.IsJsonString(body)){
		var json = JSON.parse(body)

		for(i=0;i<json.length;i++){
			var itemData = {}
			itemData.id = json[i].id
			itemData.name = json[i].name
			itemData.level = json[i].level
			itemData.img = json[i].icon
			itemData.type = json[i].type
			itemData.rarity = json[i].rarity
			itemData.vendor_value = json[i].vendor_value
			itemData.chat_link = json[i].chat_link
			itemData.description = json[i].description
			itemData.default_skin = json[i].default_skin
			if(typeof json[i].details != "undefined"){
				if(typeof json[i].details.infix_upgrade != "undefined"){
					itemData.statID = json[i].details.infix_upgrade.id - 0
				}
				itemData.weaponType = json[i].details.type
				itemData.upgrade1 = json[i].details.suffix_item_id
				itemData.upgrade2 = json[i].details.secondary_suffix_item_id
			}
			
			for (var propName in itemData) { 
				if (itemData[propName] === null || itemData[propName] === undefined || itemData[propName] == "") {
					delete itemData[propName];
				}
			}
			
			itemDataBulk.push(itemData)
		}
		
		onComplete()
		completed = completed +1
		
	}
}

function onComplete(){
	if((totalLength +1) == completed){

	console.log("Success")
	
		request(
			{
				method: 'POST',
				uri: 'http://127.0.0.1:'+ data.port +'/gw2/v1/items',
				json: JSON.stringify(itemDataBulk),
				headers: {'auth': data.key, "contents": "dataInfo"}
			},
			function (error, response, body) {if (error) {return console.error('upload failed:', error);}}
		)
		
	}
	
}



