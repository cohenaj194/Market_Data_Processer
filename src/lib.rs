// proxy

use std::collections::HashSet;
use chrono::{DateTime, SecondsFormat, Utc};
use mongodb::bson::{doc, Document};
use crate::utils::proxy::Proxy;
use regex::Regex;
use tokio::task::JoinSet;
use crate::utils::database::{GetID, GetIDFull, GetIDTypes, DB};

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

pub async fn get_id_strings<T: GetIDFull>(proxy: &Proxy, db: &DB, url: &str, full_refresh: bool, per_query: usize, query: Option<Document>) -> Vec<String> {

    // build up a set of the ID's we already have
    let existing = if full_refresh {
        HashSet::new()
    } else {
        let mut ids = HashSet::new();
        let filter = match query {
            None => {doc! {}}
            Some(x) => {x}
        };
        for item in db.get_items::<T>(filter).await {
            let details = item.get_table_details();

            let id = match details.index_value {
                GetIDTypes::S(x) => {x}
                GetIDTypes::I(x) => {x.to_string()}
            };

             ids.insert(id);
        }
        ids
    };


    let mut ids = HashSet::new();
    let mut res = proxy
        .get::<Vec<i64>>(url)
        .await.unwrap_or_else(|| {
        vec![]
    });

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
            tmp = vec![];
            tmp.push(id);
        }
    }
    if !tmp.is_empty() {
        result.push(tmp.join(","));
    }

    result
}

pub async fn get_endpoint_data<T: GetIDFull + 'static>(base_url: &str, id_strs: &Vec<String>, locale: Option<&str>) -> Vec<T>{
    let mut requests = JoinSet::new();
    let tmp = T::new();
    let details = tmp.get_table_details();
    for id_str in id_strs {
        let url = match locale{
            None => {format!("{base_url}?ids={id_str}")}
            Some(lang) => {format!("{base_url}?ids={id_str}&lang={lang}")}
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

    for x in requests.join_all().await{
        if let Some(mut y) = x {
            result.append(&mut y);
        }
    }
    result
}