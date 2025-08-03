use chrono;
use chrono::{DateTime, SecondsFormat, Utc};
use datawars2_api::utils::database::{DB, GetID, GetIDTypes};
use datawars2_api::utils::proxy::Proxy;
use mongodb::bson::doc;
use serde::{Deserialize, Serialize};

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
  let res = match proxy.get_str("http://assetcdn.101.arenanetworks.com/latest/101").await {
    None => {
      return;
    }
    Some(x) => x,
  };
  let split = res.split(" ").collect::<Vec<_>>();
  if split.is_empty() {
    return;
  }
  let build = match split[0].parse::<i64>() {
    Ok(x) => x,
    Err(e) => {
      dbg!(e);
      return;
    }
  };

  let db = match DB::new().await {
    Ok(x) => x,
    Err(e) => {
      dbg!(e);
      return;
    }
  };

  dbg!(&build);
  let existing = db.get_items::<Build>("Build", doc! {"id": build}).await;

  if existing.is_empty() {
    let now: DateTime<Utc> = Utc::now();
    let build_full = Build {
      id: build,
      iso: now.to_rfc3339_opts(SecondsFormat::Millis, true),
    };
    match db.set_item_bulk("Build", &vec![build_full], false).await {
      Ok(e) => {
        dbg!(e);
      }
      Err(e) => {
        dbg!(e);
      }
    };
  }

  db.down().await;
}
