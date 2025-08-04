use std::collections::{HashMap, HashSet};
use std::env;
use chrono;
use datawars2_api::utils::database::{DB, GetID, GetIDTypes, GetIDFull};
use datawars2_api::utils::proxy::Proxy;
use mongodb::bson::doc;
use serde::{Deserialize, Serialize};
use tokio::task::JoinSet;
use datawars2_api::utils::database::GetIDTypes::S;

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
#[derive(Serialize, Deserialize, Debug)]
struct AchievementsTiers {
    count: i64,
    points: i64,
}
#[derive(Serialize, Deserialize, Debug)]
struct AchievementsRewards {
    #[serde(rename = "type")]
    item_type: String,
    id: Option<i64>,
    count: Option<i64>,
    region: Option<String>,
}
#[derive(Serialize, Deserialize, Debug, Default)]
#[serde(default)]
struct AchievementsBits {
    #[serde(rename = "type")]
    item_type: String,
    id: Option<i64>,
    text: Option<String>,
}
#[derive(Serialize, Deserialize, Debug, Default)]
#[serde(default)]
pub struct Achievement {
    id: i64,
    icon: Option<String>,
    name: String,
    description: String,
    requirement: String,
    locked_text: String,
    #[serde(rename = "type")]
    item_type: String,
    flags: Vec<String>,
    tiers: Vec<AchievementsTiers>,
    prerequisites: Option<Vec<i64>>,
    rewards: Option<Vec<AchievementsRewards>>,
    bits: Option<Vec<AchievementsBits>>,
    point_cap: Option<i64>,
}
impl GetID for Achievement {
    fn get_id(&self) -> (String, GetIDTypes) {
        (String::from("id"), GetIDTypes::I(self.id))
    }

    fn new() -> Self {
        Self {
            id: 0,
            icon: None,
            name: "".to_string(),
            description: "".to_string(),
            requirement: "".to_string(),
            locked_text: "".to_string(),
            item_type: "".to_string(),
            flags: vec![],
            tiers: vec![],
            prerequisites: None,
            rewards: None,
            bits: None,
            point_cap: None,
        }
    }
}

#[derive(Serialize, Deserialize, Debug, Default)]
#[serde(default)]
struct SkinsDetailsDyeSlotsDefault {
    color_id: i64,
    material: String,
}
#[derive(Serialize, Deserialize, Debug, Default)]
#[serde(default)]
struct SkinsDetailsDyeSlots {
    default: Vec<Option<SkinsDetailsDyeSlotsDefault>>,
    overrides: HashMap<String, Vec<Option<SkinsDetailsDyeSlotsDefault>>>,
}
#[derive(Serialize, Deserialize, Debug, Default)]
#[serde(default)]
struct SkinsDetails {
    damage_type: Option<String>,
    dye_slots: Option<SkinsDetailsDyeSlots>,
}

#[derive(Serialize, Deserialize, Debug, Default)]
#[serde(default)]
struct Skin {
    id: i64,

    description: Option<String>,
    details: Option<SkinsDetails>,
    flags: Vec<String>,
    icon: Option<String>,
    name: String,
    rarity: String,
    restrictions: Vec<String>,
    #[serde(rename = "type")]
    item_type: String,
    firstAdded: Option<String>,
    lastUpdate: Option<String>,
}

impl GetID for Skin {
    fn get_id(&self) -> (String, GetIDTypes) {
        (String::from("id"), GetIDTypes::I(self.id))
    }

    fn new() -> Self {
        Self {
            id: 0,
            description: None,
            details: None,
            flags: vec![],
            icon: None,
            name: "".to_string(),
            rarity: "".to_string(),
            restrictions: vec![],
            item_type: "".to_string(),
            firstAdded: None,
            lastUpdate: None,
        }
    }
}


#[derive(Serialize, Deserialize, Debug, Default)]
#[serde(default)]
struct ItemStatsAttributes {
    attribute: String,
    multiplier: f64,
    value: i64,
}

#[derive(Serialize, Deserialize, Debug, Default)]
#[serde(default)]
struct ItemStat {
    id: i64,
    attributes: Vec<ItemStatsAttributes>,
    firstAdded: Option<String>,
    lastUpdate: String,
    name: String,
}
impl GetID for ItemStat {
    fn get_id(&self) -> (String, GetIDTypes) {
        (String::from("id"), GetIDTypes::I(self.id))
    }

    fn new() -> Self {
        Self {
            id: 0,
            attributes: vec![],
            firstAdded: None,
            lastUpdate: "".to_string(),
            name: "".to_string(),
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

    controller_general::<Achievement>(&proxy, &db,"Achievements", "https://api.guildwars2.com/v2/achievements", full_refresh, 170).await;
    controller_general::<Currency>(&proxy, &db,"Currencies", "https://api.guildwars2.com/v2/currencies", full_refresh, 170).await;
    controller_general::<Skin>(&proxy, &db,"Skins", "https://api.guildwars2.com/v2/skins", full_refresh, 170).await;
    controller_general::<ItemStat>(&proxy, &db,"Item_Stats", "https://api.guildwars2.com/v2/itemstats", full_refresh, 170).await;

    db.down().await;
}


async fn controller_general<T: GetIDFull + 'static>(proxy: &Proxy,  db: &DB, collection: &str, url: &str, full_refresh: bool, per_query: usize){
    let id_str = get_id_strings::<T>(proxy, db, collection, url, full_refresh, per_query).await;

    let results = get_endpoint_data::<T>(collection,url, &id_str).await;

    match db.set_item_bulk(collection, &results, false).await {
        Ok(_) => {}
        Err(e) => {
            dbg!(e);
        }
    };
}

async fn get_id_strings<T: GetIDFull>(proxy: &Proxy, db: &DB, collection: &str, url: &str, full_refresh: bool, per_query: usize) -> Vec<String> {
    let test_type = T::new();
    let (index, _) = test_type.get_id();

    // build up a set of the ID's we already have
    let existing = if full_refresh {
        HashSet::new()
    } else {
        let mut ids = HashSet::new();
        for item in db.get_items::<T>(collection, doc! {}, &vec![]).await {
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

async fn get_endpoint_data<T: GetIDFull + 'static>(collection: &str, base_url: &str, id_strs: &Vec<String>) -> Vec<T>{
    let mut requests = JoinSet::new();

    for id_str in id_strs {
        let url = format!("{base_url}?ids={id_str}");
        let label = format!("Dw2_Get-General-{collection}");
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