use crate::doc;
use crate::utils::database_tables::AllInfo;
use crate::utils::endpoint_res::{csv_sub, key_sub};
use crate::utils::{
  database::DB,
  database_tables::Achievement,
  endpoint_res::{QueryDefaults, QueryPermitted, json_sub},
};
use axum::extract::{Query, State};
use axum::http::{StatusCode, Uri};
use axum::response::IntoResponse;
use std::collections::HashMap;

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

pub async fn g_csv(State(db): State<DB>, Query(params): Query<HashMap<String, String>>, uri: Uri) -> Result<impl IntoResponse, (StatusCode, String)> {
  let (mut defaults, permitted) = get_details();
  defaults.fields = "id,name,lastUpdate,buy_price,sell_price".to_string();
  csv_sub::<AllInfo>(db, params, uri, defaults, permitted).await
}

pub async fn key() -> Result<impl IntoResponse, (StatusCode, String)> {
  key_sub::<Achievement>()
}
