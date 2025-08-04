use chrono;
use chrono::{DateTime, SecondsFormat, Utc};
use datawars2_api::utils::database::{DB, GetID, GetIDTypes};
use datawars2_api::utils::proxy::Proxy;
use mongodb::bson::doc;
use serde::{Deserialize, Serialize};
use datawars2_api::get_build;

#[derive(Serialize, Deserialize, Debug)]
pub struct Build {
  id: i64,
  iso: String,
}
impl GetID for Build {
  fn get_id(&self) -> (String, GetIDTypes) {
    (String::from("id"), GetIDTypes::I(self.id))
  }

    fn new() -> Self {
        Self{
            id: 0,
            iso: "".to_string(),
        }
    }
}

#[tokio::main]
async fn main() {
  let proxy = Proxy::new("Dw2_Get-Build").await;

  let build = match get_build(&proxy).await {
      None => {return;}
      Some(x) => {x}
  };

  let db = match DB::new().await {
    Ok(x) => x,
    Err(e) => {
      dbg!(e);
      return;
    }
  };

  dbg!(&build);
  let existing = db.get_items::<Build>("Build", doc! {"id": build}, &[]).await;

  if existing.is_empty() {
    let now: DateTime<Utc> = Utc::now();
    let build_full = Build {
      id: build,
      iso: now.to_rfc3339_opts(SecondsFormat::Millis, true),
    };
    match db.set_item_bulk("Build", &vec![build_full], false, None, false).await {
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
