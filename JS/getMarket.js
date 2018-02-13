const request 	= require('request');
const http 		= require('http');
const https 	= require('https');
const cheerio 	= require('cheerio');
const data 		= require("../data.json");
const custom 	= require("./custom.js");
const gpvlu 	= "GPVLU=" + data.GPVLU

var ISO 		= new Date().toISOString()
var region 		= process.argv[2]
var region2 	= region.toLowerCase()

// To slow down requests, too fast and it doesent return values, lower = slower
http.globalAgent.maxSockets = 10;
https.globalAgent.maxSockets = 10;

function compare(a,b) {if (a.each < b.each)return -1;if (a.each > b.each)return 1;return 0;}

// Create arrays for use later
var ids = [];
var sales = [];	
var names = [];	
var j = 0;
var items = [];
var listings = [];

var next = ""
var count = 0

function pullPage(error, response, body) {
	custom.cleanBody(body)
	
	$ = cheerio.load(body)
	
	// Checks if there is an error in loading teh page, giving it a few attempts before dumping the data
	if($('.pMarket.error section .message').text().trim() == "We apologize for the inconvenience. Please try again later."){
		if(count == 5){
			updateDB()
		}else{
			count++
			nextPage(next)
		}
	}
	
	if (error) {return console.error('Pullpage failed', error);}
	if (!error && response.statusCode == 200) {
		count = 0

		// A value greater than one means there is data
		var rowsLoaded =  $('tr').length
		var rowsLoaded2 = rowsLoaded - 1		
		
		// Check to see if its a bad result. Either No items or failed Key
		if(rowsLoaded != 0){
			
			// Find next page
			next = $('a.next').attr('data-stepper')
			
			for (var i = 0; i < rowsLoaded -1; i++){
				var row = $('tr').eq(i)
				var img = $('tr img').eq(i).attr('src')

				// Find data strings
				var headerData1 = JSON.parse(row.attr('data-item'))
				var headerData2 = JSON.parse(row.attr('data-sale'))
				
				// Extract data
				var ID = headerData1.item -0
				var name = headerData1.name	
				var category = headerData1.ct3
				var saleID = headerData2.sale - 0
				var quantity = headerData2.amount - 0
				var price = headerData2.price - 0
				var each = price/quantity
				var rank = $('th').eq(i).attr('class').replace(/grade_/g,"") -0
				var stats = ""
				
				// Restore apostfies
				var name = name.replace("&apos;","'")	
				if($('figcaption').eq(i).children().length ==2 && $('figcaption').eq(i).children().last().children().length ==0){
					var item = {
						"id":ID,
						"category":category,
						"stats":$('figcaption').eq(i).children().last().text(),
						"updated": ISO
					}
				}else{
					var item = {
						"id":ID,
						"category":category,
						"updated": ISO
					}
				}

				var historyBlank = {
					"name": name,
					"id":ID,
					"fastUpdate":"FALSE",
					"ISO":ISO,
					"listings":[]
				}				

				if (sales.indexOf(saleID) == -1) {
					// Add to sales to avoid duplicate entries due to items moving, cant do anythign about missed items.
					sales.push(saleID)
					
					if (ids.indexOf(ID) == -1) {
						// adding to ids to keep track of what items have the base data added to DB
						ids.push(ID)
						names.push(name)
						
						//Adding item info to array
						items.push(item)
						// Creating entries for Current and History
						listings.push(historyBlank)
					}	
						
					//console.log(ids.indexOf(ID))
					listings[ids.indexOf(ID)]["listings"].push({"saleID":saleID, "price":price,"count":quantity, "each": each})
					console.log(region + "\t" + ID + "\t" + names.length + "\t" + name);
					
				}				
			}
			j++
			if (typeof(next) != "undefined"){
				nextPage(next)
				//updateDB()
			}
			if (typeof(next) == "undefined"){
				console.log(listings.length)
				updateDB()
			}
		}
	}
}

function nextPage(nextID){
	var options = {
		url: 'http://' + region + '-bnsmarket.ncsoft.com/bns/bidder/search.web?ct=0-0&exact=&grade=0&level=0-0&prevq=&q=&sort=name-asc&stepper='+ nextID +'&type=SALE',
		headers: { 
			'User-Agent': 'BnsIngameBrowser',
			'Cookie': gpvlu,
			'Reason': data.cookieMisc
		}
	};
	request(options,pullPage,console.log("\b"))
}

function updateDB(){
	//items
	var items2 = JSON.stringify(items)
	request(
		{
			method: 'POST',
			uri: 'http://127.0.0.1:'+ data.port +'/bns/v3/items/',
			json: items2,
			headers: {'auth': data.key}
		},
		function (error, response, body) {
			if (error) {return console.error('upload failed:', error);}
		}
	)
	
	//listings
	for (var i = 0; i < listings.length; i++){
		var totalListings = listings[i].listings.length
		var totalListed = 0
		
		for (var j = 0; j < listings[i].listings.length; j++){
			var totalListed = totalListed + listings[i].listings[j].count
			
		}
		listings[i].totalListings = totalListings
		listings[i].totalListed = totalListed
		listings[i].listings.sort(compare)

		if(i == listings.length -1){
			listings2 = JSON.stringify(listings)
			request(
				{
					method: 'POST',
					uri: 'http://127.0.0.1:'+ data.port +'/bns/v3/market/'+region2+'/',
					json: listings2,
					headers: {'auth': data.key}
				},
				function (error, response, body) {
					if (error) {return console.error('upload failed:', error);}
				}
			)
			
		}
	}
	
}

nextPage("")	