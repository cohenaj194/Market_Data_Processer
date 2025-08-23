use crate::doc;
use crate::utils::{
  database::DB,
  database_tables::Achievement,
  endpoint_res::{QueryDefaults, QueryPermitted, json_sub},
};
use axum::extract::{Query, State};
use axum::http::StatusCode;
use std::collections::HashMap;
use axum::response::IntoResponse;

pub async fn json(State(db): State<DB>, Query(params): Query<HashMap<String, String>>) -> Result<impl IntoResponse, (StatusCode, String)> {
  let defaults = QueryDefaults {
    fields: "id,icon,name,description,requirement,locked_text,type,flags,tiers,prerequisites,rewards,bits,point_cap,firstAdded".to_string(),
    find: doc! {},
    sort: doc! {"id": 1},
  };
  let permitted = QueryPermitted {
    beautify: true,
    fields: true,
    project: true,
    filter: true,
    ids: true,
    item_id: false,
    start: false,
    end: false,
  };

  json_sub::<Achievement>(db, params, defaults, permitted).await
}
