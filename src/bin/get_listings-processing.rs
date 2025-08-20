use chrono::{DateTime, Datelike, NaiveDate, SecondsFormat, TimeDelta, Timelike, Utc};
use datawars2_api::utils::database::{DB, GetID, GetIDTypes, TableDetails};
use datawars2_api::utils::database_tables::{
  AllInfo, AllInfoDay, AllInfoMonth, Cutoff, MarketBase, MarketDay, MarketHour, MarketMinute, MarketTotal,
};
use datawars2_api::{get_ids, get_progression_values, progression_cutoff_get};
use mongodb::bson::doc;
use serde::{Deserialize, Serialize};

use std::collections::HashMap;
use std::env;
use std::fmt::Debug;
use std::ops::Sub;
use tokio::task::JoinSet;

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

  let group = if args.len() > 1 { args[1].as_str() } else { "hour" };

  let db = match DB::new().await {
    Ok(x) => x,
    Err(e) => {
      dbg!(e);
      return;
    }
  };

  let ids = get_ids::<AllInfo>(&db, Some(doc! {"marketable": true})).await;
  let ids = vec![19721];

  let epoch = date_ago(DateAgo::Minutes, 0, None, None).timestamp();

  match group {
    "min" => {
      // process the minutes
      process_min_to_hours(&db, &ids).await;

      // delete the old minutes
      db.delete_bulk::<MarketMinute>(doc!{ "deleteDate": { "$lt": epoch } }).await;
    }

    "hour" => {
      // process the minutes
      process_hours_to_days(&db, &ids).await;

      // delete the old hours
      db.delete_bulk::<MarketHour>(doc!{ "deleteDate": { "$lt": epoch } }).await;
    }

    "day" => {
      // process the minutes
      process_days_to_months(&db, &ids).await;

      // delete the old hours
    }
    &_ => {}
  }

  db.down().await;
}

async fn process_min_to_hours(db: &DB, ids: &[i64]) {
  let chunk_size = 500;
  // 500 ids at a time

  // to allow the database to happen parallel
  let mut database_entries = JoinSet::new();

  for (i, chunk) in ids.chunks(chunk_size).enumerate() {
    println!("process_min_to_hours {i} {}", ids.len() / chunk_size);

    let mut hours: Vec<MarketHour> = vec![];

    let mut requests = JoinSet::new();

    for id in chunk {
      let db2 = db.clone();
      let id2 = *id;
      // all this will have to be moved into its own thread or something
      requests.spawn(async move {
        let mut hours_sub: Vec<MarketHour> = vec![];

        let mut tmp = HashMap::new();
        let item_data = db2.get_items::<MarketMinute>(doc! {"itemID": id2}).await;

        // this is basically formatting each one into teh right shape

        for item in &compress_minute(&item_data) {
          // dbg!(&item);
          let hour_date = date_ago(DateAgo::Hours, 0, Some(item.date.clone()), None);
          let hour_date_str = hour_date.to_rfc3339_opts(SecondsFormat::Secs, true);
          let hour_id = format!("{}_{}_hour", &hour_date_str, item.item_id);
          let delete_date = date_ago(DateAgo::Days, -8, None, None);
          merge_smaller(&mut tmp, item, &hour_id, &hour_date_str, Some(delete_date.timestamp()));
        }

        for item in tmp.values() {
          let mut item_tmp = item.clone();
          min_max_average(&mut item_tmp);

          // set these to 0 and ignore?
          // or change to option?
          // let fields = ["buy_price", "sell_price","buy_quantity", "sell_quantity" ]
          item_tmp.buy_price = 0;
          item_tmp.sell_price = 0;
          item_tmp.buy_quantity = 0;
          item_tmp.sell_quantity = 0;

          let tmp2 = MarketHour::from(item_tmp);
          hours_sub.push(tmp2);
        }
        hours_sub
      });
    }

    for mut x in requests.join_all().await {
      hours.append(&mut x);
    }

    // dbg!(&hours);
    let db2 = db.clone();
    database_entries.spawn(async move {
      match db2.set_item_bulk(&hours, false, None, false).await {
        Ok(_) => {}
        Err(e) => {
          dbg!(e);
        }
      };
    });
  }

  database_entries.join_all().await;
}

async fn process_hours_to_days(db: &DB, ids: &[i64]) {
  let chunk_size = 500;
  // 500 ids at a time

  // to allow the database to happen parallel
  let mut database_entries = JoinSet::new();

  let mut totals = HashMap::new();

  for (i, chunk) in ids.chunks(chunk_size).enumerate() {
    println!("process_hours_to_days {i} {}", ids.len() / chunk_size);

    let mut days = vec![];
    let mut all_info = vec![];

    let mut requests = JoinSet::new();

    for id in chunk {
      let db2 = db.clone();
      let id2 = *id;
      // all this will have to be moved into its own thread or something
      requests.spawn(async move {
        let now = date_ago(DateAgo::Minutes, 0, None, None).to_rfc3339_opts(SecondsFormat::Secs, true);
        let day_ago_1 = date_ago(DateAgo::Days, 1, None, None).to_rfc3339_opts(SecondsFormat::Secs, true);
        let day_ago_2 = date_ago(DateAgo::Days, 2, None, None).to_rfc3339_opts(SecondsFormat::Secs, true);
        let day_ago_7 = date_ago(DateAgo::Days, 7, None, None).to_rfc3339_opts(SecondsFormat::Secs, true);

        let mut days_sub = vec![];
        let mut tmp = HashMap::new();
        let mut last_day = HashMap::new();
        let item_data = db2.get_items::<MarketHour>(doc! {"itemID": id2}).await;

        for item in &item_data {
          let hour_date = date_ago(DateAgo::Days, 0, Some(item.date.clone()), None);
          let hour_date_str = hour_date.to_rfc3339_opts(SecondsFormat::Secs, true);
          let hour_id = format!("{}_{}_day", &hour_date_str, item.item_id);
          let item_owned = item.to_owned();
          let merged = MarketBase::from(item_owned);
          merge_smaller(&mut tmp, &merged, &hour_id, &hour_date_str, None);

          if item.date >= day_ago_1 {
            merge_smaller(&mut last_day, &merged, "1d", &hour_date_str, None);
          }

          if item.date >= day_ago_2 {
            merge_smaller(&mut last_day, &merged, "2d", &hour_date_str, None);
          }
          if item.date >= day_ago_7 {
            merge_smaller(&mut last_day, &merged, "7d", &hour_date_str, None);
          }
        }

        for item in tmp.values() {
          let mut item_tmp = item.clone();
          min_max_average(&mut item_tmp);

          // set these to 0 and ignore?
          // or change to option?
          item_tmp.buy_price = 0;
          item_tmp.sell_price = 0;
          item_tmp.buy_quantity = 0;
          item_tmp.sell_quantity = 0;

          let tmp2 = MarketDay::from(item_tmp);
          days_sub.push(tmp2);
        }

        let mut temp = AllInfoDay {
          id: id2,
          last_update: Some(now.to_owned()),
          ..Default::default()
        };
        // dbg!(&last_day);
        for (day, item) in &last_day {
          let mut item_tmp = item.clone();
          min_max_average(&mut item_tmp);

          process_all_info_day(&mut temp, &item_tmp, day);
        }
        // dbg!(&temp);

        (days_sub, temp)
      });
    }

    for (mut a, b) in requests.join_all().await {
      days.append(&mut a);
      all_info.push(b);
    }

    // dbg!(&days);
    // dbg!(&all_info);
    {
      // combine the two sets and insert into teh database
      let db2 = db.clone();
      let mut prepared_1 = db.prepare_update(&days, None, false);
      let mut prepared_2 = db.prepare_update(&all_info, None, true);
      prepared_1.append(&mut prepared_2);

      database_entries.spawn(async move {
        match db2.set_item_bulk_prepared(prepared_1, false).await {
          Ok(_) => {}
          Err(e) => {
            dbg!(e);
          }
        };
      });
    }

    process_totals(&mut totals, &days);
  }

  let mut totals_vec = vec![];
  for day in totals.values() {
    totals_vec.push(day.to_owned());
  }
  let db2 = db.clone();
  database_entries.spawn(async move {
    match db2.set_item_bulk(&totals_vec, false, None, false).await {
      Ok(_) => {}
      Err(e) => {
        dbg!(e);
      }
    };
  });

  database_entries.join_all().await;
}

async fn process_days_to_months(db: &DB, ids: &[i64]) {
  let chunk_size = 500;
  // 500 ids at a time

  // to allow the database to happen parallel
  let mut database_entries = JoinSet::new();

  for (i, chunk) in ids.chunks(chunk_size).enumerate() {
    println!("process_days_to_months {i} {}", ids.len() / chunk_size);

    let mut all_info = vec![];

    let mut requests = JoinSet::new();

    for id in chunk {
      let db2 = db.clone();
      let id2 = *id;
      // all this will have to be moved into its own thread or something
      requests.spawn(async move {
        let now = date_ago(DateAgo::Minutes, 0, None, None).to_rfc3339_opts(SecondsFormat::Secs, true);
        let month_ago_1 = date_ago(DateAgo::Days, 30, None, None).to_rfc3339_opts(SecondsFormat::Secs, true);
        let month_ago_3 = date_ago(DateAgo::Days, 90, None, None).to_rfc3339_opts(SecondsFormat::Secs, true);
        let month_ago_12 = date_ago(DateAgo::Days, 365, None, None).to_rfc3339_opts(SecondsFormat::Secs, true);

        let mut last_day = HashMap::new();

        let filter = doc! {
          "itemID": id2,
          "date": {
            "$gte": month_ago_12.to_owned()
          }
        };
        // dbg!(&filter);

        let item_data = db2.get_items::<MarketDay>(filter).await;

        for item in &item_data {
          let hour_date = date_ago(DateAgo::Days, 0, Some(item.date.clone()), Some(1));
          let hour_date_str = hour_date.to_rfc3339_opts(SecondsFormat::Secs, true);

          let item_owned = item.to_owned();
          let merged = MarketBase::from(item_owned);

          if item.date >= month_ago_1 {
            merge_smaller(&mut last_day, &merged, "1m", &hour_date_str, None);
          }

          if item.date >= month_ago_3 {
            merge_smaller(&mut last_day, &merged, "3m", &hour_date_str, None);
          }
          if item.date >= month_ago_12 {
            merge_smaller(&mut last_day, &merged, "12m", &hour_date_str, None);
          }
        }

        let mut temp = AllInfoMonth {
          id: id2,
          last_update: Some(now.to_owned()),
          ..Default::default()
        };
        // dbg!(&last_day);
        for (day, item) in &last_day {
          let mut item_tmp = item.clone();
          min_max_average(&mut item_tmp);

          process_all_info_month(&mut temp, &item_tmp, day);
        }

        temp
      });
    }

    for a in requests.join_all().await {
      all_info.push(a);
    }

    // dbg!(&days);
    // dbg!(&all_info);
    {
      // combine the two sets and insert into teh database
      let db2 = db.clone();
      let prepared_1 = db.prepare_update(&all_info, None, true);

      database_entries.spawn(async move {
        match db2.set_item_bulk_prepared(prepared_1, false).await {
          Ok(_) => {}
          Err(e) => {
            dbg!(e);
          }
        };
      });
    }
  }

  database_entries.join_all().await;
}

fn process_totals(totals: &mut HashMap<String, MarketTotal>, days: &Vec<MarketDay>) {
  for day in days {
    let mut entry = match totals.get(&day.date) {
      Some(x) => x.to_owned(),
      None => MarketTotal {
        date: day.date.clone(),
        ..Default::default()
      },
    };

    entry.count += 1;
    entry.sell_sold += day.sell_sold;
    entry.buy_sold += day.buy_sold;
    entry.sell_value += day.sell_value;
    entry.buy_value += day.buy_value;
    entry.sell_listed += day.sell_listed;
    entry.buy_listed += day.buy_listed;
    entry.sell_delisted += day.sell_delisted;
    entry.buy_delisted += day.buy_delisted;
    entry.sell_delisted_value += day.sell_delisted_value;

    totals.insert(day.date.to_owned(), entry.to_owned());
  }
}

fn process_all_info_day(tmp: &mut AllInfoDay, item: &MarketBase, day: &str) {
  match day {
    "1d" => {
      tmp._1d_sell_listed = Some(item.sell_listed);
      tmp._1d_sell_delisted = Some(item.sell_delisted);
      tmp._1d_sell_delisted_value = Some(item.sell_delisted_value);
      tmp._1d_sell_sold = Some(item.sell_sold);
      tmp._1d_sell_value = Some(item.sell_value);
      tmp._1d_sell_price_avg = Some(item.sell_price_avg);
      tmp._1d_sell_price_max = Some(item.sell_price_max);
      tmp._1d_sell_price_min = Some(item.sell_price_min);
      tmp._1d_sell_quantity_avg = Some(item.sell_quantity_avg);
      tmp._1d_sell_quantity_max = Some(item.sell_quantity_max);
      tmp._1d_sell_quantity_min = Some(item.sell_quantity_min);

      tmp._1d_buy_listed = Some(item.buy_listed);
      tmp._1d_buy_delisted = Some(item.buy_delisted);
      tmp._1d_buy_sold = Some(item.buy_sold);
      tmp._1d_buy_value = Some(item.buy_value);
      tmp._1d_buy_price_avg = Some(item.buy_price_avg);
      tmp._1d_buy_price_max = Some(item.buy_price_max);
      tmp._1d_buy_price_min = Some(item.buy_price_min);
      tmp._1d_buy_quantity_avg = Some(item.buy_quantity_avg);
      tmp._1d_buy_quantity_max = Some(item.buy_quantity_max);
      tmp._1d_buy_quantity_min = Some(item.buy_quantity_min);
    }

    "2d" => {
      tmp._2d_sell_listed = Some(item.sell_listed);
      tmp._2d_sell_delisted = Some(item.sell_delisted);
      tmp._2d_sell_delisted_value = Some(item.sell_delisted_value);
      tmp._2d_sell_sold = Some(item.sell_sold);
      tmp._2d_sell_value = Some(item.sell_value);
      tmp._2d_sell_price_avg = Some(item.sell_price_avg);
      tmp._2d_sell_price_max = Some(item.sell_price_max);
      tmp._2d_sell_price_min = Some(item.sell_price_min);
      tmp._2d_sell_quantity_avg = Some(item.sell_quantity_avg);
      tmp._2d_sell_quantity_max = Some(item.sell_quantity_max);
      tmp._2d_sell_quantity_min = Some(item.sell_quantity_min);

      tmp._2d_buy_listed = Some(item.buy_listed);
      tmp._2d_buy_delisted = Some(item.buy_delisted);
      tmp._2d_buy_sold = Some(item.buy_sold);
      tmp._2d_buy_value = Some(item.buy_value);
      tmp._2d_buy_price_avg = Some(item.buy_price_avg);
      tmp._2d_buy_price_max = Some(item.buy_price_max);
      tmp._2d_buy_price_min = Some(item.buy_price_min);
      tmp._2d_buy_quantity_avg = Some(item.buy_quantity_avg);
      tmp._2d_buy_quantity_max = Some(item.buy_quantity_max);
      tmp._2d_buy_quantity_min = Some(item.buy_quantity_min);
    }

    "7d" => {
      tmp._7d_sell_listed = Some(item.sell_listed);
      tmp._7d_sell_delisted = Some(item.sell_delisted);
      tmp._7d_sell_delisted_value = Some(item.sell_delisted_value);
      tmp._7d_sell_sold = Some(item.sell_sold);
      tmp._7d_sell_value = Some(item.sell_value);
      tmp._7d_sell_price_avg = Some(item.sell_price_avg);
      tmp._7d_sell_price_max = Some(item.sell_price_max);
      tmp._7d_sell_price_min = Some(item.sell_price_min);
      tmp._7d_sell_quantity_avg = Some(item.sell_quantity_avg);
      tmp._7d_sell_quantity_max = Some(item.sell_quantity_max);
      tmp._7d_sell_quantity_min = Some(item.sell_quantity_min);

      tmp._7d_buy_listed = Some(item.buy_listed);
      tmp._7d_buy_delisted = Some(item.buy_delisted);
      tmp._7d_buy_sold = Some(item.buy_sold);
      tmp._7d_buy_value = Some(item.buy_value);
      tmp._7d_buy_price_avg = Some(item.buy_price_avg);
      tmp._7d_buy_price_max = Some(item.buy_price_max);
      tmp._7d_buy_price_min = Some(item.buy_price_min);
      tmp._7d_buy_quantity_avg = Some(item.buy_quantity_avg);
      tmp._7d_buy_quantity_max = Some(item.buy_quantity_max);
      tmp._7d_buy_quantity_min = Some(item.buy_quantity_min);
    }

    _ => {}
  }
}

fn process_all_info_month(tmp: &mut AllInfoMonth, item: &MarketBase, month: &str) {
  match month {
    "1m" => {
      tmp._1m_sell_listed = Some(item.sell_listed);
      tmp._1m_sell_delisted = Some(item.sell_delisted);
      tmp._1m_sell_delisted_value = Some(item.sell_delisted_value);
      tmp._1m_sell_sold = Some(item.sell_sold);
      tmp._1m_sell_value = Some(item.sell_value);
      tmp._1m_sell_price_avg = Some(item.sell_price_avg);
      tmp._1m_sell_price_max = Some(item.sell_price_max);
      tmp._1m_sell_price_min = Some(item.sell_price_min);
      tmp._1m_sell_quantity_avg = Some(item.sell_quantity_avg);
      tmp._1m_sell_quantity_max = Some(item.sell_quantity_max);
      tmp._1m_sell_quantity_min = Some(item.sell_quantity_min);

      tmp._1m_buy_listed = Some(item.buy_listed);
      tmp._1m_buy_delisted = Some(item.buy_delisted);
      tmp._1m_buy_sold = Some(item.buy_sold);
      tmp._1m_buy_value = Some(item.buy_value);
      tmp._1m_buy_price_avg = Some(item.buy_price_avg);
      tmp._1m_buy_price_max = Some(item.buy_price_max);
      tmp._1m_buy_price_min = Some(item.buy_price_min);
      tmp._1m_buy_quantity_avg = Some(item.buy_quantity_avg);
      tmp._1m_buy_quantity_max = Some(item.buy_quantity_max);
      tmp._1m_buy_quantity_min = Some(item.buy_quantity_min);
    }

    "3m" => {
      tmp._3m_sell_listed = Some(item.sell_listed);
      tmp._3m_sell_delisted = Some(item.sell_delisted);
      tmp._3m_sell_delisted_value = Some(item.sell_delisted_value);
      tmp._3m_sell_sold = Some(item.sell_sold);
      tmp._3m_sell_value = Some(item.sell_value);
      tmp._3m_sell_price_avg = Some(item.sell_price_avg);
      tmp._3m_sell_price_max = Some(item.sell_price_max);
      tmp._3m_sell_price_min = Some(item.sell_price_min);
      tmp._3m_sell_quantity_avg = Some(item.sell_quantity_avg);
      tmp._3m_sell_quantity_max = Some(item.sell_quantity_max);
      tmp._3m_sell_quantity_min = Some(item.sell_quantity_min);

      tmp._3m_buy_listed = Some(item.buy_listed);
      tmp._3m_buy_delisted = Some(item.buy_delisted);
      tmp._3m_buy_sold = Some(item.buy_sold);
      tmp._3m_buy_value = Some(item.buy_value);
      tmp._3m_buy_price_avg = Some(item.buy_price_avg);
      tmp._3m_buy_price_max = Some(item.buy_price_max);
      tmp._3m_buy_price_min = Some(item.buy_price_min);
      tmp._3m_buy_quantity_avg = Some(item.buy_quantity_avg);
      tmp._3m_buy_quantity_max = Some(item.buy_quantity_max);
      tmp._3m_buy_quantity_min = Some(item.buy_quantity_min);
    }

    "12m" => {
      tmp._12m_sell_listed = Some(item.sell_listed);
      tmp._12m_sell_delisted = Some(item.sell_delisted);
      tmp._12m_sell_delisted_value = Some(item.sell_delisted_value);
      tmp._12m_sell_sold = Some(item.sell_sold);
      tmp._12m_sell_value = Some(item.sell_value);
      tmp._12m_sell_price_avg = Some(item.sell_price_avg);
      tmp._12m_sell_price_max = Some(item.sell_price_max);
      tmp._12m_sell_price_min = Some(item.sell_price_min);
      tmp._12m_sell_quantity_avg = Some(item.sell_quantity_avg);
      tmp._12m_sell_quantity_max = Some(item.sell_quantity_max);
      tmp._12m_sell_quantity_min = Some(item.sell_quantity_min);

      tmp._12m_buy_listed = Some(item.buy_listed);
      tmp._12m_buy_delisted = Some(item.buy_delisted);
      tmp._12m_buy_sold = Some(item.buy_sold);
      tmp._12m_buy_value = Some(item.buy_value);
      tmp._12m_buy_price_avg = Some(item.buy_price_avg);
      tmp._12m_buy_price_max = Some(item.buy_price_max);
      tmp._12m_buy_price_min = Some(item.buy_price_min);
      tmp._12m_buy_quantity_avg = Some(item.buy_quantity_avg);
      tmp._12m_buy_quantity_max = Some(item.buy_quantity_max);
      tmp._12m_buy_quantity_min = Some(item.buy_quantity_min);
    }

    _ => {}
  }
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
      let variance = data
        .iter()
        .map(|value| {
          let diff = data_mean - (*value as f64);

          diff * diff
        })
        .sum::<f64>()
        / count as f64;

      Some(variance.sqrt())
    }
    _ => None,
  }
}

fn std_deviation_f64(details: &MinMaxAvg, data: &[f64]) -> Option<f64> {
  match (details.avg, details.count) {
    (Some(data_mean), count) if count > 0 => {
      let variance = data
        .iter()
        .map(|value| {
          let diff = data_mean - value;

          diff * diff
        })
        .sum::<f64>()
        / count as f64;

      Some(variance.sqrt())
    }
    _ => None,
  }
}

struct MinMaxAvg {
  sum: i64,
  count: usize,
  min: i64,
  max: i64,
  avg: Option<f64>,
  std: Option<f64>,
}
fn min_max_avg_i64(data: &[i64]) -> MinMaxAvg {
  let mut result = MinMaxAvg {
    sum: 0,
    count: 0,
    min: i64::MAX,
    max: i64::MIN,
    avg: None,
    std: None,
  };

  for item in data {
    if item <= &0 {
      continue;
    }
    result.count += 1;

    let item_i64 = *item;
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

  if result.min == i64::MAX {
    result.min = 0;
  }

  result
}

fn min_max_avg_f64(data: &[f64]) -> MinMaxAvg {
  let mut result = MinMaxAvg {
    sum: 0,
    count: 0,
    min: i64::MAX,
    max: i64::MIN,
    avg: None,
    std: None,
  };

  for item in data {
    if item <= &0.0 {
      continue;
    }
    result.count += 1;

    let item_i64 = *item as i64;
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

  if result.min == i64::MAX {
    result.min = 0;
  }

  result
}

fn min_max_average(all_data: &mut MarketBase) {
  // let fields = ["buy_price", "sell_price","buy_quantity", "sell_quantity" ]

  {
    let processed = min_max_avg_i64(&all_data.buy_price_array_min);
    all_data.buy_price_min = processed.min;
    all_data.buy_price_array_min = vec![];
    let processed = min_max_avg_i64(&all_data.buy_price_array_max);
    all_data.buy_price_max = processed.max;
    all_data.buy_price_array_max = vec![];

    let processed = min_max_avg_f64(&all_data.buy_price_array_avg_sd);
    all_data.buy_price_avg = processed.avg.unwrap_or_default();
    all_data.buy_price_stdev = processed.std.unwrap_or_default();
    all_data.buy_price_array_avg_sd = vec![];
  }

  {
    let processed = min_max_avg_i64(&all_data.sell_price_array_min);
    all_data.sell_price_min = processed.min;
    all_data.sell_price_array_min = vec![];
    let processed = min_max_avg_i64(&all_data.sell_price_array_max);
    all_data.sell_price_max = processed.max;
    all_data.sell_price_array_max = vec![];

    let processed = min_max_avg_f64(&all_data.sell_price_array_avg_sd);
    all_data.sell_price_avg = processed.avg.unwrap_or_default();
    all_data.sell_price_stdev = processed.std.unwrap_or_default();
    all_data.sell_price_array_avg_sd = vec![];
  }

  {
    let processed = min_max_avg_i64(&all_data.buy_quantity_array_min);
    all_data.buy_quantity_min = processed.min;
    all_data.buy_quantity_array_min = vec![];
    let processed = min_max_avg_i64(&all_data.buy_quantity_array_max);
    all_data.buy_quantity_max = processed.max;
    all_data.buy_quantity_array_max = vec![];

    let processed = min_max_avg_f64(&all_data.buy_quantity_array_avg_sd);
    all_data.buy_quantity_avg = processed.avg.unwrap_or_default();
    all_data.buy_quantity_stdev = processed.std.unwrap_or_default();
    all_data.buy_quantity_array_avg_sd = vec![];
  }

  {
    let processed = min_max_avg_i64(&all_data.sell_quantity_array_min);
    all_data.sell_quantity_min = processed.min;
    all_data.sell_quantity_array_min = vec![];
    let processed = min_max_avg_i64(&all_data.sell_quantity_array_max);
    all_data.sell_quantity_max = processed.max;
    all_data.sell_quantity_array_max = vec![];

    let processed = min_max_avg_f64(&all_data.sell_quantity_array_avg_sd);
    all_data.sell_quantity_avg = processed.avg.unwrap_or_default();
    all_data.sell_quantity_stdev = processed.std.unwrap_or_default();
    all_data.sell_quantity_array_avg_sd = vec![];
  }
}

fn merge_smaller(existing_items: &mut HashMap<String, MarketBase>, to_merge: &MarketBase, id: &str, date: &str, delete_date: Option<i64>) {
  let mut tmp = match existing_items.get(id) {
    Some(x) => x.to_owned(),
    None => {
      let mut tmp = MarketBase {
        id: id.to_owned(),
        item_id: to_merge.item_id,
        date: date.to_owned(),
        ..Default::default()
      };

      if let Some(x) = delete_date {
        tmp.delete_date = x;
      }

      tmp
    }
  };

  {
    if to_merge.buy_quantity != 0 {
      tmp.buy_quantity_array_min.push(to_merge.buy_quantity);
      tmp.buy_quantity_array_max.push(to_merge.buy_quantity);
      tmp.buy_quantity_array_avg_sd.push(to_merge.buy_quantity as f64);
    }

    if to_merge.buy_price != 0 {
      tmp.buy_price_array_min.push(to_merge.buy_price);
      tmp.buy_price_array_max.push(to_merge.buy_price);
      tmp.buy_price_array_avg_sd.push(to_merge.buy_price as f64);
    }

    for item in &to_merge.buy_quantity_array_min {
      tmp.buy_quantity_array_min.push(item.to_owned());
    }
    for item in &to_merge.buy_quantity_array_max {
      tmp.buy_quantity_array_max.push(item.to_owned());
    }
    for item in &to_merge.buy_quantity_array_avg_sd {
      tmp.buy_quantity_array_avg_sd.push(item.to_owned());
    }
    for item in &to_merge.buy_price_array_min {
      tmp.buy_price_array_min.push(item.to_owned());
    }
    for item in &to_merge.buy_price_array_max {
      tmp.buy_price_array_max.push(item.to_owned());
    }
    for item in &to_merge.buy_price_array_avg_sd {
      tmp.buy_price_array_avg_sd.push(item.to_owned());
    }

    if to_merge.sell_quantity != 0 {
      tmp.sell_quantity_array_min.push(to_merge.sell_quantity);
      tmp.sell_quantity_array_max.push(to_merge.sell_quantity);
      tmp.sell_quantity_array_avg_sd.push(to_merge.sell_quantity as f64);
    }

    if to_merge.sell_price != 0 {
      tmp.sell_price_array_min.push(to_merge.sell_price);
      tmp.sell_price_array_max.push(to_merge.sell_price);
      tmp.sell_price_array_avg_sd.push(to_merge.sell_price as f64);
    }

    for item in &to_merge.sell_quantity_array_min {
      tmp.sell_quantity_array_min.push(item.to_owned());
    }
    for item in &to_merge.sell_quantity_array_max {
      tmp.sell_quantity_array_max.push(item.to_owned());
    }
    for item in &to_merge.sell_quantity_array_avg_sd {
      tmp.sell_quantity_array_avg_sd.push(item.to_owned());
    }
    for item in &to_merge.sell_price_array_min {
      tmp.sell_price_array_min.push(item.to_owned());
    }
    for item in &to_merge.sell_price_array_max {
      tmp.sell_price_array_max.push(item.to_owned());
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
    tmp.buy_quantity_array_min.push(to_merge.buy_quantity_min);
    tmp.buy_quantity_array_max.push(to_merge.buy_quantity_max);
    tmp.buy_quantity_array_avg_sd.push(to_merge.buy_quantity_avg);

    tmp.buy_price_array_min.push(to_merge.buy_price_min);
    tmp.buy_price_array_max.push(to_merge.buy_price_max);
    tmp.buy_price_array_avg_sd.push(to_merge.buy_price_avg);

    tmp.sell_quantity_array_min.push(to_merge.sell_quantity_min);
    tmp.sell_quantity_array_max.push(to_merge.sell_quantity_max);
    tmp.sell_quantity_array_avg_sd.push(to_merge.sell_quantity_avg);

    tmp.sell_price_array_min.push(to_merge.sell_price_min);
    tmp.sell_price_array_max.push(to_merge.sell_price_max);
    tmp.sell_price_array_avg_sd.push(to_merge.sell_price_avg);
  }

  existing_items.insert(id.to_string(), tmp);
}

enum DateAgo {
  Minutes,
  Hours,
  Days,
}
fn date_ago(period: DateAgo, quantity: i64, custom_start: Option<String>, seconds: Option<i64>) -> DateTime<Utc> {
  let mut date = match custom_start {
    None => Utc::now(),
    Some(x) => x.parse::<DateTime<Utc>>().unwrap_or_else(|e| {
      dbg!(e);
      Utc::now()
    }),
  };

  let mut date_2 = NaiveDate::from_ymd_opt(date.year(), date.month(), date.day()).unwrap();

  match period {
    DateAgo::Minutes => {
      let minute = if quantity as u32 <= date.minute() { date.minute() - quantity as u32 } else { 0 };

      date = match date_2.and_hms_milli_opt(date.hour(), minute, 0, 0) {
        Some(y) => y.and_utc(),
        None => date,
      };
    }
    DateAgo::Hours => {
      let hour = if quantity as u32 <= date.hour() { date.hour() - quantity as u32 } else { 0 };

      date = match date_2.and_hms_milli_opt(hour, 0, 0, 0) {
        Some(y) => y.and_utc(),
        None => date,
      };
    }
    DateAgo::Days => {
      let day = if quantity as u32 <= date.day() { date.day() - quantity as u32 } else { 0 };

      date_2 = date_2.with_day(day).unwrap_or(date_2);
      date = match date_2.and_hms_milli_opt(0, 0, 0, 0) {
        Some(y) => y.and_utc(),
        None => date,
      };
    }
  }

  if let Some(x) = seconds {
    date = date.sub(TimeDelta::seconds(-x));
  }

  date
}

fn compress_minute(market_data: &[MarketMinute]) -> Vec<MarketBase> {
  let mut tmp_data = Vec::new();

  for (i, item) in market_data.iter().enumerate() {
    let mut tmp_data_item = MarketBase {
      id: format!("{}_{}_minute", item.date, item.item_id),
      item_id: item.item_id,
      date: item.date.clone(),
      keep: false,
      count: 1,
      ..Default::default()
    };

    if item.buy_quantity > 0 {
      tmp_data_item.buy_count += 1;
      tmp_data_item.buy_quantity += item.buy_quantity;
      tmp_data_item.buy_price += item.buy_price;
    }

    if item.sell_quantity > 0 {
      tmp_data_item.sell_count += 1;
      tmp_data_item.sell_quantity += item.sell_quantity;
      tmp_data_item.sell_price += item.sell_price;
    }

    if i > 0 {
      if let Some(x) = market_data.get(i - 1) {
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
  tmp: &mut MarketBase, market_data_current: &MarketMinute, market_data_last: &MarketMinute, category: CalculateSoldControllerCategory,
) {
  let diff = match category {
    CalculateSoldControllerCategory::Buy => CalculateSold {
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
    },
    CalculateSoldControllerCategory::Sell => CalculateSold {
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
    },
  };

  let mut cutoff_change = 0;
  let mut cutoff_value = None;

  for progression_value in get_progression_values() {
    // the before and after values should match
    if progression_cutoff_get(&diff.cutoff_price_before.last, &progression_value)
      != progression_cutoff_get(&diff.cutoff_price_after.current, &progression_value)
    {
      continue;
    }

    // save teh very last progression value tested
    cutoff_value = Some(progression_value);

    cutoff_change = progression_cutoff_get(&diff.cutoff_qty_after.current, &progression_value)
      - progression_cutoff_get(&diff.cutoff_qty_before.last, &progression_value);

    if cutoff_change == 0 {
      continue;
    }

    break;
  }

  let total_changed = diff.quantity.current - diff.quantity.last;

  let (sold, listed, delisted) = match cutoff_value {
    None => (0, 0, 0),
    Some(_) => calculate_sold(total_changed, cutoff_change),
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

fn calculate_sold(total: i64, cutoff: i64) -> (i64, i64, i64) {
  let mut listed = 0;
  let mut delisted = 0;
  let mut sold = 0;

  // if total is negative then there is a reduced amount if items / sold + delisted
  if total <= 0 {
    // then if cutoff is negative then roughly that many sold
    if cutoff <= 0 {
      // then if cutoff is negative then roughly that many sold
      sold += -cutoff;

      if total > cutoff {
        // if more sold than the total change then some were listed
        listed += (-cutoff) + total;
      } else {
        delisted += (-total) - (-cutoff);
      }
    }

    if cutoff > 0 {
      if (-total) > cutoff {
        listed += -total;
        delisted += (-total) + cutoff;
      } else {
        listed += cutoff;
        delisted += (-total) + cutoff;
      }
    }
  }

  // if total is positive then there is an increased amount if items
  if total > 0 {
    if cutoff <= 0 {
      // then if cutoff is negative then roughly that many sold
      sold += -cutoff;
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

  (sold, listed, delisted)
}
