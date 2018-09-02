const request 	= require('request');
const data 		= require("../data.json");
const custom 	= require("silveress_custom");
const format 	= process.argv[2];

let ids 		= [];
let itemDataBulk = [];
let totalLength = 0;
let completed = 0;

let getItemsOptions ={
	method: 'GET',
	uri: 'http://127.0.0.1:'+ data.port +'/gw2/v1/items/json/refreshstats2?beautify=min',
	headers: {'auth': data.key}
};

request(getItemsOptions,pullingItems);

function pullingItems(error, response, body) {
    if (error) {return console.error('Download failed:', error);}

    let body2 = JSON.parse(body);
    for (let i = 0; i < body2.length; i++) {
        if (typeof body2[i].name === 'undefined' && typeof format === 'undefined') {
            ids.push(body2[i].id)
        }
        if (typeof format !== 'undefined') {
            ids.push(body2[i].id)
        }
    }
    itemDataController()
}

function itemDataController() {
    let limiter = 200;

    if(ids.length <= limiter){
        totalLength = 1
    }else{
        totalLength = Math.trunc(ids.length/limiter);
    }

    for (let i = 0; i < (ids.length / limiter) + 1; i++) {
        let currentStart = i * limiter;
        let currentEnd = 0;
        if ((currentStart + limiter) > ids.length) {
            currentEnd = ids.length
        } else {
            currentEnd = (i * limiter) + limiter
        }

        let tmpArray = [];
        for (let j = currentStart; j < currentEnd; j++) {
            tmpArray.push(ids[j])
        }
        let urlIDs = tmpArray.join();


        let optionsItemData = {
            method: 'GET',
            url: 'https://api.guildwars2.com/v2/items?ids=' + urlIDs
        };
        request(optionsItemData, pullingItemData)
    }
}

function pullingItemData(error, response, body) {
    if (error) {return console.error('Download failed:', error);}
    if (custom.IsJsonString(body)) {
        let json = JSON.parse(body);
        for (let i = 0; i < json.length; i++) {

            let itemData = {};

            itemData.id = json[i].id;
            itemData.name = json[i].name;
            itemData.level = json[i].level;
            itemData.img = json[i].icon;
            itemData.type = json[i].type;
            itemData.rarity = json[i].rarity;
            itemData.vendor_value = json[i].vendor_value;
            itemData.chat_link = json[i].chat_link;
            itemData.description = json[i].description;
            itemData.default_skin = json[i].default_skin;
            itemData.AccountBound = false;
            if (typeof json[i].details !== "undefined") {

                itemData.weaponType = json[i].details.type;
                itemData.upgrade1 = json[i].details.suffix_item_id;
                itemData.upgrade2 = json[i].details.secondary_suffix_item_id;
            }
            if (typeof json[i].flags !== "undefined") {
                for (let ii = 0; ii < json[i].flags.length; ii++) {
                    itemData[json[i].flags[ii]] = true
                }
            }

            for (let propName in itemData) {
                if (itemData[propName] === null || itemData[propName] === undefined || itemData[propName] === "") {
                    delete itemData[propName];
                }
            }

            itemDataBulk.push(itemData);
        }

        onComplete();
        completed = completed + 1
    }
}


function onComplete() {
    if ((totalLength + 1) === completed) {
        request(
            {
                method: 'POST',
                uri: 'http://127.0.0.1:' + data.port + '/gw2/v1/items',
                json: JSON.stringify(itemDataBulk),
                headers: {'auth': data.key, "contents": "dataInfo"}
            },
            function (error, response, body) {
                if (error) {
                    return console.error('upload failed:', error);
                } else {
                    console.log("Success");
                }
            }
        )
    }
}