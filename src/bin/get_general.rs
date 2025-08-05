use std::collections::{HashMap, HashSet};
use std::env;
use chrono;
use datawars2_api::utils::database::{GetID, GetIDFull, GetIDTypes, DB};
use datawars2_api::utils::proxy::Proxy;
use mongodb::bson::{doc, Bson, Document};
use tokio::task::JoinSet;
use datawars2_api::set_on_insert;
use datawars2_api::utils::database_tables::{Achievement, Item, Recipe, AllInfoLocale, AllInfoRecipe, Currency, Skin, ItemStat};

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

    controller_general::<Achievement>(&proxy, &db,"Achievements", "https://api.guildwars2.com/v2/achievements", true, 170).await;
    controller_general::<Currency>(&proxy, &db,"Currencies", "https://api.guildwars2.com/v2/currencies", full_refresh, 170).await;
    controller_general::<Skin>(&proxy, &db,"Skins", "https://api.guildwars2.com/v2/skins", full_refresh, 170).await;
    controller_general::<ItemStat>(&proxy, &db,"Item_Stats", "https://api.guildwars2.com/v2/itemstats", full_refresh, 170).await;
    controller_general::<Item>(&proxy, &db,"Item", "https://api.guildwars2.com/v2/items", full_refresh, 170).await;
    controller_locale(&proxy, &db,"Item", "https://api.guildwars2.com/v2/items", full_refresh, 170).await;
    controller_recipe(&proxy, &db, "Recipes", "https://api.guildwars2.com/v2/recipes", full_refresh, 170).await;

    db.down().await;
}


async fn controller_general<T: GetIDFull + 'static>(proxy: &Proxy,  db: &DB, collection: &str, url: &str, full_refresh: bool, per_query: usize){
    let id_str = get_id_strings::<T>(proxy, db, collection, url, full_refresh, per_query, None).await;
    let results = get_endpoint_data::<T>(collection,url, &id_str, None).await;

    match db.set_item_bulk(collection, &results, false, Some(&set_on_insert("firstAdded")), true).await {
        Ok(_) => {}
        Err(e) => {
            dbg!(e);
        }
    };
}

async fn get_id_strings<T: GetIDFull>(proxy: &Proxy, db: &DB, collection: &str, url: &str, full_refresh: bool, per_query: usize, query: Option<Document>) -> Vec<String> {
    let test_type = T::new();
    let (index, _) = test_type.get_id();

    // build up a set of the ID's we already have
    let existing = if full_refresh {
        HashSet::new()
    } else {
        let mut ids = HashSet::new();
        let filter = match query {
            None => {doc! {}}
            Some(x) => {x}
        };
        for item in db.get_items::<T>(collection, filter, &vec![]).await {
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

async fn get_endpoint_data<T: GetIDFull + 'static>(collection: &str, base_url: &str, id_strs: &Vec<String>, locale: Option<&str>) -> Vec<T>{
    let mut requests = JoinSet::new();

    for id_str in id_strs {
        let url = match locale{
            None => {format!("{base_url}?ids={id_str}")}
            Some(lang) => {format!("{base_url}?ids={id_str}&lang={lang}")}
        };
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

async fn controller_locale(proxy: &Proxy, db: &DB, collection_str: &str,base_url: &str,  full_refresh: bool, per_query: usize) {
    let locales = ["en", "es", "de", "fr"];

    // Build a query where we want to limit it to only items that we already have data for.
    // { $nor: [{name_es: null}, {name_de: null}, {name_fr: null}] }
    let mut tmp = vec![];
    for locale in locales {
        if locale == "en" {
            tmp.push(doc! {format!("name"): Bson::Null});
        } else {
            tmp.push(doc! {format!("name_{locale}"): Bson::Null});
        }
    }
    let mut query = Document::new();
    query.insert("$nor", tmp);


    let id_strs = get_id_strings::<Item>(proxy, db, "All_Info", base_url, full_refresh, per_query, Some(query)).await;

    // let id_strs = vec![id_strs[0].to_owned()];
    let mut cache: HashMap<i64, AllInfoLocale> = HashMap::new();

    for locale in locales {
        let results = get_endpoint_data::<Item>(collection_str, base_url, &id_strs, Some(locale)).await;

        for result in results {

            // if not tehm pull from teh db
            // if not then create a fresh one
            let mut existing = match cache.get_mut(&result.id) {
                // from teh cache pull out the existing one
                Some(x) => {
                    x.to_owned()
                }
                None => {
                    AllInfoLocale::default()
                }
            };

            // always set teh ID here since tehre is a chance it could basically be uninitialised
            existing.id = result.id;

            match locale {
                "en" => {
                    existing.name = Some(result.name.to_owned());
                    existing.description = result.description.to_owned();
                }
                "es" => {
                    existing.name_es = Some(result.name.to_owned());
                    existing.description_es = result.description.to_owned();
                }
                "de" => {
                    existing.name_de = Some(result.name.to_owned());
                    existing.description_de = result.description.to_owned();
                }
                "fr" => {
                    existing.name_fr = Some(result.name.to_owned());
                    existing.description_fr = result.description.to_owned();
                }
                &_ => {}
            }

            cache.insert(result.id, existing.to_owned());
        }
    }


    let values = cache.values().cloned().collect::<Vec<AllInfoLocale>>();

    match db.set_item_bulk("All_Info", &values, false, Some(&set_on_insert("firstAdded")), true).await {
        Ok(_) => {}
        Err(e) => {
            dbg!(e);
        }
    };
}

async fn controller_recipe(proxy: &Proxy, db: &DB, collection: &str, url: &str, full_refresh: bool, per_query: usize){
    let id_str = get_id_strings::<Recipe>(proxy, db, collection, url, full_refresh, per_query, None).await;
    let results = get_endpoint_data::<Recipe>(collection,url, &id_str, None).await;

    // main insert into Recipes
    match db.set_item_bulk(collection, &results, false, Some(&set_on_insert("firstAdded")), true).await {
        Ok(_) => {}
        Err(e) => {
            dbg!(e);
        }
    };

    // get the ID's of crafted objects
    let mut ids = HashSet::new();
    for result in results {
        ids.insert(result.output_item_id);
    }
    let mut values = vec![];
    for id in ids {
        values.push(AllInfoRecipe {
            id,
            craftable: Some(true),
        });
    }

    // now convert it to
    match db.set_item_bulk("All_Info", &values, false, Some(&set_on_insert("firstAdded")), true).await {
        Ok(_) => {}
        Err(e) => {
            dbg!(e);
        }
    };
}



















