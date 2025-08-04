use std::collections::{HashMap, HashSet};
use chrono;
use chrono::{DateTime, SecondsFormat, Utc};
use datawars2_api::utils::database::{DB, GetID, GetIDTypes};
use datawars2_api::utils::proxy::Proxy;
use mongodb::bson::{doc, Document};
use serde::{Deserialize, Serialize};
use visdom::Vis;
use datawars2_api::{get_build, set_on_insert};

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Eq, Hash)]
struct gem_store_catalog_categoryLifespans_items {
    start: String,
    end: Option<String>,
}

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Eq, Hash)]
struct gem_store_catalog_categoryLifespans_old {
    category: String,
    start: String,
    end: String,
}

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Eq, Hash)]
struct gem_store_catalog_contents {
    disablePreview: bool,
    guid: String,
    quantity: i64,
}

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Eq)]
pub struct GemStoreCatalog {
    #[serde(default)]
    uuid: String,
    blurb: String,
    #[serde(default)]
    categories: Vec<String>,
    #[serde(default)]
    categoriesOld: Vec<String>,
    #[serde(default)]
    categoryLifespans: HashMap<String, Vec<gem_store_catalog_categoryLifespans_items>>,
    #[serde(default)]
    categoryLifespansOld: Vec<gem_store_catalog_categoryLifespans_old>,
    contentGuid: Option<String>,
    #[serde(default)]
    contents: Vec<gem_store_catalog_contents>,
    dataId: Option<i64>,
    description: String,
    excludedFeatures: Vec<i64>,
    firstAdded: Option<String>,
    #[serde(default)]
    galleryHashes: HashMap<String, String>,
    gemPrice: Option<i64>,
    gemStoreBannerItem: Option<String>,
    giftable: Option<bool>,
    hide: Option<bool>,
    imageHash: String,
    itemGuid: Option<String>,
    latestEndDate: Option<String>,
    latestStartDate: Option<String>,
    name: String,
    #[serde(default)]
    passwords: HashMap<String,String>,
    randomchance: Option<bool>,
    requiredFeatures: Vec<i64>,
    requirementMissing: String,
    returning: Option<bool>,
    sku: Option<i64>,
    // cannot have a field named type in rust
    #[serde(rename = "type")]
    item_type: String,
}

impl GemStoreCatalog {
    fn new() -> Self{
        Self{
            uuid: "".to_string(),
            blurb: "".to_string(),
            categories: vec![],
            categoriesOld: vec![],
            categoryLifespans: Default::default(),
            categoryLifespansOld: vec![],
            contentGuid: None,
            contents: vec![],
            dataId: None,
            description: "".to_string(),
            excludedFeatures: vec![],
            firstAdded: None,
            galleryHashes: Default::default(),
            gemPrice: None,
            gemStoreBannerItem: None,
            giftable: None,
            hide: None,
            imageHash: "".to_string(),
            itemGuid: None,
            latestEndDate: None,
            latestStartDate: None,
            name: "".to_string(),
            passwords: Default::default(),
            randomchance: None,
            requiredFeatures: vec![],
            requirementMissing: "".to_string(),
            returning: None,
            sku: None,
            item_type: "".to_string(),
        }
    }

    fn merge(self, other: &Self) -> Self {
        let mut result = self;


        {
            // hashset saves us from having to sort later
            let mut category_lifespans_old = HashSet::new();

            // fill in teh categories from teh past pulls
            for item in &other.categoryLifespansOld {
                category_lifespans_old.insert(item.to_owned());
            }

            // now create new ones
            for (category, value) in &result.categoryLifespans {
                for timeframe in value {
                    let end = match &timeframe.end{
                        None => { timeframe.start.to_owned() }
                        Some(x) => {x.to_owned()}
                    };
                    category_lifespans_old.insert(gem_store_catalog_categoryLifespans_old {
                        category: category.to_owned(),
                        start: timeframe.start.to_owned(),
                        end,
                    });
                }
            }

            result.categoryLifespansOld = category_lifespans_old.into_iter().collect();
        }

        {
            if other.latestStartDate.is_some() {
                result.latestStartDate = other.latestStartDate.to_owned();
            }
            if other.latestEndDate.is_some() {
                result.latestEndDate = other.latestEndDate.to_owned();
            }

            if !result.categoryLifespansOld.is_empty() {
                result.categoryLifespansOld.sort_by(|a, b| { a.start.cmp(&b.start) });

                if let Some(x) = result.categoryLifespansOld.first(){
                    result.latestStartDate = Some(x.start.to_owned());
                    result.latestEndDate = Some(x.end.to_owned());
                }
            }
        }

        {
            // archiving categories since they can shift over time
            let mut categories_old = HashSet::new();

            for category in &other.categoriesOld {
                categories_old.insert(category.to_owned());
            }

            for category in &result.categories {
                categories_old.insert(category.to_owned());
            }

            result.categoriesOld = categories_old.into_iter().collect();
        }

        {
            if other.gemPrice.is_some() {
                result.gemPrice = other.gemPrice.to_owned();
            }
        }

        result
    }
}

impl GetID for GemStoreCatalog {
  fn get_id(&self) -> (String, GetIDTypes) {
    (String::from("uuid"), GetIDTypes::S(self.uuid.to_string()))
  }
    fn new() -> Self {
        Self::new()
    }
}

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

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Eq)]
struct gem_store_categories_childLifespans_element {
    start: String,
    end: Option<String>,
}

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Eq)]
pub struct GemStoreCategories {
    #[serde(default)]
    uuid: String,
    addendum: String,
    childCategories: Vec<String>,
    childLifespans: Option<HashMap<String, Vec<gem_store_categories_childLifespans_element>>>,
    description: String,
    displayname: String,
    featuredItemLifespan: Option<HashMap<String, Vec<gem_store_categories_childLifespans_element>>>,
    featuredItems: Vec<String>,
    firstAdded: Option<String>,
    name: String,
    parentCategories: Vec<String>,
}

impl GetID for GemStoreCategories {
    fn get_id(&self) -> (String, GetIDTypes) {
        (String::from("uuid"), GetIDTypes::S(self.uuid.to_string()))
    }

    fn new() -> Self {
        Self{
            uuid: "".to_string(),
            addendum: "".to_string(),
            childCategories: vec![],
            childLifespans: None,
            description: "".to_string(),
            displayname: "".to_string(),
            featuredItemLifespan: None,
            featuredItems: vec![],
            firstAdded: None,
            name: "".to_string(),
            parentCategories: vec![],
        }
    }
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
struct GemStoreIndex {
    build: i64,
    #[serde(default)]
    items: Vec<String>,
}
impl GetID for GemStoreIndex {
    fn get_id(&self) -> (String, GetIDTypes) {
        (String::from("build"), GetIDTypes::I(self.build))
    }

    fn new() -> Self {
        Self {
            build: 0,
            items: vec![],
        }
    }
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