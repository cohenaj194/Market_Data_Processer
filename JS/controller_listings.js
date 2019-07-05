let functions = require('../JS/functions')

scriptController (false)

async function scriptController (newBuild) {
  let data = [
    {
      successMsg:"Finished Listings",
      url:"https://api.guildwars2.com/v2/commerce/listings",
      controller: "controller_listings",
      collection:"listings",
      queryLength:170,
      id:"id"
    }
  ]
  for(let i=0;i<data.length;i++){
    let params = [newBuild, data[i].url, data[i].controller, data[i].collection, data[i].queryLength, data[i].id]
    functions.runScript('./controller_general.js', data[i].successMsg, params)
  }
}

