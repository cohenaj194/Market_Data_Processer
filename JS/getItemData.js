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

if(epochTime.getHours() == 0 && 30 <= epochTime.getMinutes() && epochTime.getMinutes() < 35){
	format = "full"
}

var getItemsOptions ={
		method: 'GET',
		uri: 'http://127.0.0.1:'+ data.port +'/bns/v3/items/',
}

request(getItemsOptions,pullingItems)

function pullingItems(error, response, body) {
	if (error) {return console.error('Download failed:', error);}
	
	var body = JSON.parse(body)
	
	var itemCount = body.length
	for (i=0; i< itemCount;i++){
		if (typeof body[i].merchantValue == 'undefined' && typeof format == 'undefined'){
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
			url:'http://eu-bnsmarket.ncsoft.com/bns/seller/item.web?item='+ ids[i],
			headers: { 'User-Agent': 'BnsIngameBrowser','Cookie': gpvlu,}
		}	
		request(optionsItemData,pullingItemData)
	}
}
	
function pullingItemData(error, response, body) {
	if(custom.IsJsonString(body) && JSON.parse(body).id > 0){
		var body2 = JSON.parse(body)
		console.log(body2.name)
		body2.id = body2.id - 0
		body2.guideUnitPrice = body2.guideUnitPrice - 0
		body2.itemTaxRate = body2.baseFee/10
		body2.img = body2.imageUrl
		body2.rank = body2.grade - 0 
		body2.merchantValue = body2.price - 0
		body2.characterLevel = body2.level - 0
		
		if(body2.sex==""){
			delete body2.sex
		}
		if(body2.race==""){
			delete body2.race
		}
		if(body2.job=="NONE"){
			delete body2.job
		}
		if(body2.job1=="NONE"){
			delete body2.job1
		}else{
			body2.class = []
			body2.class.push(body2.job1)
			delete body2.job1
		}
		if(body2.job2=="NONE"){
			delete body2.job2
		}else{
			body2.class = []
			body2.class.push(body2.job2)
			delete body2.job2
		}
		
		delete body2.baseFee
		delete body2.imageUrl
		delete body2.grade
		delete body2.price
		delete body2.level
		
		var items = JSON.stringify(body2)
		var items = "[" + items + "]"
		request(
		{
			method: 'POST',
			uri: 'http://127.0.0.1:'+ data.port +'/bns/v3/items/',
			json: items,
			headers: {'auth': data.key}
		},
		function (error, response, body) {if (error) {return console.error('upload failed:', error);}}
	)
		
	}
}