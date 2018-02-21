const request 	= require('request');
const http 		= require('http');
const https 	= require('https');
const data 		= require("../data.json");
const fs 		= require('fs');
const rimraf 	= require('rimraf');

var optionsJSON = {
	method: 'GET',
	url: 'https://api.silveress.ie/gw2/v1/output/json',
	headers: {'auth': data.key}
}
var optionsCSV = {
	method: 'GET',
	url: 'https://api.silveress.ie/gw2/v1/output/csv',
	headers: {'auth': data.key}
}

function pullJSON(error, response, body) {
	console.log("JSON cached")
}
function pullCSV(error, response, body) {
	console.log("CSV cached")
}

function getDirectories(path) {
  return fs.readdirSync(path).filter(function (file) {
    return fs.statSync(path+'/'+file).isDirectory();
  });
}


function deleteCache(){
	var directories = getDirectories("/data/cache/gw2")

	directories = directories.filter(function(item) { 
		return item !== "temp"
	})

	for(i=0;i<directories.length;i++){
		var folder = "/data/cache/gw2/"+directories[i]

		if(i == directories.length-1){
			rimraf(folder, function () {
				console.log("Deleted "+folder);
				request(optionsJSON,pullJSON,console.log("\b"));
				request(optionsCSV,pullCSV,console.log("\b"));
			});
		}else{
			rimraf(folder, function () {console.log("Deleted "+folder)});
		}
	}
}

deleteCache()