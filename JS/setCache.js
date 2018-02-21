const request 	= require('request');
const http 		= require('http');
const https 	= require('https');
const data 		= require("../data.json");
const fs 		= require('fs');

fs.rmdirSync("/data/cache/gw2")
fs.mkdirSync("/data/cache/gw2")
fs.mkdirSync("/data/cache/gw2/temp")

var optionsJSON = {
	method: 'GET',
	url: 'http://127.0.0.1:'+ data.port +'/gw2/v1/output/json',
	headers: {'auth': data.key}
}
var optionsCSV = {
	method: 'GET',
	url: 'http://127.0.0.1:'+ data.port +'/gw2/v1/output/csv',
	headers: {'auth': data.key}
}

function pullJSON(error, response, body) {
	console.log("JSON cached")
}
function pullCSV(error, response, body) {
	console.log("CSV cached")
}

request(optionsJSON,pullJSON,console.log("\b"))
request(optionsCSV,pullCSV,console.log("\b"))