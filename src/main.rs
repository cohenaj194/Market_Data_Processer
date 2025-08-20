pub mod utils;
use crate::utils::proxy::Proxy;
use serde::{Deserialize, Serialize};

#[derive(Debug, Deserialize, Serialize)]
struct Build {
  id: u32,
}

#[tokio::main]
async fn main() {
  println!("Hello, world!");

  let proxy = Proxy::new("testing").await;
  dbg!(proxy.get::<Build>("https://api.guildwars2.com/v2/build").await);
  dbg!(proxy.get::<Vec<String>>("https://api.guildwars2.com/v2/quaggans").await);
}
