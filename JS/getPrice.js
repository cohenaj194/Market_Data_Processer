const request 	= require('request');
const data 		= require("../data.json");

let output = {};
let dataTemp = [];
let requestsTotal = 0;
let requestsFinished = 0;
output.ISO = new Date().toISOString();

let optionsIDs = {
	method: 'GET',
	url: 'http://127.0.0.1:'+ data.port +'/gw2/v1/items/json/refreshstats2?beautify=min',
	headers: {'auth': data.key}
};

function pullIDs(error, response, body) {
    let json = JSON.parse(body);
    let ids = [];
    let limiter = 200;
	
	for(let i=0;i<json.length;i++){
		ids.push(json[i].id)
	}

    if(ids.length <= limiter){
        requestsTotal = 1
    }else{
        requestsTotal = Math.trunc(ids.length/limiter);
    }


    for(let i=0; i< (ids.length/limiter )+1;i++){
        let currentStart 	= i * limiter;
        let currentEnd = 0;
		if( ((i * limiter) + limiter) > ids.length){
			currentEnd 		= ids.length
		}else{
			currentEnd 		= (i * limiter) + limiter
		}

        let tmpArray 		= [];
		for(let j= currentStart; j< currentEnd; j++){
			tmpArray.push(ids[j])
		}
        let urlIDs = tmpArray.join();

        let optionsListings = {
			method: 'GET',
			url: 'https://api.guildwars2.com/v2/commerce/prices?ids=' + urlIDs
		};

		request(optionsListings,processListings,console.log("\b"))
	}
}

function processListings(error, response, body){
	requestsFinished = requestsFinished +1;
	let json = JSON.parse(body);
	if(typeof json.length !== "undefined"){
		for(let i=0;i<json.length;i++){
            let temp = {};
			temp.id 				= json[i].id;
			temp.marketable			= true;
			temp.buy_quantity 		= json[i].buys.quantity;
			temp.buy_price 			= json[i].buys.unit_price;
			temp.sell_quantity 		= json[i].sells.quantity;
			temp.sell_price 		= json[i].sells.unit_price;
			
			dataTemp.push(temp)
		}
		isComplete()
	}
}

function isComplete(){	
	if(requestsTotal === requestsFinished){
		output.info = dataTemp;
		request(
			{
				method: 'POST',
				uri: 'http://127.0.0.1:'+ data.port +'/gw2/v1/input/',
				json: JSON.stringify(output),
				headers: {'auth': data.key}
			},
			function (error) {
				if (error) {return console.error('upload failed:', error);}
			}
		)
	}
	
}

request(optionsIDs,pullIDs,console.log("\b"));