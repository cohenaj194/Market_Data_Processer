const request 	= require('request');
const data 		= require("../data.json");

let output = [];
let requestsTotal = 0;
let requestsFinished = 0;

let optionsIDs = {
	method: 'GET',
	url: 'https://api.guildwars2.com/v2/skins'
};

function pullIDs(error, response, body) {
    let ids = JSON.parse(body);
    let limiter = 200;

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
			url: 'https://api.guildwars2.com/v2/skins?ids=' + urlIDs
		};
		request(optionsListings,processListings,console.log("\b"))
	}
}

function processListings(error, response, body){
	requestsFinished = requestsFinished +1;
	let json = JSON.parse(body);
	if(typeof json.length !== "undefined"){
		for(let i=0;i<json.length;i++){
           output.push(json[i])
		}
		isComplete()
	}
}

function isComplete(){	
	if(requestsTotal === requestsFinished){
		request(
			{
				method: 'POST',
				uri: 'http://127.0.0.1:'+ data.port +'/gw2/v1/skins/',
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