pub mod utils;

use axum::{Router, routing::get};
use datawars2_api::{
  Config, get_env,
  routes::{achievements, build, currencies, gems, gems_store, history, items, recipes, skins, status},
  utils::database::DB,
};
use serde::{Deserialize, Serialize};
use tower::ServiceBuilder;
use tower_http::cors::{Any, CorsLayer};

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

  let cors = CorsLayer::new()
    // allow `GET` and `POST` when accessing the resource
    .allow_methods(Any)
    // allow requests from any origin
    .allow_origin(Any);

  Router::new()
    // `GET /` goes to `root`
    // achievents done first as just the easiest
    .route("/gw2/v1/achievements/json", get(achievements::json))
    .route("/gw2/v1/achievements/key", get(achievements::key))
    // build info is always useful
    .route("/gw2/v1/build/json", get(build::json))
    // adding a new endpoint (/json) to conform to the standard
    .route("/gw2/v1/currencies", get(currencies::json))
    .route("/gw2/v1/currencies/json", get(currencies::json))
    .route("/gw2/v1/currencies/keys", get(currencies::key))
    //gems
    .route("/gw2/v1/gems/coins_to_gems/json", get(gems::coins_to_gems::json))
    .route("/gw2/v1/gems/coins_to_gems/csv", get(gems::coins_to_gems::csv))
    .route("/gw2/v1/gems/gems_to_coins/json", get(gems::gems_to_coins::json))
    .route("/gw2/v1/gems/gems_to_coins/csv", get(gems::gems_to_coins::csv))
    // gemstore, just repackaging some "unoffical" stuff
    .route("/gw2/v1/gemstore/catalogue/json", get(gems_store::catalogue::json))
    .route("/gw2/v1/gemstore/catalogue/keys", get(gems_store::catalogue::key))
    .route("/gw2/v1/gemstore/categories/json", get(gems_store::categories::json))
    .route("/gw2/v1/gemstore/categories/keys", get(gems_store::categories::key))
    .route("/gw2/v1/gemstore/index/json", get(gems_store::index::json))
    // history
    .route("/gw2/v1/history", get(history::market_day::json))
    .route("/gw2/v2/history/json", get(history::market_day::json))
    .route("/gw2/v2/history/csv", get(history::market_day::csv))
    .route("/gw2/v2/history/hourly/json", get(history::market_hour::json))
    .route("/gw2/v2/history/hourly/csv", get(history::market_hour::csv))
    .route("/gw2/v2/history/day/json", get(history::day::json))
    .route("/gw2/v2/history/total/json", get(history::market_total::json))
    .route("/gw2/v2/history/total/csv", get(history::market_total::csv))
    // the most important section
    .route("/gw2/v1/items/json", get(items::all_info::json))
    .route("/gw2/v1/items/csv", get(items::all_info::csv))
    .route("/gw2/v1/items/g_csv", get(items::all_info::g_csv))
    .route("/gw2/v1/items/json/{sorting}", get(items::all_info::json_sorted))
    .route("/gw2/v1/items/keys", get(items::all_info::key))
    .route("/gw2/v1/item_data/json", get(items::item_data::json))
    .route("/gw2/v1/item_data/keys", get(items::item_data::key))
    // misc items are very low priority so delayed until someone screams
    // .route("/gw2/v1/misc/raid/rewards", get(items::item_data::key))
    // .route("/gw2/v1/misc/raid/rewards/keys", get(items::item_data::key))
    // .route("/gw2/v1/misc/festival", get(items::item_data::key))
    // .route("/gw2/v1/misc/festival/keys", get(items::item_data::key))
    // reciepes v1 has been depreciated for ages but never removed
    // v2 has some slight customisations on the csv
    .route("/gw2/v2/recipes", get(recipes::json))
    .route("/gw2/v2/recipes/json", get(recipes::json))
    .route("/gw2/v2/recipes/csv", get(recipes::csv))
    // skins
    .route("/gw2/v1/skins/json", get(skins::json))
    .route("/gw2/v1/skins/keys", get(skins::key))
    // status, as long as this returns thins are "alive"
    .route("/gw2/v1/status", get(status::status))
    // pass this in for everythign to us
    .with_state(db)
    .with_state(config)
    .layer(ServiceBuilder::new().layer(cors))
}
