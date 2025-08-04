// proxy

use chrono::{DateTime, SecondsFormat, Utc};
use mongodb::bson::Document;
use crate::utils::proxy::Proxy;

pub mod utils;


pub async fn get_build(proxy: &Proxy) -> Option<i64>{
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

pub fn set_on_insert (field: &str) -> Document{
    let now: DateTime<Utc> = Utc::now();
    let mut first_added = Document::new();
    first_added.insert(field, now.to_rfc3339_opts(SecondsFormat::Millis, true));
    first_added
}