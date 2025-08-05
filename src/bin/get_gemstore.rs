use std::collections::HashMap;
use chrono;
use datawars2_api::utils::database::{GetID, DB};
use datawars2_api::utils::proxy::Proxy;
use mongodb::bson::doc;
use serde::{Deserialize, Serialize};
use visdom::Vis;
use datawars2_api::{get_build, set_on_insert};
use datawars2_api::utils::database_tables::{GemStoreCatalog, GemStoreCategories, GemStoreIndex};

#[tokio::main]
async fn main() {
  let proxy = Proxy::new("Dw2_Get-Build").await;

  let build_id = 9999999;
  let res = match proxy
    .get_str(&format!("https://gemstore-fra-live.ncplatform.net/?language=en&gamecode=gw2&buildid={build_id}"))
    .await
  {
    None => {
      return;
    }
    Some(x) => x,
  };

  let data_urls = match get_data_urls(&res) {
    None => {
      return;
    }
    Some(x) => x,
  };

    let db = match DB::new().await {
        Ok(x) => x,
        Err(e) => {
            dbg!(e);
            return;
        }
    };


    process_catalog(&db, &proxy, &data_urls).await;
    process_categories(&db, &proxy, &data_urls).await;
    process_search_indexes(&db, &proxy, &data_urls).await;

    db.down().await;
}

struct DataURLs {
  categories: String,
  catalog: String,
  search_index: String,
}

fn get_data_urls(body: &str) -> Option<DataURLs> {
  let doc = match Vis::load(body) {
    Ok(x) => x,
    Err(e) => {
      dbg!(e);
      return None;
    }
  };
  let mut result = DataURLs {
    categories: "".to_string(),
    catalog: "".to_string(),
    search_index: "".to_string(),
  };

  let mut items = doc.find("script");
  for item in items {
    let url = match item.get_attribute("src") {
      // only concerned with scripts with a rc
      None => {
        continue;
      }
      Some(x) => x.to_string(),
    };

    if url.contains("build") {
      if url.contains("categories") {
        result.categories = url;
        continue;
      }
      if url.contains("catalog") {
        result.catalog = url;
        continue;
      }
      if url.contains("searchindex") {
        result.search_index = url;
        continue;
      }
    }
  }
  Some(result)
}


async fn process_catalog(db: &DB, proxy: &Proxy, data_urls: &DataURLs){
    let res = match proxy
        .get_str(&data_urls.catalog)
        .await
    {
        None => {
            return;
        }
        Some(x) => x,
    };

    let existing_raw = db.get_items::<GemStoreCatalog>("Gem_Store_Catalog", doc! {}, &[]).await;


    let mut existing = HashMap::new();
    for item in existing_raw {
        existing.insert(item.uuid.to_string(), item.to_owned());
    }

    let cleaned = match script_to_json::<HashMap<String, GemStoreCatalog>>(&res){
        None => {return;}
        Some(x) => {x}
    };

    let serials =  cleaned.keys();

    let mut items = vec![];

    for uuid in serials {
        // this is what we pop back into the database
        let mut item = match cleaned.get(uuid) {
            // there should always be one of this ID
            None => {continue;}
            Some(x) => {x.to_owned()}
        };

        // manually set teh uuid
        item.uuid = uuid.to_string();

        let merged = match existing.get(uuid) {
            None => { item }
            Some(x) => {
                item.merge(x)
            }
        };

        items.push(merged);
    }

    // there was a bit in teh older code to calculate teh gemprice
    // see https://gitlab.com/Silvers_Gw2/Market_Data_Processer/-/blob/fc12a3abcd79acff205d362c35a445592c16540d/src/JS/controller_gemstore.ts#L136
    // It previously used values from https://github.com/gw2efficiency/item-value/commit/17a3e7e6a320a62cb7d70b3d350486d62519e87e

    match db.set_item_bulk("Gem_Store_Catalog", &items, false, Some(&set_on_insert("firstAdded")), false).await {
        Ok(_) => {}
        Err(e) => {
            dbg!(e);
        }
    };
}

async fn process_categories(db: &DB, proxy: &Proxy, data_urls: &DataURLs){
    let res = match proxy
        .get_str(&data_urls.categories)
        .await
    {
        None => {
            return;
        }
        Some(x) => x,
    };

    let cleaned = match script_to_json::<HashMap<String, GemStoreCategories>>(&res){
        None => {return;}
        Some(x) => {x}
    };

    let mut items = vec![];
    for (uuid, mut item) in cleaned {
        item.uuid = uuid;
        items.push(item);
    }

    match db.set_item_bulk("Gem_Store_Categories", &items, false, Some(&set_on_insert("firstAdded")), false).await {
        Ok(_) => {}
        Err(e) => {
            dbg!(e);
        }
    };
}

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Eq)]
struct GemStoreIndexResponse {
    guids: Vec<String>,

    // not correct but dont really care about this field anyways
    #[serde(skip)]
    index: Vec<String>,
}


async fn process_search_indexes(db: &DB, proxy: &Proxy, data_urls: &DataURLs){
    let res = match proxy
        .get_str(&data_urls.search_index)
        .await
    {
        None => {
            return;
        }
        Some(x) => x,
    };

    let cleaned = match script_to_json::<GemStoreIndexResponse>(&res){
        None => {return;}
        Some(x) => {x}
    };

    let build = match get_build(&proxy).await {
        None => {0}
        Some(x) => {x}
    };

    match db.set_item_bulk("Gem_Store_Index", &vec![GemStoreIndex {
        build,
        items: cleaned.guids,
    }], false, None, false).await {
        Ok(_) => {}
        Err(e) => {
            dbg!(e);
        }
    };
}

fn script_to_json<T: for<'a> Deserialize<'a>>(body: &str) -> Option<T> {
    let cleaned = body
        .replace("// automatically generated", "")
        .replace("var gemstoreCatalog = ", "")
        .replace("var gemstoreCategories = ", "")
        .replace("var gemstoreIndex = ", "");

    match serde_json::from_str::<T>(&cleaned) {
        Ok(x) => {Some(x)},
        Err(e) => {
            dbg!(e);
            None
        }
    }
}