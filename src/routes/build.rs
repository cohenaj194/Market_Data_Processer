use crate::{
  doc,
  utils::{
    database::DB,
    database_tables::Build,
    endpoint_res::{QueryDefaults, QueryPermitted, json_sub},
  },
};
use axum::{
  extract::{Query, State},
  http::StatusCode,
  response::IntoResponse,
};
use std::collections::HashMap;

fn get_details() -> (QueryDefaults, QueryPermitted) {
  (
    QueryDefaults {
      fields: "id,iso".to_string(),
      find: doc! {},
      sort: doc! {"id": -1},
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
  json_sub::<Build>(db, params, defaults, permitted).await
}
