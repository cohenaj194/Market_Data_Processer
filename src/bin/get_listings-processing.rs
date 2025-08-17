use std::borrow::Borrow;
use std::collections::{HashMap};
use std::env;
use std::fmt::Debug;
use std::ops::Sub;
use chrono;
use chrono::{DateTime, Datelike, NaiveDate, SecondsFormat, TimeDelta, TimeZone, Timelike, Utc};
use datawars2_api::utils::database::{GetID, GetIDTypes, TableDetails, DB};
use mongodb::bson::doc;
use serde::{Deserialize, Serialize};
use tokio::task::JoinSet;
use datawars2_api::{get_ids, get_progression_values, progression_cutoff_get};
use datawars2_api::utils::database_tables::{AllInfo, Cutoff, MarketBase, MarketHour, MarketMerged, MarketMinute};


#[derive(Serialize, Deserialize, Debug, Default, Clone)]
#[serde(default)]
struct ListingsApiSubListings {
    listings: i64,
    unit_price: i64,
    quantity: i64,
}
#[derive(Serialize, Deserialize, Debug, Default, Clone)]
#[serde(default)]
struct ListingsApi {
    id: i64,
    buys: Vec<ListingsApiSubListings>,
    sells: Vec<ListingsApiSubListings>,
}
impl GetID for ListingsApi {
    fn get_index_value(&self) -> GetIDTypes {
        GetIDTypes::I(self.id)
    }

    fn get_table_details() -> TableDetails {
        TableDetails {
            index: "id".to_string(),
            table: "Recipes".to_string(),
            indexes: vec!["id".to_string()],
        }
    }

    fn new() -> Self {
        Self::default()
    }
}


#[tokio::main]
async fn main() {
    let args: Vec<String> = env::args().collect();

    let group = if args.len() > 1 {
       args[1].as_str()
    }  else {
      "min"
    };

  let db = match DB::new().await {
    Ok(x) => x,
    Err(e) => {
      dbg!(e);
      return;
    }
  };

    let ids = get_ids::<AllInfo>(&db, Some(doc! {"marketable": true})).await;
    // let ids = vec![19721];

    match group {
        "min" => {
            // process the minutes
            process_min_to_hours(&db, &ids).await;

            // delete the old minutes


        }
        &_ => {}
    }


    db.down().await;
}

async fn process_min_to_hours(db: &DB, ids: &Vec<i64>) {
    let chunk_size = 500;
    // 500 idds at a time

    // to allow the databse to happen paralell
    let mut database_entries = JoinSet::new();

    for (i, chunk) in ids.chunks(chunk_size).enumerate() {
        println!("process_min_to_hours {i} {}", ids.len()/chunk_size);

        let mut hours: Vec<MarketHour> = vec![];

        let mut requests = JoinSet::new();

        for id in chunk {
            let db2 = db.clone();
            let id2= id.clone();
            // all this will have to be moved into its own thread or something
            requests.spawn(async move {
                let mut hours_sub: Vec<MarketHour> = vec![];

                let mut tmp = HashMap::new();
                let item_data = db2.get_items::<MarketMinute>(doc!{"itemID": id2}).await;

                // this is basically formatting each one into teh right shape

                for item in &compress_minute(&item_data) {
                    // dbg!(&item);
                    let hour_date = dateAgo(DateAgo::Hours, 0, Some(item.date.clone()), None);
                    let hour_date_str = hour_date.to_rfc3339_opts(SecondsFormat::Secs, true);
                    let hour_id = format!("{}_{}_hour", &hour_date_str, item.itemID);
                    let delete_date = dateAgo(DateAgo::Days, -8, None, None);
                    mergeSmaller(&mut tmp, item, &hour_id, &hour_date_str, Some(delete_date.timestamp()));
                }

                for item in tmp.values() {
                    let mut item_tmp = item.clone();
                    minMaxAverage (&mut item_tmp);


                    // set these to 0 and ignore?
                    // or change to option?
                    // let fields = ["buy_price", "sell_price","buy_quantity", "sell_quantity" ]
                    item_tmp.buy_price = 0;
                    item_tmp.sell_price = 0;
                    item_tmp.buy_quantity = 0;
                    item_tmp.sell_quantity = 0;


                    let tmp1 = MarketBase::from(item_tmp);
                    let tmp2 = MarketHour::from(tmp1);
                    hours_sub.push(tmp2);
                }
                hours_sub
            });
        }

        for mut x in requests.join_all().await{
            hours.append(&mut x);
        }

        // dbg!(&hours);
        let db2 = db.clone();
           database_entries.spawn(async move {
                match  db2.set_item_bulk(&hours, false, None, false).await{
                   Ok(_) => {}
                   Err(e) => {
                       dbg!(e);
                   }
               };
           });
    }

    database_entries.join_all().await;
}



// from https://rust-lang-nursery.github.io/rust-cookbook/science/mathematics/statistics.html
fn mean(data: &MinMaxAvg) -> Option<f64> {
    match data.count {
        positive if positive > 0 => Some(data.sum as f64 / data.count as f64),
        _ => None,
    }
}

fn std_deviation(details: &MinMaxAvg, data: &[i64]) -> Option<f64> {
    match (details.avg, details.count) {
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

fn std_deviation_f64(details: &MinMaxAvg, data: &[f64]) -> Option<f64> {
    match (details.avg, details.count) {
        (Some(data_mean), count) if count > 0 => {
            let variance = data.iter().map(|value| {
                let diff = data_mean - value.borrow();

                diff * diff
            }).sum::<f64>() / count as f64;

            Some(variance.sqrt())
        },
        _ => None
    }
}


struct MinMaxAvg {
    sum: i64,
    count: usize,
    min: i64,
    max: i64,
    avg: Option<f64>,
    std: Option<f64>
}
fn MinMaxAvg_i64(data: &[i64]) -> MinMaxAvg{
    let mut result = MinMaxAvg {
        sum: 0,
        count: data.len(),
        min: i64::MAX,
        max: i64::MIN,
        avg: None,
        std: None,
    };

    for item in data {
        let item_tmp = item.borrow();
        let item_i64 = *item_tmp as i64;
        result.sum += item_i64;

        if item_i64 > result.max {
            result.max = item_i64;
        }
        if item_i64 < result.min {
            result.min = item_i64;
        }
    }

    result.avg = mean(&result);
    result.std = std_deviation(&result, data);

    result
}

fn MinMaxAvg_f64(data: &[f64]) -> MinMaxAvg{
    let mut result = MinMaxAvg {
        sum: 0,
        count: data.len(),
        min: i64::MAX,
        max: i64::MIN,
        avg: None,
        std: None,
    };

    for item in data {
        let item_tmp = item.borrow();
        let item_i64 = *item_tmp as i64;
        result.sum += item_i64;

        if item_i64 > result.max {
            result.max = item_i64;
        }
        if item_i64 < result.min {
            result.min = item_i64;
        }
    }

    result.avg = mean(&result);
    result.std = std_deviation_f64(&result, data);

    result
}



fn minMaxAverage(allData: &mut MarketMerged){
    // let fields = ["buy_price", "sell_price","buy_quantity", "sell_quantity" ]

    {
        let processed = MinMaxAvg_i64(&allData.buy_price_array_min_max);
        allData.buy_price_min = processed.min;
        allData.buy_price_max = processed.max;
        allData.buy_price_array_min_max = vec![];

        let processed = MinMaxAvg_f64(&allData.buy_price_array_avg_sd);
        allData.buy_price_avg = processed.avg.unwrap_or_default();
        allData.buy_price_stdev = processed.std.unwrap_or_default();
        allData.buy_price_array_avg_sd = vec![];


    }

    {
        let processed = MinMaxAvg_i64(&allData.sell_price_array_min_max);
        allData.sell_price_min = processed.min;
        allData.sell_price_max = processed.max;
        allData.sell_price_array_min_max = vec![];

        let processed = MinMaxAvg_f64(&allData.sell_price_array_avg_sd);
        allData.sell_price_avg = processed.avg.unwrap_or_default();
        allData.sell_price_stdev = processed.std.unwrap_or_default();
        allData.sell_price_array_avg_sd = vec![];


    }

    {
        let processed = MinMaxAvg_i64(&allData.buy_quantity_array_min_max);
        allData.buy_quantity_min = processed.min;
        allData.buy_quantity_max = processed.max;
        allData.buy_quantity_array_min_max = vec![];

        let processed = MinMaxAvg_f64(&allData.buy_quantity_array_avg_sd);
        allData.buy_quantity_avg = processed.avg.unwrap_or_default();
        allData.buy_quantity_stdev = processed.std.unwrap_or_default();
        allData.buy_quantity_array_avg_sd = vec![];


    }

    {
        let processed = MinMaxAvg_i64(&allData.sell_quantity_array_min_max);
        allData.sell_quantity_min = processed.min;
        allData.sell_quantity_max = processed.max;
        allData.sell_quantity_array_min_max = vec![];

        let processed = MinMaxAvg_f64(&allData.sell_quantity_array_avg_sd);
        allData.sell_quantity_avg = processed.avg.unwrap_or_default();
        allData.sell_quantity_stdev = processed.std.unwrap_or_default();
        allData.sell_quantity_array_avg_sd = vec![];


    }
}



fn mergeSmaller(existing_items: &mut HashMap<String, MarketMerged>, to_merge: &MarketMerged, id: &String, date: &String, delete_date: Option<i64>){
    let mut tmp = match existing_items.get(id) {
        Some(x) => {x.to_owned()}
        None => {
            let mut tmp = MarketMerged::default();
            tmp.id = id.to_owned();
            tmp.itemID = to_merge.itemID;
            tmp.date = date.to_owned();

            if let Some(x) = delete_date {
                tmp.deleteDate = x;
            }

            tmp
        }

    };

    {
        if to_merge.buy_quantity != 0 {
            tmp.buy_quantity_array_min_max.push(to_merge.buy_quantity);
            tmp.buy_quantity_array_avg_sd.push(to_merge.buy_quantity as f64);
        }

        if to_merge.buy_price != 0 {
            tmp.buy_price_array_min_max.push(to_merge.buy_price);
            tmp.buy_price_array_avg_sd.push(to_merge.buy_price as f64);
        }

        for item in &to_merge.buy_quantity_array_min_max {
            tmp.buy_quantity_array_min_max.push(item.to_owned());
        }
        for item in &to_merge.buy_quantity_array_avg_sd {
            tmp.buy_quantity_array_avg_sd.push(item.to_owned());
        }
        for item in &to_merge.buy_price_array_min_max {
            tmp.buy_price_array_min_max.push(item.to_owned());
        }
        for item in &to_merge.buy_price_array_avg_sd {
            tmp.buy_price_array_avg_sd.push(item.to_owned());
        }

        if to_merge.sell_quantity != 0 {
            tmp.sell_quantity_array_min_max.push(to_merge.sell_quantity);
            tmp.sell_quantity_array_avg_sd.push(to_merge.sell_quantity as f64);
        }

        if to_merge.sell_price != 0 {
            tmp.sell_price_array_min_max.push(to_merge.sell_price);
            tmp.sell_price_array_avg_sd.push(to_merge.sell_price as f64);
        }

        for item in &to_merge.sell_quantity_array_min_max {
            tmp.sell_quantity_array_min_max.push(item.to_owned());
        }
        for item in &to_merge.sell_quantity_array_avg_sd {
            tmp.sell_quantity_array_avg_sd.push(item.to_owned());
        }
        for item in &to_merge.sell_price_array_min_max {
            tmp.sell_price_array_min_max.push(item.to_owned());
        }
        for item in &to_merge.sell_price_array_avg_sd {
            tmp.sell_price_array_avg_sd.push(item.to_owned());
        }
    }


    {
        tmp.count += to_merge.count;
        tmp.buy_count += to_merge.buy_count;
        tmp.sell_count += to_merge.sell_count;
        tmp.sell_listed += to_merge.sell_listed;
        tmp.sell_delisted += to_merge.sell_delisted;
        tmp.sell_sold += to_merge.sell_sold;
        tmp.buy_listed += to_merge.buy_listed;
        tmp.buy_delisted += to_merge.buy_delisted;
        tmp.buy_sold += to_merge.buy_sold;
        tmp.sell_value += to_merge.sell_value;
        tmp.buy_value += to_merge.buy_value;
        tmp.sell_delisted_value += to_merge.sell_delisted_value;
    }

    {
        tmp.buy_quantity_array_min_max.push(to_merge.buy_quantity_min);
        tmp.buy_quantity_array_min_max.push(to_merge.buy_quantity_max);
        tmp.buy_quantity_array_avg_sd.push(to_merge.buy_quantity_avg);

        tmp.buy_price_array_min_max.push(to_merge.buy_price_min);
        tmp.buy_price_array_min_max.push(to_merge.buy_price_max);
        tmp.buy_price_array_avg_sd.push(to_merge.buy_price_avg);

        tmp.sell_quantity_array_min_max.push(to_merge.sell_quantity_min);
        tmp.sell_quantity_array_min_max.push(to_merge.sell_quantity_max);
        tmp.sell_quantity_array_avg_sd.push(to_merge.sell_quantity_avg);

        tmp.sell_price_array_min_max.push(to_merge.sell_price_min);
        tmp.sell_price_array_min_max.push(to_merge.sell_price_max);
        tmp.sell_price_array_avg_sd.push(to_merge.sell_price_avg);
    }


    existing_items.insert(id.clone(), tmp);
}

enum DateAgo {
    Minutes, Hours, Days
}
fn dateAgo(period: DateAgo, quantity: i64, custom_start: Option<String>, seconds: Option<i64>) -> DateTime<Utc> {
    let mut date= match custom_start {
        None => {Utc::now()}
        Some(x) => {
            match x.parse::<DateTime<Utc>>() {
                Ok(y) => {y}
                Err(e) => {
                    dbg!(e);
                    Utc::now()
                }
            }
        }
    };

    let mut date_2 = NaiveDate::from_ymd_opt(date.year(), date.month(), date.day()).unwrap();

    match period {
        DateAgo::Minutes => {
            let minute = if quantity as u32 <= date.minute() {
                date.minute() - quantity as u32
            } else {
              0
            };

            date = match date_2.and_hms_milli_opt(date.hour(), minute, 0, 0) {
                Some(y) => {y.and_utc()}
                None => { date }
            };
        }
        DateAgo::Hours => {
            let hour = if quantity as u32 <= date.hour() {
                date.hour() - quantity as u32
            } else {
                0
            };

            date = match date_2.and_hms_milli_opt(hour, 0, 0, 0) {
                Some(y) => {y.and_utc()}
                None => { date }
            };
        }
        DateAgo::Days => {
            let day = if quantity as u32 <= date.day() {
                date.day() - quantity as u32
            } else {
                0
            };


            date_2 = date_2.with_day(day).unwrap_or(date_2);
            date = match date_2.and_hms_milli_opt(0, 0, 0, 0) {
                Some(y) => {y.and_utc()}
                None => { date }
            };
        }
    }


    if let Some(x) = seconds {
        date = date.sub(TimeDelta::seconds(x));
    }

    date
}


fn compress_minute(market_data: &Vec<MarketMinute>) -> Vec<MarketMerged> {
    let mut tmp_data = Vec::new();

    for (i, item) in market_data.iter().enumerate() {
        let mut tmp_data_item = MarketMerged::default();
        tmp_data_item.id = format!("{}_{}_minute", item.date, item.itemID);
        tmp_data_item.itemID = item.itemID;
        tmp_data_item.date = item.date.clone();
        tmp_data_item.keep = false;

        tmp_data_item.count += 1;

        if item.buy_quantity > 0 {
            tmp_data_item.buy_count += 1;
            tmp_data_item.buy_quantity += item.buy_quantity;
            tmp_data_item.buy_price +=item.buy_price;
        }

        if item.sell_quantity > 0 {
            tmp_data_item.sell_count += 1;
            tmp_data_item.sell_quantity += item.sell_quantity;
            tmp_data_item.sell_price +=item.sell_price;
        }

        if i > 0 {
            if let Some(x) = market_data.get(i-1) {
                tmp_data_item.keep = true;

                calculate_sold_controller(&mut tmp_data_item, item, x, CalculateSoldControllerCategory::Sell);
                calculate_sold_controller(&mut tmp_data_item, item, x, CalculateSoldControllerCategory::Buy);
            }
        }

        tmp_data.push(tmp_data_item);
    }

    tmp_data
}

enum CalculateSoldControllerCategory {
    Buy,
    Sell,
}

struct CalculateSoldDiff<T> {
    last: T,
    current: T,
}

struct CalculateSold {
    quantity: CalculateSoldDiff<i64>,
    cutoff_qty_before: CalculateSoldDiff<Cutoff>,
    cutoff_qty_after: CalculateSoldDiff<Cutoff>,
    cutoff_price_before: CalculateSoldDiff<Cutoff>,
    cutoff_price_after: CalculateSoldDiff<Cutoff>,
}

fn calculate_sold_controller(
    tmp: &mut MarketMerged,
    market_data_current: &MarketMinute,
    market_data_last: &MarketMinute,
    category: CalculateSoldControllerCategory,
){


    let diff = match category {
        CalculateSoldControllerCategory::Buy => {
            CalculateSold {
                quantity: CalculateSoldDiff {
                    last: market_data_last.buy_quantity,
                    current: market_data_current.buy_quantity,
                },
                cutoff_qty_before: CalculateSoldDiff {
                    last: market_data_last.buy_cutoff_qty_before.clone(),
                    current: market_data_current.buy_cutoff_qty_before.clone(),
                },
                cutoff_qty_after: CalculateSoldDiff {
                    last: market_data_last.buy_cutoff_qty_after.clone(),
                    current: market_data_current.buy_cutoff_qty_after.clone(),
                },
                cutoff_price_before: CalculateSoldDiff {
                    last: market_data_last.buy_cutoff_price_before.clone(),
                    current: market_data_current.buy_cutoff_price_before.clone(),
                },
                cutoff_price_after: CalculateSoldDiff {
                    last: market_data_last.buy_cutoff_price_after.clone(),
                    current: market_data_current.buy_cutoff_price_after.clone(),
                },
            }
        }
        CalculateSoldControllerCategory::Sell => {
            CalculateSold {
                quantity: CalculateSoldDiff {
                    last: market_data_last.sell_quantity,
                    current: market_data_current.sell_quantity,
                },
                cutoff_qty_before: CalculateSoldDiff {
                    last: market_data_last.sell_cutoff_qty_before.clone(),
                    current: market_data_current.sell_cutoff_qty_before.clone(),
                },
                cutoff_qty_after: CalculateSoldDiff {
                    last: market_data_last.sell_cutoff_qty_after.clone(),
                    current: market_data_current.sell_cutoff_qty_after.clone(),
                },
                cutoff_price_before: CalculateSoldDiff {
                    last: market_data_last.sell_cutoff_price_before.clone(),
                    current: market_data_current.sell_cutoff_price_before.clone(),
                },
                cutoff_price_after: CalculateSoldDiff {
                    last: market_data_last.sell_cutoff_price_after.clone(),
                    current: market_data_current.sell_cutoff_price_after.clone(),
                },
            }
        }
    };



    let mut cutoff_change = 0;
    let mut cutoff_value = None;

    for progression_value in get_progression_values() {

        // the before and after values should match
        if progression_cutoff_get(&diff.cutoff_price_before.last, &progression_value) !=
            progression_cutoff_get(&diff.cutoff_price_after.current, &progression_value) {
            continue;
        }

        // save teh very last progression value tested
        cutoff_value = Some(progression_value);

        cutoff_change = progression_cutoff_get(&diff.cutoff_qty_after.current, &progression_value) - progression_cutoff_get(&diff.cutoff_qty_before.last, &progression_value);


        if cutoff_change == 0 {
            continue;
        }

        break
    }


    let total_changed = diff.quantity.current - diff.quantity.last;


    let (sold, listed, delisted) = match cutoff_value {
        None => {
            (0,0,0)
        }
        Some(_) => {
            calculateSold(total_changed, cutoff_change)
        }
    };

    match category {
        CalculateSoldControllerCategory::Buy => {
            tmp.buy_listed += listed;
            tmp.buy_delisted += delisted;
            tmp.buy_sold += sold;
            tmp.buy_value += sold * market_data_current.buy_price;
        }
        CalculateSoldControllerCategory::Sell => {
            tmp.sell_listed += listed;
            tmp.sell_delisted += delisted;
            tmp.sell_sold += sold;
            tmp.sell_value += sold * market_data_current.sell_price;
            tmp.sell_delisted_value += delisted * market_data_current.sell_price;
        }
    }
    

}

fn calculateSold(total: i64, cutoff: i64) -> (i64, i64, i64) {
    let mut listed = 0;
    let mut delisted = 0;
    let mut sold = 0;

    // if total is negative then there is a reduced amount if items / sold + delisted
    if (total <= 0) {
        // then if cutoff is negative then roughly that many sold
        if (cutoff <= 0) {
            // then if cutoff is negative then roughly that many sold
            sold += (cutoff * -1);

            if (total > cutoff) {
                // if more sold than the total change then some were listed
                listed += (cutoff * -1) + total;
            } else {
                delisted += (total * -1) - (cutoff * -1);
            }
        }

        if (cutoff > 0) {
            if ((total *-1) > cutoff) {
                listed += (total * -1);
                delisted += (total * -1) + cutoff;
            } else {
                listed += cutoff;
                delisted += (total * -1) + cutoff;
            }
        }
    }

    // if total is positive then there is an increased amount if items
    if (total > 0) {
        if (cutoff <= 0) {
            // then if cutoff is negative then roughly that many sold
            sold += (cutoff * -1);
            // then if that many sold then there more listed
            listed += total - cutoff;
        }

        if (cutoff > 0) {
            // cutoff is positive then there were some listed
            listed += cutoff;

            if (total < cutoff) {
                // if more listed than the total change then some were delisted
                delisted += cutoff - total;
            } else {
                listed += total - cutoff;
            }
        }
    }

    (sold, listed, delisted)
}