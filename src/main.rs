pub mod utils;

use datawars2_api::utils::database::DB;

use axum::Router;
use axum::routing::get;

use serde::{Deserialize, Serialize};

use datawars2_api::routes::{achievements, items};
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
    .route("/gw2/v1/achievements/json", get(achievements::json))
    .route("/gw2/v1/achievements/key", get(achievements::key))
    .route("/gw2/v1/items/json", get(items::json))
    .route("/gw2/v1/items/csv", get(items::csv))
    .route("/gw2/v1/items/g_csv", get(items::g_csv))
    // pass this in for everythign to us
    .with_state(db)
    .with_state(config)
}
