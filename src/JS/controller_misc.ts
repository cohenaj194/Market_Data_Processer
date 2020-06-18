let startTimer = Date.now()

import axios from "axios"

import { liftDB, dataToDbArray , addItemBulk} from "../config/db"
import { logDB, googleSheets } from "../config/config"
import { logToDB } from "./functions";
import {Logger} from "../classes/Logger"
const logger = new Logger()

let miscSpreadsheet = '1yv-NoymsEeEd4NKj8JNM5o0NP2i5dsyxcQy1ohEcJrg'
let timer = {}

controller().then(() => console.log("Complete")).catch((err) => logger.console(err));
async function controller () {
  let {db, client} = await liftDB ();
  timer["connection"] = (Date.now() - startTimer) / 1000

  // run all of these in paralell
  await Promise.all(
      [
          getRaid(db),
          fourWinds(db)
      ]
  ).catch(err => console.log(err))

  timer["finish"] = (Date.now() - startTimer) / 1000
  await logToDB(db, logDB, 'info', 'controller_misc', 'success', timer, true)
  await client.close()
}

async function getRaid (db) {
  let page = "Raids"
  let collection = 'misc_raidMarketable'
  let url = `https://sheets.googleapis.com/v4/spreadsheets/${miscSpreadsheet}/values/${page}?key=${googleSheets}`

  let dataArray = []
  let response = await axios.get(encodeURI(url)).then(response => response).catch((err)=> {console.log(err);return {status:400,data:{values:[]}}})
  if (response.status !== 200 ) { return null }

  let formatted = response.data
  let headers = formatted.values[0]
  for (let i = 1; i < formatted.values.length; i++) {
    let tmp = { row: i }
    let row = formatted.values[i]
    for (let j = 0; j < headers.length; j++) {
      let header = headers[j]
      let value = row[j]
      if (typeof value === 'undefined') { continue }
      // no need for the name, can pull it from ID
      if (header === 'Name') { continue }
      if (header === 'ID') { value = value - 0 }
      if (header === 'Cost') { value = value - 0 }
      if (header === 'Gold') { value = value - 0; value = value * 10000 }
      header = header.toLowerCase()
      tmp[header] = value
    }
    dataArray.push(tmp)
  }

  if (dataArray.length > 0) {
    let updateArrayItems = dataToDbArray(dataArray, 25000, 'row')
    await addItemBulk(db, collection, updateArrayItems)
    timer[collection] = (Date.now() - startTimer) / 1000
  }
}

async function fourWinds (db){
  let page = "Four_Winds_Box"
  let collection = 'misc_festivals'
  let url = `https://sheets.googleapis.com/v4/spreadsheets/${miscSpreadsheet}/values/${page}?key=${googleSheets}`

  let dataArray = []
  let response = await axios.get(encodeURI(url)).then(response => response).catch((err)=> {console.log(err);return {status:400,data:{values:[]}}})
  if (response.status !== 200 ) { return null }

  let formatted = response.data
  let headers = formatted.values[0]
  for (let i = 1; i < formatted.values.length; i++) {
    let tmp = { row: i }
    let row = formatted.values[i]
    for (let j = 0; j < headers.length; j++) {
      let header = headers[j].toLowerCase()
      let cell = row[j]
      if (typeof cell === 'undefined') {continue}
      // no need for the name, can pull it from ID
      if (header === 'item') {continue}

      if (header === 'id') {cell = cell - 0}
      if (header === 'year') {cell = cell - 0}
      if (header === 'quantity') {cell = cell - 0}

      if (header === 'start' || header === 'end') {cell = cell + "T12:00:00Z"}

      tmp[header] = cell
    }
    dataArray.push(tmp)
  }

  if (dataArray.length > 0) {
    let updateArrayItems = dataToDbArray(dataArray, 25000, 'row')
    await addItemBulk(db, collection, updateArrayItems)
    timer[collection] = (Date.now() - startTimer) / 1000
  }

}