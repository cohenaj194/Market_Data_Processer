use chrono;
use chrono::{DateTime, SecondsFormat, Utc};
use datawars2_api::utils::database::{DB, GetID, GetIDTypes};
use datawars2_api::utils::proxy::Proxy;
use mongodb::bson::doc;
use serde::{Deserialize, Serialize};

#[derive(Serialize, Deserialize, Debug)]
pub struct GemPrice {
  iso: String,
  price: i64,
}
impl GetID for GemPrice {
  fn get_id(&self) -> (String, GetIDTypes) {
    (String::from("iso"), GetIDTypes::S(self.iso.to_string()))
  }
}

#[derive(Serialize, Deserialize, Debug)]
pub struct GemPriceResult {
    coins_per_gem: i64,
    quantity: i64,
}


#[tokio::main]
async fn main() {
  let proxy = Proxy::new("Dw2_Get-Gems").await;
    let db = match DB::new().await {
        Ok(x) => x,
        Err(e) => {
            dbg!(e);
            return;
        }
    };

    get_price_coins(&proxy, &db).await;
    get_price_gems(&proxy, &db).await;

  db.down().await;
}


async fn get_price_coins(proxy: &Proxy, db: &DB){
    let res = match proxy.get::<GemPriceResult>("https://api.guildwars2.com/v2/commerce/exchange/coins?quantity=1000000").await {
        None => {
            return;
        }
        Some(x) => x,
    };

    let now: DateTime<Utc> = Utc::now();
    let build_full = GemPrice {
        iso: now.to_rfc3339_opts(SecondsFormat::Millis, true),
        price: res.coins_per_gem,
    };
    match db.set_item_bulk("Gem_Price_Gold", &vec![build_full], false).await {
        Ok(e) => {
            dbg!(e);
        }
        Err(e) => {
            dbg!(e);
        }
    };
}


async fn get_price_gems(proxy: &Proxy, db: &DB){
    let res = match proxy.get::<GemPriceResult>("https://api.guildwars2.com/v2/commerce/exchange/gems?quantity=1000").await {
        None => {
            return;
        }
        Some(x) => x,
    };

    let now: DateTime<Utc> = Utc::now();
    let build_full = GemPrice {
        iso: now.to_rfc3339_opts(SecondsFormat::Millis, true),
        price: res.coins_per_gem,
    };
    match db.set_item_bulk("Gem_Price_Gem", &vec![build_full], false).await {
        Ok(e) => {
            dbg!(e);
        }
        Err(e) => {
            dbg!(e);
        }
    };
}
