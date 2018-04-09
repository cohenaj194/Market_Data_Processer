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
		if (typeof body[i].name == 'undefined' && typeof format == 'undefined'){
			ids.push(body[i].id)
		}
		if (typeof body[i].statName == 'undefined' && typeof body[i].statID != 'undefined' && typeof format == 'undefined' && ids2.indexOf(body[i].statID) == -1){
			ids2.push(body[i].statID)
		}
		if (typeof format != 'undefined'){
			ids.push(body[i].id)
			if(typeof body[i].statID != 'undefined'  && ids2.indexOf(body[i].statID) == -1){
				ids2.push(body[i].statID)
			}
		}
	}
	//itemDataController()
	itemStatController()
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

var test = 0
function pullingItemData(error, response, body) {
	if (error) {return console.error('Download failed:', error);}
	if(custom.IsJsonString(body)){
		var json = JSON.parse(body)

		for(i=0;i<json.length;i++){

				var itemData = {}
				test = test +1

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
					
					itemData.weaponType = json[i].details.type
					itemData.upgrade1 = json[i].details.suffix_item_id
					itemData.upgrade2 = json[i].details.secondary_suffix_item_id
					
					if(typeof json[i].details.infix_upgrade != "undefined"){
						itemData.statID = json[i].details.infix_upgrade.id - 0
						if(ids2.indexOf(itemData.statID) != -1){
							itemData.statName = statIDtoName(itemData.statID)
						}
					}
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

function onComplete(){
	if((totalLength +1) == completed){

	console.log("Success")
	console.log(totalLength *200)
	console.log(test)
	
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
function statIDtoName(id){
	var statName = "ErrorSilver"
	for(i = 0;i<itemDataBulk2.length;i++){
		if(itemDataBulk2[i].statID ==  id){
			statName = itemDataBulk2[i].statName 
		}
	}
	return statName
}

function onCompleteStats(){
	if((totalLength2 +1) == completed2){
		itemDataController()
	}
}