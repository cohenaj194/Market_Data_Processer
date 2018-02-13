const request 	= require('request');
const data 		= require("../data.json");

var optionsDelList = {
	method: 'GET',
	url: "https://sheets.googleapis.com/v4/spreadsheets/1tHYgnU2mIgLRRBr0ppro7A4N2J3bmzHmz4m7PYnvchM/values/List?key=" + data.googleSheets
};

function pullingDelList(error, response, body) {
	var body2 = JSON.parse(body)
	
	for (i=1; i<  body2.values.length; i++){	
		var name = body2.values[i][0]
		var region = body2.values[i][1]
		request(
			{
				method: 'DELETE',
				uri: 'http://127.0.0.1:'+ data.port +'/bns/v3/character/deletion/'+region+'/'+name,
				headers: {'auth': data.key}

			},
			function (error, response, body) {
				if (error) {return console.error('upload failed:', error);}
			}
		)
	}
}

request(optionsDelList,pullingDelList)