/*
  This handles gets data from external repos and spreadsheets
*/

import axios from "axios"
import { googleSheets } from "../config/config"

import { PG_Manager } from "../config/db"
import {festivals, raid_marketable} from "../config/db_entities"

let misc_spreadsheet_id = '1yv-NoymsEeEd4NKj8JNM5o0NP2i5dsyxcQy1ohEcJrg'

controller().then(() => console.log("Complete")).catch((err) => console.log(err));
async function controller () {
  let pg = new PG_Manager();
  await pg.lift()

  // run all of these in paralell
  await Promise.all([get_raid(pg), get_festival_four_winds(pg)])
      .catch(err => console.log(err))

  await pg.down();
}

interface Spreadsheet_Response {
  values: string[][]
}

async function get_raid (pg: PG_Manager) {
  let url = `https://sheets.googleapis.com/v4/spreadsheets/${misc_spreadsheet_id}/values/Raids?key=${googleSheets}`
  // does not matter if it errors, still can be "processed"
  let response: {data: Spreadsheet_Response} = await axios.get(encodeURI(url)).catch((err)=> {console.log(err);return {data:{values:[]}}})

  let dataArray: raid_marketable[] = []
  let result = response.data
  let headers = result.values[0]
  for (let i = 1; i < result.values.length; i++) {
    let tmp: raid_marketable = {
      row: i,
      id: 0,
      cost: 0,
      gold: 0,
      currency: "",
    }
    let row = result.values[i]
    for (let j = 0; j < headers.length; j++) {
      let value = row[j]
      switch(headers[j]){
        case "ID" :{
          tmp.id = parseInt(value, 10);
          break;
        }
        case "Cost" :{
          tmp.cost = parseInt(value, 10);
          break;
        }
        case "Gold" :{
          tmp.gold = parseInt(value, 10) * 10000;
          break;
        }
        case "Currency" :{
          tmp.currency = value;
          break;
        }
        default: {
          // Name will fall into here
          break;
        }
      }
    }
    dataArray.push(tmp)
  }

  if (dataArray.length > 0) {
    await pg.update_bulk(raid_marketable, dataArray);
  }
}

async function get_festival_four_winds (pg: PG_Manager) {
  let url = `https://sheets.googleapis.com/v4/spreadsheets/${misc_spreadsheet_id}/values/Four_Winds_Box?key=${googleSheets}`
  // does not matter if it errors, still can be "processed"
  let response: {data: Spreadsheet_Response} = await axios.get(encodeURI(url)).catch((err)=> {console.log(err);return {data:{values:[]}}})

  let dataArray: festivals[] = []
  let result = response.data
  let headers = result.values[0]
  for (let i = 1; i < result.values.length; i++) {
    let tmp: festivals = {
      row: i,
      festival: "",
      type: "",
      year: 0,
      start: "",
      end: "",
      id: 0,
      quantity: 0,
    }
    let row = result.values[i]
    for (let j = 0; j < headers.length; j++) {
      let value = row[j]
      switch(headers[j]){
        case "Festival" :{
          tmp.festival = value;
          break;
        }
        case "Type" :{
          tmp.type = value;
          break;
        }
        case "Year" :{
          tmp.year = parseInt(value, 10);
          break;
        }
        case "Start" :{
          tmp.start = value;
          break;
        }
        case "End" :{
          tmp.end = value;
          break;
        }
        case "ID" :{
          tmp.id = parseInt(value, 10);
          break;
        }
        case "Quantity" :{
          tmp.quantity = parseInt(value, 10);
          break;
        }
        default: {
          // item will fall into here
          break;
        }
      }
    }
    dataArray.push(tmp)
  }

  if (dataArray.length > 0) {
    await pg.update_bulk(festivals, dataArray);
  }
}