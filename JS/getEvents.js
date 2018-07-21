let startTimer = Date.now();


const   request 	= require('request');
const   data 		= require("../data.json");
const	mongodb 	= require('mongodb').MongoClient;
const	config  	= require('../config');
const	logger  	= require('../logger');

let optionsPull = {
    method: 'GET',
    url: "https://sheets.googleapis.com/v4/spreadsheets/1nnbxVbRhOR2YOHYEAlBft_T8uP7veEIkdeAVac4LopY/values/Events?key=" + data.googleSheets
};







//request(optionsPull,pullingRecipes);



mongodb.connect(config.db.uri, async (err, client) => {

    if (err) {
        logger.bulkLogger("error", 'An error occurred while attempting to connect to MongoDB: ' + err);
        process.exit(1)
    }
    const db = client.db(config.db.database);

    request(optionsPull, function(error, response, body) {
        let requestData = JSON.parse(body);
        if(typeof requestData.values !== "undefined" || requestData.values.length !==0){
            let updateArray = [];
            let fields = requestData.values[0];
            for(let i=1;i<requestData.values.length;i++){
                let tmp = {};
                for(let j=0;j<fields.length;j++){
                    tmp[fields[j].toLowerCase()] = requestData.values[i][j];
                }
                if(typeof tmp.colour === "undefined"){
                    tmp.colour = "#bfbfbf"
                }
                tmp.id = tmp.id -0;

                tmp.label = {text:tmp.name};
                delete tmp.name;

                try{
                    tmp.to =  new Date(tmp.to).getTime();
                    tmp.from =  new Date(tmp.from).getTime();

                    let updateParameter = {
                        updateOne:
                            {
                                "filter": {"id": tmp.id},
                                "update": {$set: tmp},
                                "upsert": true
                            }
                    };
                    updateArray.push(updateParameter)
                }catch(error){
                    timerEnd(client)
                }
            }

            db.collection("dateRanges").bulkWrite(updateArray, {ordered: false})
                .then(() => {timerEnd(client)})
                .catch((err) => {
                    logger.bulkLogger("error", err);
                    timerEnd(client);
                });

        }
    });


    //timerEnd(client);
});

function timerEnd(client){
    logger.bulkLogger("info", "Days: Time taken "+(Date.now() - startTimer)/1000 +"s");
    client.close();
}