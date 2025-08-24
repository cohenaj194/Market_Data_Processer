pub mod utils;

use datawars2_api::utils::database::DB;

use axum::Router;
use axum::routing::get;

use serde::{Deserialize, Serialize};

use datawars2_api::routes::{achievements, items, recipes};
use datawars2_api::{Config, get_env};

#[derive(Debug, Deserialize, Serialize)]
struct Build {
  id: u32,
}

#[tokio::main]
async fn main() {
  let config = get_env();

  let db = match DB::new().await {
    Ok(x) => x,
    Err(e) => {
      dbg!(e);
      return;
    }
  };

  // run our app with hyper, listening globally on port 1097
  let listener = tokio::net::TcpListener::bind(format!("0.0.0.0:{}", &config.port)).await.unwrap();
  axum::serve(listener, app(db, config)).await.unwrap();
}

fn app(db: DB, config: Config) -> Router {
  println!(
    "[info]: {} {} ready to accept connections on port {} in {} environment.",
    &config.name, &config.version, &config.port, &config.environment
  );

  Router::new()
    // `GET /` goes to `root`
    // achievents done first as just the easiest
    .route("/gw2/v1/achievements/json", get(achievements::json))
    .route("/gw2/v1/achievements/key", get(achievements::key))
    // the most important section
    .route("/gw2/v1/items/json", get(items::all_info::json))
    .route("/gw2/v1/items/csv", get(items::all_info::csv))
    .route("/gw2/v1/items/g_csv", get(items::all_info::g_csv))
    .route("/gw2/v1/items/json/{sorting}", get(items::all_info::json_sorted))
    .route("/gw2/v1/items/keys", get(items::all_info::key))
    .route("/gw2/v1/item_data/json", get(items::item_data::json))
    .route("/gw2/v1/item_data/keys", get(items::item_data::key))
    // reciepes v1 has been depreciated for ages but never removed
    // v2 has some slight customisations on the csv
    .route("/gw2/v2/recipes", get(recipes::json))
    .route("/gw2/v2/recipes/json", get(recipes::json))
    .route("/gw2/v2/recipes/csv", get(recipes::csv))
    // pass this in for everythign to us
    .with_state(db)
    .with_state(config)
}
