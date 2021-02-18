use async_std::task;

mod database;
use crate::database::{Cwal, Git, oid, WriteModel, DB, FindOptions, db_postgres};
use mongodb_git::bson::{doc};

use tokio_postgres;
use tokio;
// this takes data from teh db, processes and pops it abck

use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use chrono::{DateTime, Duration, Utc, TimeZone, Datelike, Timelike, SecondsFormat};


use std::time::SystemTime;
//use std::thread;

use std::error::Error;
use futures::stream::FuturesUnordered;
use futures::{TryStreamExt, StreamExt};
use futures::future::{join_all, ok, err};

type Result<T> = std::result::Result<T, Box<dyn Error>>;


#[tokio::main]
async fn main(){
    main_async().await;
}

async fn main_async() -> Result<()> {


    let db = Git::new().await.unwrap();

    let ids = get_existing_ids(&db).await?;
    //let ids = vec![19721];

    let length = ids.len() as f64;

    let db_postgres = db_postgres().await?;

    let now = SystemTime::now();
    process_min_to_hours(&db_postgres, &ids).await?;


    let elapsed = match now.elapsed() { Ok(elapsed) => { elapsed.as_millis() }, Err(_) => { 0 } } as f64;
    println!("items: {}  Time: {}  Each: {}", &ids.len(), &elapsed, &elapsed/&length );

    Ok(())
}


#[derive(Serialize, Deserialize, Debug)]
struct AllInfo {
    // only want the ID of existing items
    id: i32
}

// this gets the ids of all the items currently in teh database
async fn get_existing_ids(db: &Git) -> Result<Vec<i32>> {
    let find_options = FindOptions::builder().projection(Some(doc! { "id": true })).build();
    Ok(db.get_items::<AllInfo>("allInfo", doc! { "marketable": true }, Some(find_options))
        .await?
        .into_iter()
        .map(|item| item.id)
        .collect::<Vec<_>>())
}


#[derive(Serialize, Deserialize, Debug)]
struct MarketDataArchiveTempMin {
    #[serde(skip_serializing_if = "Option::is_none")]
    _id: Option<oid::ObjectId>,

    buy_cutoff_price_before: HashMap<String, i32>,
    //buy_cutoff_price_before: Cutoff,
    buy_cutoff_price_after: HashMap<String, i32>,
    buy_cutoff_qty_before: HashMap<String, i32>,
    buy_cutoff_qty_after: HashMap<String, i32>,

    #[serde(default = "default_0")]
    buy_listings : Option<i32>,
    #[serde(default = "default_0")]
    buy_price: Option<i32>,
    #[serde(default = "default_0")]
    buy_quantity: Option<i32>,

    sell_cutoff_price_before: HashMap<String, i32>,
    sell_cutoff_price_after: HashMap<String, i32>,
    sell_cutoff_qty_before: HashMap<String, i32>,
    sell_cutoff_qty_after: HashMap<String, i32>,

    #[serde(default = "default_0")]
    sell_listings : Option<i32>,
    #[serde(default = "default_0")]
    sell_price: Option<i32>,
    #[serde(default = "default_0")]
    sell_quantity: Option<i32>,

    date: String,
    #[serde(rename = "deleteDate")]
    delete_date: f64,
    id: String,
    iso: String,
    #[serde(rename = "itemID")]
    item_id: i32,
    #[serde(rename = "lastUpdate")]
    last_update: String,
    #[serde(rename = "type")]
    _type: String
}

fn default_0() -> Option<i32>{
    None
}

#[derive(Serialize, Deserialize, Debug)]
struct Cutoff {
    #[serde(rename = "0", default = "default_0")]
    _0: Option<i32>,

    #[serde(rename = "0.0005", default = "default_0")]
    _0005: Option<i32>,
    //*
    #[serde(rename = "0.001", default = "default_0")]
    _001: Option<i32>,
    #[serde(rename = "0.005", default = "default_0")]
    _005: Option<i32>,
    #[serde(rename = "0.01", default = "default_0")]
    _01: Option<i32>,
    #[serde(rename = "0.015", default = "default_0")]
    _015: Option<i32>,
    #[serde(rename = "0.02", default = "default_0")]
    _02: Option<i32>,
    #[serde(rename = "0.05", default = "default_0")]
    _05: Option<i32>,
    #[serde(rename = "0.1", default = "default_0")]
    _1: Option<i32>,
    #[serde(rename = "0.2", default = "default_0")]
    _2: Option<i32>,
    #[serde(rename = "0.3", default = "default_0")]
    _3: Option<i32>,
    #[serde(rename = "0.4", default = "default_0")]
    _4: Option<i32>,
    #[serde(rename = "0.5", default = "default_0")]
    _5: Option<i32>,
    #[serde(rename = "0.25", default = "default_0")]
    _25: Option<i32>,

    // */
}

async fn process_min_to_hours(db:&tokio_postgres::Client, ids: &Vec<i32>) -> Result<()> {


    let mut set_item_futures = Vec::new();
    for id in ids {
        set_item_futures.push(process_min_to_hours_sub(db, id))
    }
    //let results = join_all(set_item_futures).await;//.for_each(|x| to_be_inserted.append(x?));
    let mut to_be_inserted = Vec::new();
    for result in join_all(set_item_futures).await {
        match result {
            Ok(result_data) => {
                to_be_inserted.extend(result_data)
            }
            Err(_) => {}
        }
    }

    println!("{:#?}", &to_be_inserted.len());
    /*
    let mut set_item_futures = FuturesUnordered::new();
    for id in ids {
        set_item_futures.push(process_min_to_hours_sub(db, id))
    }



    while let Some(result) = set_item_futures.next().await {
        //let test = result?;
        to_be_inserted.append(&mut result?);
        results.push(result?);
    }



    let test = set_item_futures.try_for_each_concurrent(500, | result| async {
        for item in result {
            to_be_inserted.push(item)
        }
        Ok(())
    }).await;


     */
    if to_be_inserted.len() >0 {
        //let db_insert = Cwal::new().unwrap();
        //db_insert.set_items_bulk("marketDataArchiveTemp2", to_be_inserted, false).ok();
    }
    // &ids.iter().for_each(|id| process_min_to_hours_sub(db, id));

    Ok(())
}

async fn process_min_to_hours_sub(db:&tokio_postgres::Client, id: &i32) -> Result<Vec<WriteModel>> {
    //println!("Start: {}", id);
    //let filter = doc!{"itemID": id, "type": "minute"};
   // let find_options = FindOptions::builder().sort(Some(doc!{ "date": 1 })).build();
    // raw data
    //let market_data = db.get_items::<MarketDataArchiveTempMin>("marketDataArchiveTemp", filter, Some(find_options)).await?;

    let rows = db
        .query("SELECT * FROM market_data_archive_temp__min WHERE item_id = $1 AND type = $2", &[&id, &"minute"])
        .await.unwrap();

    //println!("Rows: {}", &rows.len());

    // compressed into the righ format
    //let compressed = compress_min(market_data);
    // merged together
    //let merged = merge_smaller(&compressed, "minute");

    /*
    let for_insert = merged.into_iter()
        .map(|x| x.process_for_update() )
        .collect::<Vec<_>>();


    // */

   // println!("Complete: {}", id);

    Ok(vec![])
}


pub trait ForInsert {
    fn process_for_update(&self) -> WriteModel;
}
impl ForInsert for MarketDataArchive {
    fn process_for_update(&self) -> WriteModel {
        WriteModel::UpdateOne {
            filter: mongodb_cwal::doc!{ "id": self.id.clone() },
            update: mongodb_cwal::to_bson(&self).unwrap().as_document().unwrap().to_owned(),
            upsert: Some(true),
        }
    }
}

//



fn compress_min(market_data: Vec<MarketDataArchiveTempMin>) -> Vec<MarketDataArchive>{
    let mut tmp_hash: HashMap<String, MinCompressed> = HashMap::new();

    for (i, item) in market_data.iter().enumerate() {
        let date = item.date.to_owned();
        // also the jkey
        let minute_id = format!("{}_{}_minute", &date, &item.item_id);

        // make sure the default value is there
        if !tmp_hash.contains_key(&minute_id) {
            tmp_hash.insert(minute_id.to_owned(), MinCompressed{
                id: minute_id.to_owned(),
                date: date,
                item_id: item.item_id,
                count: 0,
                buy_count: 0,
                sell_count: 0,
                buy_quantity: 0,
                buy_price: 0,
                sell_quantity: 0,
                sell_price: 0,
                sell_listed: 0,
                sell_delisted: 0,
                sell_delisted_value: 0,
                sell_sold: 0,
                buy_listed: 0,
                buy_delisted: 0,
                buy_sold: 0,
                sell_value: 0,
                buy_value: 0,
                keep: false
            });
        }

        // its inside the hashmap now
        if let Some(compressed) = tmp_hash.get_mut(&minute_id) {
            // the total count of scanned items that make up teh base
            compressed.count += 1;

            match item.buy_quantity {
                Some(_) =>{
                    compressed.buy_count += 1;
                    compressed.buy_quantity += item.buy_quantity.unwrap_or(0);
                    compressed.buy_price += item.buy_price.unwrap_or(0);
                }
                None =>{}
            }
            match item.sell_quantity {
                Some(_) =>{
                    compressed.sell_count += 1;
                    compressed.sell_quantity += item.sell_quantity.unwrap_or(0);
                    compressed.sell_price += item.sell_price.unwrap_or(0);
                }
                None =>{}
            }

            if i > 0 {
                compressed.keep = true;
                // compare this entry with the previous one
                calculate_sold_controller(compressed, item, &market_data[i - 1]);
                // tmp_hash = calculateSoldController(tmp_hash, minute_id, item, market_data[i - 1], cutoffPercentages, "sell")

            }

        }

    }

    tmp_hash.values()
        .filter(|x| x.keep )
        .map(|x| convert_min_compressed_to_market_data_archive(x.clone()) )
        .collect::<Vec<_>>()
}

fn calculate_sold_controller(current_data: &mut MinCompressed, current: &MarketDataArchiveTempMin, previous: &MarketDataArchiveTempMin) {
    let progression_values= [
        "0".to_string(),
        "0.0005".to_string(),
        "0.001".to_string(),
        "0.005".to_string(),
        "0.01".to_string(),
        "0.015".to_string(),
        "0.02".to_string(),
        "0.05".to_string(),
        "0.1".to_string(),
        "0.2".to_string(),
        "0.25".to_string(),
        "0.3".to_string(),
        "0.4".to_string(),
        "0.5".to_string()
    ];

    let total_changed_buy = current.buy_quantity.unwrap_or(0) - previous.buy_quantity.unwrap_or(0);
    let mut cutoff_change_buy = 0;
    let mut cutoff_value_buy = false;
    for progression in progression_values.iter() {
        // before

        let qty_before = match previous.buy_cutoff_qty_before.get(progression){
            Some(quantity) => quantity,
            None =>{continue}
        };
        let qty_after = match current.buy_cutoff_qty_after.get(progression){
            Some(quantity) => quantity,
            None =>{continue}
        };

        if qty_after == &0 {continue}

        let price_before = match previous.buy_cutoff_price_before.get(progression){
            Some(quantity) => quantity,
            None =>{continue}
        };
        let price_after = match current.buy_cutoff_price_after.get(progression){
            Some(quantity) => quantity,
            None =>{continue}
        };

        // if price before is same as after continue
        if price_before != price_after {
            continue
        }


        cutoff_value_buy = true;
        cutoff_change_buy = qty_after - qty_before;
        break
    }

    let (buy_sold, buy_listed, buy_delisted) = if cutoff_value_buy {
        calculate_sold(total_changed_buy, cutoff_change_buy)
    } else{
        (0,0,0)
    };

    current_data.buy_sold += buy_sold;
    current_data.buy_listed += buy_listed;
    current_data.buy_delisted += buy_delisted;
    current_data.buy_value += buy_sold * current.buy_price.unwrap_or(0);


    // same for sell
    let total_changed_sell = current.sell_quantity.unwrap_or(0) - previous.sell_quantity.unwrap_or(0);
    let mut cutoff_change_sell = 0;
    let mut cutoff_value_sell = false;
    for progression in progression_values.iter() {
        // before

        let qty_before = match previous.sell_cutoff_qty_before.get(progression){
            Some(quantity) => quantity,
            None =>{continue}
        };

        let qty_after = match current.sell_cutoff_qty_after.get(progression){
            Some(quantity) => quantity,
            None =>{continue}
        };

        // if the positions shifted
        if qty_after == &0 {continue}

        let price_before = match previous.sell_cutoff_price_before.get(progression){
            Some(quantity) => quantity,
            None =>{continue}
        };

        let price_after = match current.sell_cutoff_price_after.get(progression){
            Some(quantity) => quantity,
            None =>{continue}
        };

        // verify its teh same price
        if price_before != price_after {continue}

        cutoff_value_sell = true;
        cutoff_change_sell = qty_after - qty_before;
        break
    }


    let (sell_sold, sell_listed, sell_delisted) = if cutoff_value_sell {
        calculate_sold(total_changed_sell, cutoff_change_sell)
    } else{
        (0,0,0)
    };

    current_data.sell_sold += sell_sold;
    current_data.sell_listed += sell_listed;
    current_data.sell_delisted += sell_delisted;
    current_data.sell_value += sell_delisted * current.sell_price.unwrap_or(0);

    // delisted items on teh sell site take money out of the game
    current_data.sell_delisted_value += sell_delisted * current.sell_price.unwrap_or(0);

    // no need to return it as we are modifying the original object
    // will be modified
    //current_data
}

// this is almost entirely unchanged
fn calculate_sold (total: i32, cutoff: i32) -> (i32, i32, i32) {
    let mut listed = 0;
    let mut delisted = 0;
    let mut sold = 0;

    // if total is negative then there is a reduced amount if items / sold + delisted
    if total <= 0 {
        // then if cutoff is negative then roughly that many sold
        if cutoff <= 0 {
            // then if cutoff is negative then roughly that many sold
            sold += cutoff * -1;

            if total > cutoff {
                // if more sold than the total change then some were listed
                listed += (cutoff * -1) + total;
            } else {
                delisted += (total * -1) - (cutoff * -1);
            }
        }

        if cutoff > 0 {
            if (total * -1) > cutoff {
                listed += total * -1;
                delisted += (total * -1) + cutoff;
            } else {
                listed += cutoff;
                delisted += (total * -1) + cutoff;
            }
        }
    }

    // if total is positive then there is an increased amount if items
    if total > 0 {
        if cutoff <= 0 {
            // then if cutoff is negative then roughly that many sold
            sold += cutoff * -1;
            // then if that many sold then there more listed
            listed += total - cutoff;
        }

        if cutoff > 0 {
            // cutoff is positive then there were some listed
            listed += cutoff;

            if total < cutoff {
                // if more listed than the total change then some were delisted
                delisted += cutoff - total;
            } else {
                listed += total - cutoff;
            }
        }
    }
    return (sold, listed, delisted)
}


#[derive(Serialize, Deserialize, Debug, Clone)]
struct MinCompressed {
    id: String,
    date: String,
    #[serde(rename = "itemID")]
    item_id: i32,
    count: i32,
    buy_count: i32,
    sell_count: i32,
    buy_quantity: i32,
    buy_price: i32,
    sell_quantity: i32,
    sell_price: i32,

    sell_listed: i32,
    sell_delisted: i32,
    sell_delisted_value: i32,
    sell_sold: i32,
    buy_listed: i32,
    buy_delisted: i32,
    buy_sold: i32,

    sell_value: i32,
    buy_value: i32,

    keep: bool,
}


// to convert it to the final shape
fn convert_min_compressed_to_market_data_archive(input: MinCompressed) -> MarketDataArchive{
    MarketDataArchive{
        _id: None,
        id: input.id,
        buy_count: input.buy_count,
        buy_delisted: input.buy_delisted,
        buy_listed: input.buy_listed,
        buy_price_avg: input.buy_price,
        buy_price_max: input.buy_price,
        buy_price_min: input.buy_price,
        buy_price_stdev: 0.0,
        buy_quantity_avg: input.buy_quantity,
        buy_quantity_max: input.buy_quantity,
        buy_quantity_min: input.buy_quantity,
        buy_quantity_stdev: 0.0,
        buy_sold: input.buy_sold,
        buy_value: input.buy_value,
        count: input.count,
        date: input.date,
        delete_date: 0,
        item_id: input.item_id,
        sell_count: input.sell_count,
        sell_delisted: input.sell_delisted,
        sell_delisted_value: input.sell_delisted_value,
        sell_listed: input.sell_listed,
        sell_price_avg: input.sell_price,
        sell_price_max: input.sell_price,
        sell_price_min: input.sell_price,
        sell_price_stdev: 0.0,
        sell_quantity_avg: input.sell_quantity,
        sell_quantity_max: input.sell_quantity,
        sell_quantity_min: input.sell_quantity,
        sell_quantity_stdev: 0.0,
        sell_sold: input.sell_sold,
        sell_value: input.sell_value,

        _type: "minute".to_string()
    }
}

// this is for both the archive and tmp
#[derive(Serialize, Deserialize, Debug, Clone)]
struct MarketDataArchive {
    #[serde(skip_serializing_if = "Option::is_none")]
    _id: Option<oid::ObjectId>,
    id: String,

    buy_count:i32,
    buy_delisted:i32,
    buy_listed:i32,
    buy_price_avg:i32,
    buy_price_max:i32,
    buy_price_min:i32,
    buy_price_stdev:f64,
    buy_quantity_avg:i32,
    buy_quantity_max:i32,
    buy_quantity_min:i32,
    buy_quantity_stdev:f64,
    buy_sold:i32,
    buy_value:i32,
    count:i32,
    date:String,
    #[serde(rename = "deleteDate")]
    delete_date: i64,
    #[serde(rename = "itemID")]
    item_id: i32,
    sell_count:i32,
    sell_delisted:i32,
    sell_delisted_value:i32,
    sell_listed:i32,
    sell_price_avg:i32,
    sell_price_max:i32,
    sell_price_min:i32,
    sell_price_stdev:f64,
    sell_quantity_avg:i32,
    sell_quantity_max:i32,
    sell_quantity_min:i32,
    sell_quantity_stdev:f64,
    sell_sold:i32,
    sell_value:i32,

    #[serde(rename = "type")]
    _type: String
}

struct Averages {
    buy_price: Vec<i32>,
    buy_quantity: Vec<i32>,
    sell_price: Vec<i32>,
    sell_quantity: Vec<i32>,
}
struct MergeTmp {
    averages: Averages,
    data: MarketDataArchive
}


// mergeSmaller
// pre filter the
fn merge_smaller(input: &Vec<MarketDataArchive>, type_fmt: &str) -> Vec<MarketDataArchive>{
    let mut merge_tmp: HashMap<String,MergeTmp > = HashMap::new();

    for entry in input {
        let formatted_hour;
        let id;
        let type_;
        let delete_date;

        // this is what the source is
        match type_fmt {
            // outputs hours data
            "minute" => {
                formatted_hour = match DateTime::parse_from_rfc3339(&entry.date){
                    Ok(result) => {
                        // take that result create a new date
                        Utc.ymd(result.year(), result.month(), result.day()).and_hms_milli(result.hour(), 0, 0, 0).to_rfc3339_opts(SecondsFormat::Millis, true)
                    },
                    Err(_) => {continue}
                };
                id = format!("{}_{}_hour", &formatted_hour, &entry.item_id);
                type_ = "hour".to_string();

                let now = Utc::now();
                delete_date = match now.checked_add_signed(Duration::days(8)) {
                    Some(new_date) => {new_date}
                    // shouldnt fail
                    None => {Utc::now()}
                };

            }
            _ => {continue}
        };

        // check if there is an entry already
        // if not it creates the base data
        if !merge_tmp.contains_key(&id) {
            // main hash
            merge_tmp.insert(id.clone(), MergeTmp{
                // this manages the average values
                averages: Averages{
                    buy_price: vec![],
                    buy_quantity: vec![],
                    sell_price: vec![],
                    sell_quantity: vec![]
                },
                // this is the end result
                data: MarketDataArchive{
                    _id: None,
                    id: id.clone(),
                    buy_count: 0,
                    buy_delisted: 0,
                    buy_listed: 0,
                    buy_price_avg: 0,
                    buy_price_max: 0,
                    buy_price_min: 0,
                    buy_price_stdev: 0.0,
                    buy_quantity_avg: 0,
                    buy_quantity_max: 0,
                    buy_quantity_min: 0,
                    buy_quantity_stdev: 0.0,
                    buy_sold: 0,
                    buy_value: 0,
                    count: 0,
                    date: formatted_hour.clone(),
                    delete_date: delete_date.timestamp(),
                    item_id: entry.item_id,
                    sell_count: 0,
                    sell_delisted: 0,
                    sell_delisted_value: 0,
                    sell_listed: 0,
                    sell_price_avg: 0,
                    sell_price_max: 0,
                    sell_price_min: 0,
                    sell_price_stdev: 0.0,
                    sell_quantity_avg: 0,
                    sell_quantity_max: 0,
                    sell_quantity_min: 0,
                    sell_quantity_stdev: 0.0,
                    sell_sold: 0,
                    sell_value: 0,
                    _type: type_
                }
            });
        }

        // entry exists, do stuff here
        if let Some(merge_tmp_entry) = merge_tmp.get_mut(&id) {
            // avg values, will do min/max/avg from therse later
            merge_tmp_entry.averages.buy_price.push(entry.buy_price_avg);
            merge_tmp_entry.averages.buy_quantity.push(entry.buy_quantity_avg);
            merge_tmp_entry.averages.sell_price.push(entry.sell_price_avg);
            merge_tmp_entry.averages.sell_quantity.push(entry.sell_quantity_avg);

            // now deal with the incrimental values
            merge_tmp_entry.data.buy_count += entry.buy_count;
            merge_tmp_entry.data.buy_delisted += entry.buy_delisted;
            merge_tmp_entry.data.buy_listed += entry.buy_listed;
            merge_tmp_entry.data.buy_sold += entry.buy_sold;
            merge_tmp_entry.data.buy_value += entry.buy_value;
            merge_tmp_entry.data.count += entry.count;
            merge_tmp_entry.data.sell_count += entry.sell_count;
            merge_tmp_entry.data.sell_delisted += entry.sell_delisted;
            merge_tmp_entry.data.sell_delisted_value += entry.sell_delisted_value;
            merge_tmp_entry.data.sell_listed += entry.sell_listed;
            merge_tmp_entry.data.sell_sold += entry.sell_sold;
            merge_tmp_entry.data.sell_value += entry.sell_value;
        }
    }

    let mut output:Vec<MarketDataArchive> = Vec::new();
    for compacted in merge_tmp.values(){
        output.push(get_min_max_avg(compacted))
    }

    output
}

fn get_min_max_avg(merge_tmp: &MergeTmp ) -> MarketDataArchive{
    let mut result = merge_tmp.data.clone();

    let buy_price = merge_tmp.averages.buy_price.clone();
    result.buy_price_min = *buy_price.iter().min().unwrap_or(&0);
    result.buy_price_max = *buy_price.iter().max().unwrap_or(&0);
    result.buy_price_avg = buy_price.iter().sum::<i32>()/buy_price.len() as i32;
    result.buy_price_stdev = std_deviation(&buy_price).unwrap_or(0.0);

    let buy_quantity = merge_tmp.averages.buy_quantity.clone();
    result.buy_quantity_min = *buy_quantity.iter().min().unwrap_or(&0);
    result.buy_quantity_max = *buy_quantity.iter().max().unwrap_or(&0);
    result.buy_quantity_avg = buy_quantity.iter().sum::<i32>()/buy_quantity.len() as i32;
    result.buy_quantity_stdev = std_deviation(&buy_quantity).unwrap_or(0.0);

    let sell_price = merge_tmp.averages.sell_price.clone();
    result.sell_price_min = *sell_price.iter().min().unwrap_or(&0);
    result.sell_price_max = *sell_price.iter().max().unwrap_or(&0);
    result.sell_price_avg = sell_price.iter().sum::<i32>()/sell_price.len() as i32;
    result.sell_price_stdev = std_deviation(&sell_price).unwrap_or(0.0);

    let sell_quantity = merge_tmp.averages.sell_quantity.clone();
    result.sell_quantity_min = *sell_quantity.iter().min().unwrap_or(&0);
    result.sell_quantity_max = *sell_quantity.iter().max().unwrap_or(&0);
    result.sell_quantity_avg = sell_quantity.iter().sum::<i32>()/sell_quantity.len() as i32;
    result.sell_quantity_stdev = std_deviation(&sell_quantity).unwrap_or(0.0);

    result
}


fn mean(data: &Vec<i32>) -> Option<f64> {
    let sum = data.iter().sum::<i32>() as f64;
    let count = data.len();

    match count {
        positive if positive > 0 => Some(sum / count as f64),
        _ => None,
    }
}

fn std_deviation(data: &Vec<i32>) -> Option<f64> {
    match (mean(data), data.len()) {
        (Some(data_mean), count) if count > 0 => {
            let variance = data.iter().map(|value| {
                let diff = data_mean - (*value as f64);

                diff * diff
            }).sum::<f64>() / count as f64;

            Some(variance.sqrt())
        },
        _ => None
    }
}
/*
function mergeSmaller(tmp, toMerge, template, accessor, date, type, deleteDate, fields, skip){
  tmp = Object.assign({}, tmp)
  toMerge = Object.assign({}, toMerge)
  if (typeof tmp[accessor] === 'undefined') {
    tmp[accessor] = {
      itemID: toMerge.itemID,
      count: 0,
      buy_count: 0,
      sell_count: 0,
      buy_quantity: 0,
      buy_price: 0,
      sell_quantity: 0,
      sell_price: 0,

      sell_listed: 0,
      sell_delisted: 0,
      sell_delisted_value: 0,
      sell_sold: 0,
      buy_listed: 0,
      buy_delisted: 0,
      buy_sold: 0,

      sell_value: 0,
      buy_value: 0,
    }
    tmp[accessor].count = 0
    tmp[accessor].id = accessor
    tmp[accessor].date = date
    tmp[accessor].type = type
    if(typeof deleteDate === "number"){
      tmp[accessor].deleteDate = deleteDate
    }

    tmp[accessor].buy_quantity = []
    tmp[accessor].buy_price = []
    tmp[accessor].sell_quantity = []
    tmp[accessor].sell_price = []
  }

  let mergeKeys = Object.keys(toMerge)
  for(let j=0;j<mergeKeys.length;j++){
    if(toMerge.type === skip){continue}
    if(
      mergeKeys[j] === "itemID"
      || mergeKeys[j] === "id"
      || mergeKeys[j] === "date"
      || mergeKeys[j] === "type"
      || mergeKeys[j] === "deleteDate"
    ){
      continue
    }
    let value = toMerge[mergeKeys[j]]
    // only deal in numbers from ehre on out
    if(isNaN(value) || !isFinite(value) || value === 0){
      continue
    }

    if(
      mergeKeys[j] === "buy_quantity"
      || mergeKeys[j] === "buy_price"
      || mergeKeys[j] === "sell_quantity"
      || mergeKeys[j] === "sell_price"
    ){
      if(mergeKeys[j] === "buy_quantity" || mergeKeys[j] === "buy_price"){
        if(toMerge["buy_quantity"] === 0){ continue }
      }
      if(mergeKeys[j] === "sell_quantity" || mergeKeys[j] === "sell_price"){
        if(toMerge["sell_quantity"] === 0){ continue }
      }

      if(typeof value === "number"){
        tmp[accessor][mergeKeys[j]].push(value)
      }
      if(typeof value=== "object"){
        for(let k=0;k<value.length;k++){
          if(typeof value[k] === "number"){
            tmp[accessor][mergeKeys[j]].push(value[k])
          }
        }
      }

      continue
    }

    if(
      mergeKeys[j] === "count"
        || mergeKeys[j] === "buy_count"
        || mergeKeys[j] === "sell_count"
      || mergeKeys[j] === "sell_listed"
      || mergeKeys[j] === "sell_delisted"
      || mergeKeys[j] === "sell_sold"
      || mergeKeys[j] === "buy_listed"
      || mergeKeys[j] === "buy_delisted"
      || mergeKeys[j] === "buy_sold"
      || mergeKeys[j] === "sell_value"
      || mergeKeys[j] === "buy_value"
      || mergeKeys[j] === "sell_delisted_value"
    ){
      if(typeof value === "number"){
        tmp[accessor][mergeKeys[j]] += value
        continue
      }
    }
    if(mergeKeys[j].indexOf("_min") !== -1){
      let newKey = mergeKeys[j].replace("_min","")
      tmp[accessor][newKey].push(value)
      continue
    }
    if(mergeKeys[j].indexOf("_max") !== -1){
      let newKey = mergeKeys[j].replace("_max","")
      tmp[accessor][newKey].push(value)
      continue
    }
    if(mergeKeys[j].indexOf("_avg") !== -1){
      let newKey = mergeKeys[j].replace("_avg","")
      tmp[accessor][newKey].push(value)
      //continue
    }

  }
  return tmp
}
 */