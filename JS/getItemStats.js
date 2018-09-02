const request 	= require('request');
const data 		= require("../data.json");
const custom 	= require("silveress_custom");


var serverOutput = [];
var ids2 		= [];
var itemDataBulk2 = [];
var totalLength2 = 0;
var completed2 = 0;


var getItemsOptions ={
	method: 'GET',
	uri: 'http://127.0.0.1:'+ data.port +'/gw2/v1/items/json/refreshstats2?beautify=min',
	headers: {'auth': data.key}
};

request(getItemsOptions,pullingItems);

function pullingItems(error, response, body) {
	if (error) {return console.error('Download failed:', error);}
	var body2 = JSON.parse(body);
	
	
	var itemCount = body2.length;
	for (i=0; i< itemCount;i++){
		if (typeof body2[i].statID !== 'undefined' && ids2.indexOf(body2[i].statID) === -1 && typeof body2[i].statName === 'undefined'){
			ids2.push(body2[i].statID)
		}
		if (typeof body2[i].statID !== 'undefined' && typeof body2[i].statName === 'undefined'){
			serverOutput.push(body2[i])
		}
	}
	if(body.length > 0){
		itemStatController()
	}
}

function itemStatController(){
	var limiter = 200;

    if(ids2.length <= limiter){
        totalLength2 = 1
    }else{
        totalLength2 = Math.trunc(ids2.length/limiter);
    }
	
	
	for (i=0; i< (ids2.length/limiter )+1;i++){
		
		var currentStart 	= i * limiter;
		var currentEnd = 0;
		if( (currentStart + limiter) > ids2.length){
			currentEnd 		= ids2.length
		}else{
			currentEnd 		= (i * limiter) + limiter
		}

		var tmpArray 		= [];
		for(j= currentStart; j< currentEnd; j++){
			tmpArray.push(ids2[j])
		}
		var urlIDs = tmpArray.join();
		
		
		var optionsStatData = {
			method: 'GET',
			url:'https://api.guildwars2.com/v2/itemstats?ids='+ urlIDs
		};
		request(optionsStatData,pullingStatData)
	}
}



function pullingStatData(error, response, body) {
	if (error) {return console.error('Download failed:', error);}
	if(custom.IsJsonString(body)){
		var json = JSON.parse(body);

		for(i=0;i<json.length;i++){
			var itemData = {};
			itemData.statID = json[i].id;
			itemData.statName = json[i].name;
			
			
			itemDataBulk2.push(itemData)
		}
		
		onCompleteStats();
		completed2 = completed2 +1
		
	}
}


function statIDtoName(id){
	var statName = "ErrorSilver";
	for(j = 0;j<itemDataBulk2.length;j++){
		if(itemDataBulk2[j].statID ===  id){
			statName = itemDataBulk2[j].statName 
		}
	}
	return statName
}

function onCompleteStats(){
	if((totalLength2 +1) === completed2){
		itemDataController()
	}
}

function itemDataController(){
	for(i=0;i<serverOutput.length;i++){
		serverOutput[i].id = serverOutput[i].id - 0;
		if (typeof serverOutput[i].statID !== 'undefined'){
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