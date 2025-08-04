use dotenv::dotenv;
use futures::stream::StreamExt;
use mongodb::bson::{Bson, Document, doc};
use mongodb::options::ClientOptions;
use mongodb::{Client, Collection, Database};
use serde::Serialize;
use serde::de::DeserializeOwned;
use std::env;
use std::error::Error;
use std::fmt::Debug;

#[derive(Debug, Hash, Eq, PartialEq)]
pub enum GetIDTypes {
  S(String),
  I(i64),
}
impl From<GetIDTypes> for Bson {
  fn from(value: GetIDTypes) -> Self {
    match value {
      GetIDTypes::S(x) => Bson::from(x),
      GetIDTypes::I(x) => Bson::from(x),
    }
  }
}

pub trait GetID {
  fn get_id(&self) -> (String, GetIDTypes);
    fn new() -> Self;
}

// thanks to https://users.rust-lang.org/t/is-there-a-way-to-combine-generic-trait-bounds/49233/2
pub trait GetIDFull: GetID + DeserializeOwned + Serialize + Send + Sync + Debug {}
impl<T: GetID + DeserializeOwned + Serialize + Send + Sync + Debug> GetIDFull for T {}

#[derive(Clone, Debug)]
pub struct DB {
  pub db: Database,
  pub client: Client,
}

impl DB {
  pub async fn new() -> Result<Self, Box<dyn Error>> {
    dotenv().ok();

    let database = env::var("DB_TEST").expect("DB not set in .env");
    let location = env::var("DB_LOCATION").expect("DB_LOCATION not set in .env");
    let user = env::var("DB_USER").expect("DB_USER not set in .env");
    let pass = env::var("DB_PASS").expect("DB_PASS not set in .env");

    let mut opts = ClientOptions::parse(format!("mongodb+srv://{user}:{pass}@{location}/admin?ssl=false")).await?;
    opts.app_name = Some(String::from("Dw2"));
    let client = Client::with_options(opts)?;

    let db = client.database(&database);
    Ok(Self {
      db,
      client,
    })
  }

  pub async fn down(self) {
    self.client.shutdown().await;
  }

  pub async fn get_item<T: GetIDFull>(&self, collection: &str, filter: Document) -> Option<T> {
    let collection: Collection<T> = self.db.collection(collection);

      collection.find_one(filter).await.unwrap_or_else(|e| {
          dbg!(e);
          None
      })
  }

  pub async fn get_items<T: GetIDFull>(&self, collection: &str, filter: Document, projection: &Vec<String>) -> Vec<T> {
    let collection: Collection<T> = self.db.collection(collection);

      let mut query = collection.find(filter);
      if !projection.is_empty() {
          let mut doc = Document::new();
          for field in projection {
              doc.insert(field.to_string(), 1);
          }
          query = query.projection(doc);
      }

    match query.await {
      Ok(mut cursor) => {
        let mut result = vec![];
        while let Some(doc) = cursor.next().await {
          match doc {
            Ok(a) => {
              result.push(a);
            }
            Err(e) => {
              dbg!(e);
            }
          }
        }

        result
      }
      Err(e) => {
        dbg!(e);
        vec![]
      }
    }
  }

  pub async fn set_item_bulk<T: GetIDFull>(
    &self, collection_str: &str, items: &Vec<T>, ordered: bool,
  ) -> Result<(), Box<dyn Error>> {
    let collection: Collection<T> = self.db.collection(collection_str);

    let mut bulk_items = Vec::new();
    for item in items {
      let (field, value) = item.get_id();

      match collection.replace_one_model(doc! {format!("{field}"): value}, item) {
        Ok(mut x) => {
          x.upsert = Some(true);
          bulk_items.push(x);
        }
        Err(e) => {
          dbg!(e);
        }
      }
    }

      if !bulk_items.is_empty() {
          match self.client.bulk_write(bulk_items).ordered(ordered).await {
              Ok(x) => {
                  dbg!(x);
              }
              Err(e) => {
                  dbg!(e);
              }
          }
      }

    Ok(())
  }
}
