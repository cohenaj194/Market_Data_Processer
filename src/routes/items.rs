use crate::utils::database::DB;
use crate::utils::endpoint_res::{QueryDefaults, QueryPermitted, csv_sub, json_sub, key_sub};
use axum::extract::{Path, Query, State};
use axum::http::{StatusCode, Uri};
use axum::response::IntoResponse;
use mongodb::bson::doc;
use std::collections::HashMap;

pub mod all_info {
  use super::*;
  use crate::utils::database_tables::AllInfo;

  fn get_details() -> (QueryDefaults, QueryPermitted) {
    (
      QueryDefaults {
        fields: "id,name,lastUpdate,buy_quantity,buy_price,sell_quantity,sell_price".to_string(),
        find: doc! { "name": { "$exists": true }, "marketable": true },
        sort: doc! {"id": 1},
      },
      QueryPermitted {
        beautify: true,
        fields: true,
        project: true,
        filter: true,
        ids: true,
        item_id: false,
        start: false,
        end: false,
      },
    )
  }

  pub async fn json(State(db): State<DB>, Query(params): Query<HashMap<String, String>>) -> Result<impl IntoResponse, (StatusCode, String)> {
    let (defaults, permitted) = get_details();

    json_sub::<AllInfo>(db, params, defaults, permitted).await
  }

  pub async fn csv(State(db): State<DB>, Query(params): Query<HashMap<String, String>>, uri: Uri) -> Result<impl IntoResponse, (StatusCode, String)> {
    let (defaults, permitted) = get_details();
    csv_sub::<AllInfo>(db, params, uri, defaults, permitted).await
  }

  pub async fn g_csv(
    State(db): State<DB>, Query(params): Query<HashMap<String, String>>, uri: Uri,
  ) -> Result<impl IntoResponse, (StatusCode, String)> {
    let (mut defaults, permitted) = get_details();
    defaults.fields = "id,name,lastUpdate,buy_price,sell_price".to_string();
    csv_sub::<AllInfo>(db, params, uri, defaults, permitted).await
  }

  pub async fn key() -> Result<impl IntoResponse, (StatusCode, String)> {
    key_sub::<AllInfo>()
  }

  pub async fn json_sorted(
    State(db): State<DB>, Query(params): Query<HashMap<String, String>>, Path(sorting): Path<String>,
  ) -> Result<impl IntoResponse, (StatusCode, String)> {
    let (mut defaults, permitted) = get_details();

    match sorting.as_str() {
      "new" => {
        defaults.sort = doc! {"firstAdded": -1};
      }
      "old" => {
        defaults.sort = doc! {"firstAdded": 1};
      }
      &_ => {}
    }

    json_sub::<AllInfo>(db, params, defaults, permitted).await
  }
}

pub mod item_data {
  use super::*;
  use crate::utils::database_tables::Item;

  fn get_details() -> (QueryDefaults, QueryPermitted) {
    (
      QueryDefaults {
        fields: "id,chat_link,default_skin,description,description_de,description_es,description_fr,details,firstAdded,lastUpdate,flags,game_types,icon,level,name,name_de,name_es,name_fr,rarity,restrictions,type,upgrades_from,upgrades_into,vendor_value".to_string(),
        find: doc! {},
        sort: doc! {"id": 1},
      },
      QueryPermitted {
        beautify: true,
        fields: true,
        project: true,
        filter: true,
        ids: true,
        item_id: false,
        start: false,
        end: false,
      },
    )
  }

  pub async fn json(State(db): State<DB>, Query(params): Query<HashMap<String, String>>) -> Result<impl IntoResponse, (StatusCode, String)> {
    let (defaults, permitted) = get_details();

    json_sub::<Item>(db, params, defaults, permitted).await
  }

  pub async fn key() -> Result<impl IntoResponse, (StatusCode, String)> {
    key_sub::<Item>()
  }
}
