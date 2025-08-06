// proxy

use chrono::{DateTime, SecondsFormat, Utc};
use mongodb::bson::Document;
use crate::utils::proxy::Proxy;
use regex::{Captures, Match, Regex};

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

pub fn get_darths_cdn(url: &str) -> Option<String>{
    // we only need the ID of teh image
    let re = Regex::new(r"https://render\.guildwars2\.com/file/(?<id>.*?)\.png").unwrap();

    let caps = match re.captures(url){
        None => {
            return None;
        }
        Some(x) => {x}
    };

    match caps.name("id") {
        None => {
            None
        }
        Some(x) => {
            Some(format!("https://icons-gw2.darthmaim-cdn.com/{}-32px.png", x.as_str()))
        }
    }
}