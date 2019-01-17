const request 	= require('request')
const data 		= require('../data.json')

let recipes 	= []
let IDs			= []

let optionsPull = {
  method: 'GET',
  url: 'https://sheets.googleapis.com/v4/spreadsheets/12zHVUJMWiFFIVvDbgwHGx_pdNXG7C-k2731Nb4Gb9W0/values/Recipes?key=' + data.googleSheets
}

function pullingRecipes (error, response, body) {
  let body2 = JSON.parse(body)
  let json = body2.values

  const indexArray = ['id', 'createdBy', 'output', 'outputQuantity', 'item_1_id', 'item_1_quantity', 'item_2_id', 'item_2_quantity', 'item_3_id', 'item_3_quantity', 'item_4_id', 'item_4_quantity']
  let index = []

  for (let i = 0; i < json[0].length; i++) {
    function addToIndex (searchTerm) {
      if (json[0][i] === searchTerm) {
        let temp = {}
        temp.header = searchTerm
        temp.index = i
        index.push(temp)
      }
    }
    for (let j = 0; j < indexArray.length; j++) {
      addToIndex(indexArray[j])
    }
  }

  for (let i = 1; i < json.length; i++) {
    let temp = {}

    for (let j = 0; j < index.length; j++) {
      temp[index[j].header] = json[i][index[j].index]
      if (index[j].header !== 'createdBy') {
        temp[index[j].header] = temp[index[j].header] - 0
      }

      if (
        index[j].header === 'id' ||
				index[j].header === 'item_1_id' ||
				index[j].header === 'item_2_id' ||
				index[j].header === 'item_3_id' ||
				index[j].header === 'item_4_id'
      ) {
        if (IDs.indexOf(json[i][index[j].index]) === -1 && json[i][index[j].index] !== '#N/A' && json[i][index[j].index] > 0) {
          IDs.push(json[i][index[j].index])
        }
      }
    }

    recipes.push(temp)
  }

  request(
    {
      method: 'POST',
      uri: 'http://127.0.0.1:' + data.port + '/gw2/v1/recipes/input',
      json: JSON.stringify(recipes),
      headers: { 'auth': data.key }
    },
    function (error) {
      if (error) { return console.error('upload failed:', error) }
    }
  )

  let result = {}
  result.ids = IDs

  request(
    {
      method: 'POST',
      uri: 'http://127.0.0.1:' + data.port + '/gw2/v1/ids/',
      json: JSON.stringify(result),
      headers: { 'auth': data.key }
    },
    function (error) {
      if (error) { return console.error('upload failed:', error) }
    }
  )
}

request(optionsPull, pullingRecipes)
