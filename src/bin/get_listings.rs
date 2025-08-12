use std::cmp::Ordering;
use std::collections::{HashMap, HashSet};
use std::env;
use std::ops::Sub;
use chrono;
use chrono::{DateTime, SecondsFormat, TimeDelta, Utc};
use datawars2_api::utils::database::{GetID, GetIDFull, GetIDTypes, TableDetails, DB};
use datawars2_api::utils::proxy::Proxy;
use mongodb::bson::{doc, Bson, Document};
use serde::{Deserialize, Serialize};
use tokio::task::JoinSet;
use datawars2_api::{get_endpoint_data, get_id_strings, set_on_insert};
use datawars2_api::utils::database_tables::{Achievement, Item, Recipe, AllInfoLocale, AllInfoRecipe, Currency, Skin, ItemStat, Build, AllInfoMarketExisting, AllInfoMarketInsertListings, Cutoff, AllInfoSnatchIt, AllInfoSnipeIt};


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



#[derive(Serialize, Deserialize, Debug, Default, Clone)]
#[serde(default)]
struct MarketMinute {
    id: String,
    date: String,
    deleteDate: i64,
    itemID: i64,

    iso: String,
    lastUpdate: String,

    buy_listings: i64,
    buy_price: i64,
    buy_quantity: i64,

    buy_cutoff_price_before: Cutoff,
    buy_cutoff_price_after: Cutoff,
    buy_cutoff_qty_before: Cutoff,
    buy_cutoff_qty_after: Cutoff,

    sell_listings: i64,
    sell_price: i64,
    sell_quantity: i64,

    sell_cutoff_price_before: Cutoff,
    sell_cutoff_price_after: Cutoff,
    sell_cutoff_qty_before: Cutoff,
    sell_cutoff_qty_after: Cutoff,
}

impl GetID for MarketMinute {
    fn get_index_value(&self) -> GetIDTypes {
        GetIDTypes::S(self.id.to_owned())
    }

    fn get_table_details() -> TableDetails {
        TableDetails {
            index: "id".to_string(),
            table: "Market_Minute".to_string(),
            indexes: vec!["id".to_string(),"date".to_string(),"deleteDate".to_string(),"itemID".to_string()],
        }
    }

    fn new() -> Self {
        Self::default()
    }
}


#[tokio::main]
async fn main() {
    let url = "https://api.guildwars2.com/v2/commerce/listings";
  let proxy = Proxy::new("Dw2_Get-Listings").await;
  let db = match DB::new().await {
    Ok(x) => x,
    Err(e) => {
      dbg!(e);
      return;
    }
  };

    // get teh market data
    let id_str = get_id_strings::<ListingsApi>(&proxy, &db, url, true, 170, None).await;
    // let id_str = vec!["19721".to_string()];
    let results = get_endpoint_data::<ListingsApi>(url, &id_str, None).await;

    // get teh existing data we have
    let existing_database = db.get_items::<AllInfoMarketExisting>(doc! {"marketable": true}).await;
    let existing = items_to_hashmap_id(&existing_database);

    let (all_info, market_minute) = process_data_raw_controller(&results, &existing);

     // dbg!(a, b);
    // Some(doc!{"marketable": true})
    match db.set_item_bulk(&all_info, false, Some(&set_on_insert("firstAdded")), true).await {
        Ok(_) => {}
        Err(e) => {
            dbg!(e);
        }
    };

    match db.set_item_bulk(&market_minute, false, Some(&set_on_insert("firstAdded")), true).await {
        Ok(_) => {}
        Err(e) => {
            dbg!(e);
        }
    };


    db.down().await;
}

fn items_to_hashmap_id<T: GetIDFull>(items: &Vec<T>) ->  HashMap<GetIDTypes, T> {
    let mut result = HashMap::new();

    for item in items {
        // match item.get_index_value() {}

        result.insert(item.get_index_value(),item.clone());
    }

    result
}

fn process_data_raw_controller(api_data: &Vec<ListingsApi>, existing_items: &HashMap<GetIDTypes, AllInfoMarketExisting>) -> (Vec<AllInfoMarketInsertListings>, Vec<MarketMinute> ){
    let mut all_info_array = vec![];
    let mut market_data_array = vec![];

    for item in api_data {
        let existing = existing_items.get(&GetIDTypes::I(item.id));

        let (a,b) = process_data_raw(item, existing);
        all_info_array.push(a);
        market_data_array.push(b);
    }

    (all_info_array, market_data_array)
}


#[derive(Serialize, Deserialize, Debug, Default, Clone)]
struct AllInfoMarketInsertListingsTmp {
    id: i64,
    marketable: bool,
    AccountBound: bool,
    lastUpdate: String,
    buy_quantity: i64,
    buy_price: i64,
    buy_listings: i64,
    sell_quantity: i64,
    sell_price: i64,
    sell_listings: i64,
    profit: i64,
    roi: f64,
    snatchIt: AllInfoSnatchIt,
    snipeIt:AllInfoSnipeIt,
    buy_cutoff_price: Cutoff,
    sell_cutoff_price: Cutoff,
}

impl From<AllInfoMarketInsertListingsTmp> for AllInfoMarketInsertListings {
    fn from(value: AllInfoMarketInsertListingsTmp) -> Self {
        Self {
            id: value.id,
            AccountBound: Some(value.AccountBound),
            lastUpdate: Some(value.lastUpdate),
            marketable: Some(value.marketable),
            sell_listings: Some(value.sell_listings),
            sell_price: Some(value.sell_price),
            sell_quantity: Some(value.sell_quantity),
            profit: Some(value.profit),
            roi: Some(value.roi),
            snatchIt: value.snatchIt,
            snipeIt: Some(value.snipeIt),
            buy_listings: Some(value.buy_listings),
            buy_price: Some(value.buy_price),
            buy_quantity: Some(value.buy_quantity),
            buy_cutoff_price: Some(value.buy_cutoff_price),
            sell_cutoff_price: Some(value.sell_cutoff_price),
        }
    }
}


fn get_progression_values() -> Vec<f64>{
   vec![0.0,0.0005,0.001,0.005,0.01,0.015,0.02,0.05,0.1,0.2,0.25,0.3,0.4,0.5]
}

fn progression_cutoff_set(cutoff: &mut Cutoff, field: &f64, value: i64){
    match field {
        0.0 => {cutoff._0 = value}
        0.0005 => {cutoff._0_0005 = value}
        0.001 => {cutoff._0_001 = value}
        0.005 => {cutoff._0_005 = value}
        0.01 => {cutoff._0_01 = value}
        0.015 => {cutoff._0_015 = value}
        0.02 => {cutoff._0_02 = value}
        0.05 => {cutoff._0_05 = value}
        0.1 => {cutoff._0_1 = value}
        0.2 => {cutoff._0_2 = value}
        0.25 => {cutoff._0_25 = value}
        0.3 => {cutoff._0_3 = value}
        0.4 => {cutoff._0_4 = value}
        0.5 => {cutoff._0_5 = value}

        _ => {}
    }
}

fn progression_cutoff_increment(cutoff: &mut Cutoff, field: &f64, value: i64){
    match field {
        0.0 => {cutoff._0 += value}
        0.0005 => {cutoff._0_0005 += value}
        0.001 => {cutoff._0_001 += value}
        0.005 => {cutoff._0_005 += value}
        0.01 => {cutoff._0_01 += value}
        0.015 => {cutoff._0_015 += value}
        0.02 => {cutoff._0_02 += value}
        0.05 => {cutoff._0_05 += value}
        0.1 => {cutoff._0_1 += value}
        0.2 => {cutoff._0_2 += value}
        0.25 => {cutoff._0_25 += value}
        0.3 => {cutoff._0_3 += value}
        0.4 => {cutoff._0_4 += value}
        0.5 => {cutoff._0_5 += value}
        _ => {}
    }
}

fn progression_cutoff_get(cutoff: &Cutoff, field: &f64) -> i64{
    match field {
        0.0 => {cutoff._0}
        0.0005 => {cutoff._0_0005}
        0.001 => {cutoff._0_001}
        0.005 => {cutoff._0_005}
        0.01 => {cutoff._0_01}
        0.015 => {cutoff._0_015}
        0.02 => {cutoff._0_02}
        0.05 => {cutoff._0_05}
        0.1 => {cutoff._0_1}
        0.2 => {cutoff._0_2}
        0.25 => {cutoff._0_25}
        0.3 => {cutoff._0_3}
        0.4 => {cutoff._0_4}
        0.5 => {cutoff._0_5}
        _ => {0}
    }
}

fn process_data_raw(data_raw: &ListingsApi, existing: Option<&AllInfoMarketExisting>) -> (AllInfoMarketInsertListings, MarketMinute) {
    let now: DateTime<Utc> = Utc::now();


    let mut tmp = AllInfoMarketInsertListingsTmp::default();
    tmp.id = data_raw.id;
    tmp.marketable = true;
    tmp.AccountBound = false;
    tmp.lastUpdate = now.to_rfc3339_opts(SecondsFormat::Millis, true);


    if data_raw.sells.len() > 1 {
        tmp.snatchIt.buy = data_raw.sells[0].unit_price;
        tmp.snatchIt.sell = data_raw.sells[1].unit_price;
        tmp.snatchIt.quantity = data_raw.sells[0].quantity;
    }


    let (existing_buy_cutoff_price, existing_sell_cutoff_price) = if let Some(existing_item) = existing {
        (existing_item.buy_cutoff_price.clone().unwrap_or_default(), existing_item.sell_cutoff_price.clone().unwrap_or_default())
    } else {
        (Cutoff::default(), Cutoff::default())
    };

    let progression_values = get_progression_values();


    let mut  buy_cutoff_price_before = Cutoff::default();
    let mut  buy_cutoff_qty_before = Cutoff::default();

    // using last price data
    let mut  buy_cutoff_price_after = existing_buy_cutoff_price;
    let mut  buy_cutoff_qty_after = Cutoff::default();

    // using current price
    let mut  sell_cutoff_price_before = Cutoff::default();
    let mut  sell_cutoff_qty_before = Cutoff::default();

    // using last price data
    let mut  sell_cutoff_price_after = existing_sell_cutoff_price;
    let mut  sell_cutoff_qty_after = Cutoff::default();


    let mut snipe_it_quantity_temp = 0;
    let mut snipe_it_value_temp = 0;
    let mut snipe_it_tmp_array = vec![];


    for (k, price_point) in data_raw.sells.iter().enumerate() {
        let progression = k as f64 / data_raw.sells.len() as f64;

        for progression_value in &progression_values {
            if &progression <= progression_value {
                progression_cutoff_set(&mut sell_cutoff_price_before, progression_value, price_point.unit_price);
                progression_cutoff_increment(&mut sell_cutoff_qty_before, progression_value, price_point.quantity);
            }

            if price_point.unit_price <= progression_cutoff_get(&sell_cutoff_price_after, progression_value) {
                progression_cutoff_increment(&mut sell_cutoff_qty_after, progression_value, price_point.quantity);
            }
        }


        tmp.sell_quantity += price_point.quantity;
        tmp.sell_listings += price_point.listings;

        snipe_it_quantity_temp += price_point.quantity;
        snipe_it_value_temp += price_point.quantity * price_point.unit_price;

        snipe_it_tmp_array.push(AllInfoSnipeIt {
            buyMin: data_raw.sells[0].unit_price,
            buyMax: price_point.unit_price,
            quantity: snipe_it_quantity_temp,
            avgBuyPrice: snipe_it_value_temp / snipe_it_quantity_temp,
            sellPrice: price_point.unit_price,
        });
    }

    snipe_it_tmp_array.sort_by(|a, b|  {
        let a_sorting = (a.buyMax - a.avgBuyPrice) as f64 / (a.quantity * a.quantity) as f64;
        let b_sorting =(b.buyMax - b.avgBuyPrice) as f64 / (b.quantity * b.quantity) as f64;

        a_sorting.partial_cmp(&b_sorting).unwrap_or(Ordering::Equal)
    });

    if !snipe_it_tmp_array.is_empty() {
        tmp.snipeIt = snipe_it_tmp_array[0].to_owned();
    }

    for (k, price_point) in data_raw.buys.iter().enumerate() {
        let progression = k as f64 / data_raw.buys.len() as f64;

        for progression_value in &progression_values {
            if &progression <= progression_value {
                progression_cutoff_set(&mut buy_cutoff_price_before, progression_value, price_point.unit_price);
                progression_cutoff_increment(&mut buy_cutoff_qty_before, progression_value, price_point.quantity);
            }

            if price_point.unit_price >= progression_cutoff_get(&buy_cutoff_price_after, progression_value) {
                progression_cutoff_increment(&mut buy_cutoff_qty_after, progression_value, price_point.quantity);
            }
        }

        tmp.buy_quantity += price_point.quantity;
        tmp.buy_listings += price_point.listings;
    }


    if !data_raw.sells.is_empty() {
        tmp.sell_price = data_raw.sells[0].unit_price;
    }
    if !data_raw.buys.is_empty() {
        tmp.buy_price = data_raw.buys[0].unit_price;
    }


    tmp.buy_cutoff_price = buy_cutoff_price_before.clone();
    tmp.sell_cutoff_price = sell_cutoff_price_before.clone();


    let profit = (tmp.sell_price as f64 * 0.85) - tmp.buy_price as f64;
    tmp.roi = ((profit/tmp.buy_price as f64) * 10000.0).round() / 10000.0;
    tmp.profit = profit as i64;


    let past = match now.checked_sub_signed(TimeDelta::hours(-3)){
        None => {Utc::now()}
        Some(x) => {x}
    };
    let market_data = MarketMinute{
        id: format!("{}_{}", tmp.lastUpdate, tmp.id),
        date: tmp.lastUpdate.to_owned(),
        deleteDate: past.timestamp(),
        itemID: tmp.id,
        iso: tmp.lastUpdate.to_owned(),
        lastUpdate: tmp.lastUpdate.to_owned(),
        buy_listings: tmp.buy_listings,
        buy_price: tmp.buy_price,
        buy_quantity: tmp.buy_quantity,
        buy_cutoff_price_before,
        buy_cutoff_price_after,
        buy_cutoff_qty_before,
        buy_cutoff_qty_after,
        sell_listings: tmp.sell_listings,
        sell_price: tmp.sell_price,
        sell_quantity: tmp.sell_quantity,
        sell_cutoff_price_before,
        sell_cutoff_price_after,
        sell_cutoff_qty_before,
        sell_cutoff_qty_after,
    };

    (AllInfoMarketInsertListings::from(tmp), market_data)
}









