const	config  	= require('../config')
const 	ua 			= require('universal-analytics')
const 	uuid 		= require('uuid-by-string')
const 	ga 			= config.ga


function IsJsonString(str) {
	try {
		JSON.parse(str);
	} 
	catch (e) {
		return false;}
	return true;
}
function capitalize(str) {
    return str.charAt(0).toUpperCase() + str.slice(1);
}

function cleanQuery(query){
	var keys = Object.keys(query);
	for (i=0; i < keys.length;i++){
		if(!isNaN(query[keys[i]]-0)){
			query[keys[i]] = query[keys[i]]-0;
			}
		if(query[keys[i]] == "true"){
			query[keys[i]] = true;
			}
		if(query[keys[i]] == "false"){
			query[keys[i]] = false;
		}
	}
	delete query.limit
	delete query.skip
	delete query.beautify
	delete query.livecount
	delete query.site
	return query;
}

function cleanBody(body){
	body = body.replace(/&quot;/g,'"') 						// cleans quotations
	body = body.replace(/&#xAE08;/g,"") 					// Cleans KR Gold
	body = body.replace(/&#xC740;/g,"") 					// Cleans KR Silver
	body = body.replace(/&#xB3D9;/g,"") 					// Cleans KR Bronze
	body = body.replace(/금/g,"") 							// Cleans KR Gold2
	body = body.replace(/은/g,"") 							// Cleans KR Silver2
	body = body.replace(/동/g,"") 							// Cleans KR Bronze2
	body = body.replace(/동/g,"") 							// Cleans KR Bronze2
	body = body.replace("<!-- (s) 비무 정보 ncw only--","") 	// makes hidden div's visible
	body = body.replace("(e) 비무 정보 -->","") 				// makes hidden div's visible
	body = body.replace(/ · /g,". Trigger:")				// Strange characters, no idea what they are
				
	return body
}

function beautifyJSON(body,flag) {
	if(flag =="min" || flag =="human"){
		if(flag =="min"){
			return JSON.stringify(body);
		}
		if(flag =="human"){
			return JSON.stringify(body, null, '\  ');
		}
	}else{
		return JSON.stringify(body, null, '\  ');
	}
}

function characterCounts(json){
	jsonEU =json.filter(function(item){
		return item.region == "eu";
	});
	jsonNA =json.filter(function(item){
		return item.region == "na";
	});

	var data = {}
	data.ISO = new Date().toISOString()
	data.total = json.length
	data.eu = jsonEU.length
	data.na = jsonNA.length
	
	for (i=0; i < jsonEU.length; i++){
		if(typeof data["eu " +jsonEU[i].playerClass] == "undefined"){
			data["eu " +jsonEU[i].playerClass] = 0
		}
		data["eu " +jsonEU[i].playerClass]= data["eu " +jsonEU[i].playerClass]+1
	}
	for (i=0; i < jsonNA.length; i++){
		if(typeof data["na " +jsonNA[i].playerClass] == "undefined"){
			data["na " +jsonNA[i].playerClass] = 0
		}
		data["na " +jsonNA[i].playerClass]= data["na " +jsonNA[i].playerClass]+1
	}
	//console.log(data)
	return data
}

function clanCounts(json){
	jsonEU =json.filter(function(item){
		return item.region == "eu";
	});
	jsonNA =json.filter(function(item){
		return item.region == "na";
	});

	var data = {}
	data.ISO = new Date().toISOString()
	data.total = json.length
	data.eu = jsonEU.length
	data.na = jsonNA.length
	
	return data
}

function sendPageview(req){
	var currentUuid = uuid(req.userAgent() + req.headers["accept-language"] + req.headers["x-forwarded-for"])
	var pageview 	= {}
	
	pageview.dp 	= req.href()
	pageview.ua 	= req.userAgent()
	pageview.uip 	= req.headers["x-forwarded-for"]
	
	ua(ga,currentUuid,{https: true})
		.pageview(pageview)
		.send()
}

module.exports.IsJsonString 	= IsJsonString
module.exports.capitalize 		= capitalize
module.exports.cleanQuery 		= cleanQuery
module.exports.cleanBody 		= cleanBody
module.exports.beautifyJSON 	= beautifyJSON
module.exports.characterCounts 	= characterCounts
module.exports.clanCounts 		= clanCounts
module.exports.sendPageview 	= sendPageview