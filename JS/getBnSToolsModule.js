var https = require('https');
var fs = require('fs');

var request = https.get("https://bnstools.info/script/bnstools_ranking_scoring.js", function(response) {
	if(response.statusCode == 200){
		response.pipe(fs.createWriteStream("customBnSTools.js"));
	}
});