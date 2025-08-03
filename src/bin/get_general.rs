use std::collections::HashSet;
use std::env;
use chrono;
use chrono::{DateTime, Utc};
use datawars2_api::utils::database::{DB, GetID, GetIDTypes, GetIDFull};
use datawars2_api::utils::proxy::Proxy;
use mongodb::bson::doc;
use serde::{Deserialize, Serialize};

#[derive(Serialize, Deserialize, Debug)]
pub struct Currency {
  id: i64,
    description: String,
    icon: String,
    name: String,
    order: i64,
}
impl GetID for Currency {
  fn get_id(&self) -> (String, GetIDTypes) {
    (String::from("id"), GetIDTypes::I(self.id))
  }

    fn new() -> Self {
        Self {
            id: 0,
            description: "".to_string(),
            icon: "".to_string(),
            name: "".to_string(),
            order: 0,
        }
    }
}

#[tokio::main]
async fn main() {
    let args: Vec<String> = env::args().collect();

    let full_refresh = args.len() > 1;

  let proxy = Proxy::new("Dw2_Get-General").await;
  let db = match DB::new().await {
    Ok(x) => x,
    Err(e) => {
      dbg!(e);
      return;
    }
  };

    controller_general::<Currency>(&proxy, &db,"currencies", "https://api.guildwars2.com/v2/currencies", full_refresh, 170).await;


  db.down().await;
}


async fn controller_general<T: GetIDFull>(proxy: &Proxy,  db: &DB, collection: &str, url: &str, full_refresh: bool, per_query: usize){
    let now: DateTime<Utc> = Utc::now();

    let id_str = get_id_strings::<T>(proxy, db, collection, url, full_refresh, per_query).await;

    dbg!(id_str);
}

async fn get_id_strings<T: GetIDFull>(proxy: &Proxy, db: &DB, collection: &str, url: &str, full_refresh: bool, per_query: usize) -> Vec<String> {
    let test_type = T::new();
    let (index, value) = test_type.get_id();

    // build up a set of the ID's we already have
    let existing = if full_refresh {
        HashSet::new()
    } else {
        let mut ids = HashSet::new();
        for item in db.get_items::<T>(collection, doc! {}, &vec![index]).await {
            let (_, value) = item.get_id();

            let id = match value {
                GetIDTypes::S(x) => {x}
                GetIDTypes::I(x) => {x.to_string()}
            };

             ids.insert(id);
        }
        ids
    };


    let mut ids = HashSet::new();
    let res = proxy
        .get::<Vec<i64>>(url)
        .await.unwrap_or_else(|| {
        vec![]
    });

    for id in res {
        let id_str = id.to_string();
        if !existing.contains(&id_str) {
            ids.insert(id_str);
        }
    }

    let mut result = vec![];
    let mut tmp = vec![];
    for id in ids {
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

async fn get_endpoint_data(proxy: &Proxy, url: &str, id_str: &Vec<String>){

}