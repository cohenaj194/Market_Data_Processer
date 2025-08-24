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

fn history_sort(defaults: &mut QueryDefaults, params: &HashMap<String, String>) {
  if let Some(sorting) = params.get("sorting") {
    match sorting.as_str() {
      "new" => {
        defaults.sort = doc! {"date": -1};
      }
      // same as teh default sort
      "old" => {
        defaults.sort = doc! {"date": 1};
      }
      &_ => {
        defaults.sort = doc! {"date": 1};
      }
    }
  }
}

pub mod market_day {
  use super::*;
  use crate::utils::database_tables::MarketDay;

  fn get_details() -> (QueryDefaults, QueryPermitted) {
    (
      QueryDefaults {
        fields: vec![
          "count",
          "date",
          "itemID",
          "type",
          "buy_delisted",
          "buy_listed",
          "buy_sold",
          "buy_value",
          "buy_price",
          "buy_price_avg",
          "buy_price_max",
          "buy_price_min",
          "buy_price_stdev",
          "buy_quantity",
          "buy_quantity_avg",
          "buy_quantity_max",
          "buy_quantity_min",
          "buy_quantity_stdev",
          "sell_delisted",
          "sell_listed",
          "sell_sold",
          "sell_value",
          "sell_price",
          "sell_price_avg",
          "sell_price_max",
          "sell_price_min",
          "sell_price_stdev",
          "sell_quantity",
          "sell_quantity_avg",
          "sell_quantity_max",
          "sell_quantity_min",
          "sell_quantity_stdev",
        ]
        .join(","),
        find: doc! {},
        sort: doc! {"date": 1},
      },
      QueryPermitted {
        beautify: true,
        fields: false,
        project: true,
        filter: true,
        ids: false,
        item_id: true,
        start: true,
        end: true,
      },
    )
  }

  pub async fn json(State(db): State<DB>, Query(params): Query<HashMap<String, String>>) -> Result<impl IntoResponse, (StatusCode, String)> {
    let (mut defaults, permitted) = get_details();

    history_sort(&mut defaults, &params);

    json_sub::<MarketDay>(db, params, defaults, permitted).await
  }

  pub async fn csv(State(db): State<DB>, Query(params): Query<HashMap<String, String>>, uri: Uri) -> Result<impl IntoResponse, (StatusCode, String)> {
    let (mut defaults, permitted) = get_details();
    history_sort(&mut defaults, &params);
    csv_sub::<MarketDay>(db, params, uri, defaults, permitted).await
  }
}

pub mod market_hour {
  use super::*;
  use crate::utils::database_tables::MarketHour;

  fn get_details() -> (QueryDefaults, QueryPermitted) {
    (
      QueryDefaults {
        fields: vec![
          "count",
          "date",
          "itemID",
          "type",
          "buy_delisted",
          "buy_listed",
          "buy_sold",
          "buy_value",
          "buy_price",
          "buy_price_avg",
          "buy_price_max",
          "buy_price_min",
          "buy_price_stdev",
          "buy_quantity",
          "buy_quantity_avg",
          "buy_quantity_max",
          "buy_quantity_min",
          "buy_quantity_stdev",
          "sell_delisted",
          "sell_listed",
          "sell_sold",
          "sell_value",
          "sell_price",
          "sell_price_avg",
          "sell_price_max",
          "sell_price_min",
          "sell_price_stdev",
          "sell_quantity",
          "sell_quantity_avg",
          "sell_quantity_max",
          "sell_quantity_min",
          "sell_quantity_stdev",
        ]
        .join(","),
        find: doc! {},
        sort: doc! {"date": 1},
      },
      QueryPermitted {
        beautify: true,
        fields: false,
        project: true,
        filter: true,
        ids: false,
        item_id: true,
        start: true,
        end: true,
      },
    )
  }

  pub async fn json(State(db): State<DB>, Query(params): Query<HashMap<String, String>>) -> Result<impl IntoResponse, (StatusCode, String)> {
    let (mut defaults, permitted) = get_details();
    history_sort(&mut defaults, &params);
    json_sub::<MarketHour>(db, params, defaults, permitted).await
  }

  pub async fn csv(State(db): State<DB>, Query(params): Query<HashMap<String, String>>, uri: Uri) -> Result<impl IntoResponse, (StatusCode, String)> {
    let (mut defaults, permitted) = get_details();
    history_sort(&mut defaults, &params);
    csv_sub::<MarketHour>(db, params, uri, defaults, permitted).await
  }
}

pub mod day {
  use super::*;
  use crate::utils::database_tables::MarketDay;
  use crate::utils::endpoint_res::query_sorter;
  use crate::{DateAgo, date_ago};
  use axum_streams::StreamBodyAs;
  use chrono::SecondsFormat;

  fn get_details() -> (QueryDefaults, QueryPermitted) {
    (
      QueryDefaults {
        fields: vec![
          "count",
          "date",
          "itemID",
          "type",
          "buy_delisted",
          "buy_listed",
          "buy_sold",
          "buy_value",
          "buy_price",
          "buy_price_avg",
          "buy_price_max",
          "buy_price_min",
          "buy_price_stdev",
          "buy_quantity",
          "buy_quantity_avg",
          "buy_quantity_max",
          "buy_quantity_min",
          "buy_quantity_stdev",
          "sell_delisted",
          "sell_listed",
          "sell_sold",
          "sell_value",
          "sell_price",
          "sell_price_avg",
          "sell_price_max",
          "sell_price_min",
          "sell_price_stdev",
          "sell_quantity",
          "sell_quantity_avg",
          "sell_quantity_max",
          "sell_quantity_min",
          "sell_quantity_stdev",
        ]
        .join(","),
        find: doc! {},
        sort: doc! {"date": 1},
      },
      QueryPermitted {
        beautify: true,
        fields: false,
        project: true,
        filter: true,
        ids: false,
        item_id: true,
        start: true,
        end: true,
      },
    )
  }

  pub async fn json(State(db): State<DB>, Query(params): Query<HashMap<String, String>>) -> Result<impl IntoResponse, (StatusCode, String)> {
    let (defaults, permitted) = get_details();

    let day = match params.get("date") {
      Some(x) => {
        if x.len() == 10 {
          x.to_owned()
        } else {
          date_ago(DateAgo::Minutes, 0, Some(x.to_owned()), None).to_rfc3339_opts(SecondsFormat::Secs, true)
        }
      }
      None => date_ago(DateAgo::Minutes, 0, None, None).to_rfc3339_opts(SecondsFormat::Secs, true),
    };

    let day_start = &day[..10];
    let mut query = query_sorter(&params, &defaults, &permitted);
    query.filter = doc! {"$or": [
      {"date": format!("{day_start}T00:00:01.000Z")},
      {"date": format!("{day_start}T00:00:00.000Z")},
      {"date": format!("{day_start}T00:00:01Z")},
      {"date": format!("{day_start}T00:00:00Z")},
    ]};
    Ok(StreamBodyAs::json_array(DB::get_items_doc_stream::<MarketDay>(db.clone(), query).await))
  }
}

pub mod market_total {
  use super::*;
  use crate::utils::database_tables::MarketTotal;

  fn get_details() -> (QueryDefaults, QueryPermitted) {
    (
      QueryDefaults {
        fields: vec![
          "date",
          "count",
          "buy_delisted",
          "buy_listed",
          "buy_sold",
          "buy_value",
          "sell_delisted",
          "sell_delisted_value",
          "sell_listed",
          "sell_sold",
          "sell_value",
        ]
        .join(","),
        find: doc! {},
        sort: doc! {"date": 1},
      },
      QueryPermitted {
        beautify: true,
        fields: true,
        project: true,
        filter: true,
        ids: false,
        item_id: false,
        start: true,
        end: true,
      },
    )
  }

  pub async fn json(State(db): State<DB>, Query(params): Query<HashMap<String, String>>) -> Result<impl IntoResponse, (StatusCode, String)> {
    let (mut defaults, permitted) = get_details();
    history_sort(&mut defaults, &params);
    json_sub::<MarketTotal>(db, params, defaults, permitted).await
  }

  pub async fn csv(State(db): State<DB>, Query(params): Query<HashMap<String, String>>, uri: Uri) -> Result<impl IntoResponse, (StatusCode, String)> {
    let (mut defaults, permitted) = get_details();
    history_sort(&mut defaults, &params);
    csv_sub::<MarketTotal>(db, params, uri, defaults, permitted).await
  }
}
