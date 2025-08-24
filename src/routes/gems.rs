use crate::doc;
use crate::utils::endpoint_res::csv_sub;
use crate::utils::{
  database::DB,
  endpoint_res::{QueryDefaults, QueryPermitted, json_sub},
};
use axum::extract::{Query, State};
use axum::http::StatusCode;
use axum::http::Uri;
use axum::response::IntoResponse;
use std::collections::HashMap;
fn get_details() -> (QueryDefaults, QueryPermitted) {
  (
    QueryDefaults {
      fields: "iso,price".to_string(),
      find: doc! {},
      sort: doc! {"iso": -1},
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

pub mod coins_to_gems {

  use super::*;
  use crate::utils::database_tables::GemPriceCoins;

  pub async fn json(State(db): State<DB>, Query(params): Query<HashMap<String, String>>) -> Result<impl IntoResponse, (StatusCode, String)> {
    let (defaults, permitted) = get_details();

    json_sub::<GemPriceCoins>(db, params, defaults, permitted).await
  }

  pub async fn csv(State(db): State<DB>, Query(params): Query<HashMap<String, String>>, uri: Uri) -> Result<impl IntoResponse, (StatusCode, String)> {
    let (defaults, permitted) = get_details();
    csv_sub::<GemPriceCoins>(db, params, uri, defaults, permitted).await
  }
}

pub mod gems_to_coins {
  use super::*;
  use crate::utils::database_tables::GemPriceGems;

  pub async fn json(State(db): State<DB>, Query(params): Query<HashMap<String, String>>) -> Result<impl IntoResponse, (StatusCode, String)> {
    let (defaults, permitted) = get_details();

    json_sub::<GemPriceGems>(db, params, defaults, permitted).await
  }

  pub async fn csv(State(db): State<DB>, Query(params): Query<HashMap<String, String>>, uri: Uri) -> Result<impl IntoResponse, (StatusCode, String)> {
    let (defaults, permitted) = get_details();
    csv_sub::<GemPriceGems>(db, params, uri, defaults, permitted).await
  }
}
