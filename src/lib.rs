// proxy

use crate::utils::{
  database::{DB, GetIDFull, GetIDTypes},
  database_tables::Cutoff,
  proxy::Proxy,
};
use chrono::{DateTime, Datelike, NaiveDate, SecondsFormat, TimeDelta, Timelike, Utc};
use dotenv::dotenv;
use mongodb::bson::{Document, doc};
use regex::Regex;
use std::{collections::HashSet, env, ops::Sub};
use tokio::task::JoinSet;

pub mod routes;
pub mod utils;

#[derive(Debug, Hash, Eq, PartialEq, Clone)]
pub struct ConfigDB {
  pub database: String,
  pub location: String,
  pub user: String,
  pub pass: String,
}

#[derive(Debug, Hash, Eq, PartialEq, Clone)]
pub struct Config {
  pub db: ConfigDB,
  pub port: i64,
  pub proxy: String,
  pub environment: String,
  pub name: String,
  pub version: String,
}
pub fn get_env() -> Config {
  dotenv().ok();

  // database stuff
  let database = env::var("DB").expect("DB not set in .env");
  let location = env::var("DB_LOCATION").expect("DB_LOCATION not set in .env");
  let user = env::var("DB_USER").expect("DB_USER not set in .env");
  let pass = env::var("DB_PASS").expect("DB_PASS not set in .env");

  let port = env::var("PORT").expect("PORT not set in .env");
  let environment = env::var("ENVIROMENT").expect("ENVIROMENT not set in .env");
  let proxy = env::var("PROXY").expect("PROXY not set in .env");

  let version = env!("CARGO_PKG_VERSION");
  let name = env!("CARGO_PKG_NAME");
  Config {
    db: ConfigDB {
      database,
      location,
      user,
      pass,
    },
    port: port.parse().unwrap_or_default(),
    proxy,
    environment,
    name: name.to_string(),
    version: version.to_string(),
  }
}

pub async fn get_build(proxy: &Proxy) -> Option<i64> {
  // cannot use https for this as they don't have a valid cert set up
  let res = match proxy.get_str("http://assetcdn.101.arenanetworks.com/latest/101").await {
    None => {
      return None;
    }
    Some(x) => x,
  };
  let split = res.split(" ").collect::<Vec<_>>();
  if split.is_empty() {
    return None;
  }
  match split[0].parse::<i64>() {
    Ok(x) => Some(x),
    Err(e) => {
      dbg!(e);
      None
    }
  }
}

pub fn set_on_insert(field: &str) -> Document {
  let now: DateTime<Utc> = Utc::now();
  let mut first_added = Document::new();
  first_added.insert(field, now.to_rfc3339_opts(SecondsFormat::Millis, true));
  first_added
}

pub fn get_darths_cdn(url_raw: &Option<String>) -> Option<String> {
  let url = match url_raw {
    None => {
      return None;
    }
    Some(x) => x,
  };

  // we only need the ID of teh image
  let re = Regex::new(r"https://render\.guildwars2\.com/file/(?<id>.*?)\.png").unwrap();

  let caps = match re.captures(url) {
    None => {
      return None;
    }
    Some(x) => x,
  };

  caps.name("id").map(|x| format!("https://icons-gw2.darthmaim-cdn.com/{}-32px.png", x.as_str()))
}

pub async fn get_ids<T: GetIDFull>(db: &DB, query: Option<Document>) -> Vec<i64> {
  let mut ids = vec![];
  let filter = query.unwrap_or_else(|| {
    doc! {}
  });
  for item in db.get_items::<T>(filter).await {
    let index_value = item.get_index_value();

    let id = match index_value {
      GetIDTypes::S(_) => 0,
      GetIDTypes::I(x) => x,
    };

    ids.push(id);
  }
  ids.sort();
  ids
}

pub async fn get_id_strings<T: GetIDFull>(
  proxy: &Proxy, db: &DB, url: &str, full_refresh: bool, per_query: usize, query: Option<Document>,
) -> Vec<String> {
  // build up a set of the ID's we already have
  let existing = if full_refresh {
    HashSet::new()
  } else {
    let mut ids = HashSet::new();
    let filter = query.unwrap_or_else(|| {
      doc! {}
    });
    for item in db.get_items::<T>(filter).await {
      let index_value = item.get_index_value();

      let id = match index_value {
        GetIDTypes::S(x) => x,
        GetIDTypes::I(x) => x.to_string(),
      };

      ids.insert(id);
    }
    ids
  };

  let mut ids = HashSet::new();
  let res = proxy.get::<Vec<i64>>(url).await.unwrap_or_else(Vec::new);

  for id in res {
    let id_str = id.to_string();
    if !existing.contains(&id_str) {
      ids.insert(id);
    }
  }

  let mut ids_tmp = ids.into_iter().collect::<Vec<i64>>();
  ids_tmp.sort();

  let mut result = vec![];
  let mut tmp = vec![];
  for id_raw in ids_tmp {
    let id = id_raw.to_string();
    if tmp.len() < per_query {
      tmp.push(id);
    } else {
      result.push(tmp.join(","));
      tmp = vec![id];
    }
  }
  if !tmp.is_empty() {
    result.push(tmp.join(","));
  }

  result
}

pub async fn get_endpoint_data<T: GetIDFull + 'static>(base_url: &str, id_strs: &Vec<String>, locale: Option<&str>) -> Vec<T> {
  let mut requests = JoinSet::new();
  let details = T::get_table_details();
  for id_str in id_strs {
    let url = match locale {
      None => {
        format!("{base_url}?ids={id_str}")
      }
      Some(lang) => {
        format!("{base_url}?ids={id_str}&lang={lang}")
      }
    };
    let label = format!("Dw2_Get-General-{}", &details.table);
    requests.spawn(async move {
      let proxy_tmp = Proxy::new(&label).await;
      proxy_tmp.get::<Vec<T>>(&url).await
    });
    // dbg!(&url);
    // let proxy_tmp = Proxy::new(&label).await;
    // match proxy_tmp.get::<Vec<T>>(&url).await {
    //     None => {
    //         return vec![];
    //     }
    //     Some(_) => {}
    // };
  }

  let mut result = vec![];

  for mut x in (requests.join_all().await).into_iter().flatten() {
    result.append(&mut x);
  }
  result
}

pub fn get_progression_values() -> Vec<f64> {
  vec![0.0, 0.0005, 0.001, 0.005, 0.01, 0.015, 0.02, 0.05, 0.1, 0.2, 0.25, 0.3, 0.4, 0.5]
}

pub fn progression_cutoff_get(cutoff: &Cutoff, field: &f64) -> i64 {
  match field {
    0.0 => cutoff._0,
    0.0005 => cutoff._0_0005,
    0.001 => cutoff._0_001,
    0.005 => cutoff._0_005,
    0.01 => cutoff._0_01,
    0.015 => cutoff._0_015,
    0.02 => cutoff._0_02,
    0.05 => cutoff._0_05,
    0.1 => cutoff._0_1,
    0.2 => cutoff._0_2,
    0.25 => cutoff._0_25,
    0.3 => cutoff._0_3,
    0.4 => cutoff._0_4,
    0.5 => cutoff._0_5,
    _ => 0,
  }
}

pub enum DateAgo {
  Minutes,
  Hours,
  Days,
}

pub fn date_ago(period: DateAgo, quantity: i64, custom_start: Option<String>, seconds: Option<i64>) -> DateTime<Utc> {
  let mut date = match custom_start {
    None => Utc::now(),
    Some(x) => x.parse::<DateTime<Utc>>().unwrap_or_else(|e| {
      dbg!(e);
      Utc::now()
    }),
  };

  let date_2 = NaiveDate::from_ymd_opt(date.year(), date.month(), date.day()).unwrap();

  match period {
    DateAgo::Minutes => {
      date = match date_2.and_hms_milli_opt(date.hour(), date.minute(), 0, 0) {
        Some(y) => match y.checked_sub_signed(TimeDelta::minutes(quantity)) {
          None => date,
          Some(x) => x.and_utc(),
        },
        None => date,
      };
    }
    DateAgo::Hours => {
      date = match date_2.and_hms_milli_opt(date.hour(), 0, 0, 0) {
        Some(y) => match y.checked_sub_signed(TimeDelta::hours(quantity)) {
          None => date,
          Some(x) => x.and_utc(),
        },
        None => date,
      };
    }
    DateAgo::Days => {
      date = match date_2.and_hms_milli_opt(0, 0, 0, 0) {
        Some(y) => match y.checked_sub_signed(TimeDelta::days(quantity)) {
          None => date,
          Some(x) => x.and_utc(),
        },
        None => date,
      };
    }
  }

  if let Some(x) = seconds {
    date = date.sub(TimeDelta::seconds(-x));
  }

  date
}

#[cfg(test)]
mod tests {
  // Note this useful idiom: importing names from outer (for mod tests) scope.
  use super::*;

  #[test]
  fn darth_1() {
    assert_eq!(get_darths_cdn(&None), None);
  }

  #[test]
  fn darth_2() {
    assert_eq!(get_darths_cdn(&Some(String::from("Armor"))), None);
  }
  #[test]
  fn darth_3() {
    assert_eq!(
      get_darths_cdn(&Some(String::from("https://render.guildwars2.com/file/18CE5D78317265000CF3C23ED76AB3CEE86BA60E/65941.png"))),
      Some(String::from("https://icons-gw2.darthmaim-cdn.com/18CE5D78317265000CF3C23ED76AB3CEE86BA60E/65941-32px.png"))
    );
  }
}
