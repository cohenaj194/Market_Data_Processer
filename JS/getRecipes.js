const request 	= require('request');
const data 		= require("../data.json");
const custom 	= require("./custom.js");

var recipes 	= []

var optionsPull = {
	method: 'GET',
	url: "https://sheets.googleapis.com/v4/spreadsheets/1zmmElhrVYVEBS_8k2GrfA40IHpCpQ85nfBCOJwgMgII/values/Recipes?key=" + data.googleSheets
};

function pullingRecipes(error, response, body) {
	var body2 = JSON.parse(body)
	
	for (i=1; i<  body2.values.length; i++){
		if(custom.IsJsonString(body2.values[i][0])){
			recipes.push(body2.values[i][0])	
		}
	}
	request(
		{
			method: 'POST',
			uri: 'http://127.0.0.1:'+ data.port +'/bns/v3/recipe/',
			json: recipes,
			headers: {'auth': data.key}
		},
		function (error, response, body) {
			if (error) {return console.error('upload failed:', error);}
			console.log("Recipes added: " +  recipes.length);
		}
	)
}

request(optionsPull,pullingRecipes)