let startTimer = Date.now()

const rp = require('request-promise-native')
const custom = require('silveress_custom')

import { liftDB } from "../config/db"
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

  let updateItems = await getRaid()
  timer["getRaid"] = (Date.now() - startTimer) / 1000

  for (let i = 0; i < updateItems.collections.length; i++) {
    let collection = updateItems.collections[i]
    let updateArrayItems = custom.dataToDbArray(updateItems[collection], 25000, 'row')

    for (let j = 0; j < updateArrayItems.arrays + 1; j++) {
      if (updateArrayItems[j].length > 0) {
        await db.collection(collection).bulkWrite(updateArrayItems[j], { ordered: false }).catch((err) => { console.log('error', 'setting' + collection + ': ' + err) })
      }
    }
    timer[collection] = (Date.now() - startTimer) / 1000
  }

  timer["finish"] = (Date.now() - startTimer) / 1000
  await logToDB(db, logDB, 'info', 'controller_misc', 'success', timer, true)
  await client.close()
}

async function getRaid () {
  let updateItems = { collections: [] }
  let url = 'https://sheets.googleapis.com/v4/spreadsheets/' + miscSpreadsheet + '/values/Raids?key=' + googleSheets
  let result = await custom.getURL(rp, url)
  if (typeof result.body === 'undefined' || typeof result.error !== 'undefined') { return null }
  let data = JSON.parse(result.body)
  if (typeof data.values === 'function') { return null }

  let collection = 'raidMarketable'
  if (typeof updateItems['misc_' + collection] === 'undefined') {
    updateItems['misc_' + collection] = []
    updateItems.collections.push('misc_' + collection)
  }

  let headers = data.values[0]
  for (let i = 1; i < data.values.length; i++) {
    let tmp = { row: i }
    let row = data.values[i]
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
    updateItems['misc_' + collection].push(tmp)
  }
  return updateItems
}
