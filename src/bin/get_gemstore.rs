use chrono;
use datawars2_api::utils::database::{DB, GetID, GetIDTypes};
use datawars2_api::utils::proxy::Proxy;
use mongodb::bson::doc;
use serde::{Deserialize, Serialize};
use visdom::Vis;

#[derive(Serialize, Deserialize, Debug)]
pub struct Build {
  id: i64,
  iso: String,
}
impl GetID for Build {
  fn get_id(&self) -> (String, GetIDTypes) {
    (String::from("id"), GetIDTypes::I(self.id))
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
