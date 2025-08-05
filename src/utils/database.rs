use dotenv::dotenv;
use futures::stream::StreamExt;
use mongodb::bson::{Bson, Document, doc};
use mongodb::options::{ClientOptions, UpdateOneModel};
use mongodb::{bson, Client, Collection, Database};
use serde::Serialize;
use serde::de::DeserializeOwned;
use std::env;
use std::error::Error;
use std::fmt::Debug;
use chrono::{DateTime, SecondsFormat, Utc};

#[derive(Debug, Hash, Eq, PartialEq, Clone)]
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

pub struct TableDetails {
    pub index: String,
    pub index_value: GetIDTypes,
    pub table: String,
}

pub trait GetID {
  fn get_table_details(&self) -> TableDetails;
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

  pub async fn get_item<T: GetIDFull>(&self, filter: Document) -> Option<T> {
      let tmp = T::new();
      let details = tmp.get_table_details();
    let collection: Collection<T> = self.db.collection(&details.table);

      collection.find_one(filter).await.unwrap_or_else(|e| {
          dbg!(e);
          None
      })
  }

  pub async fn get_items<T: GetIDFull>(&self, filter: Document, projection: &Vec<String>) -> Vec<T> {
      let tmp = T::new();
      let details = tmp.get_table_details();
    let collection: Collection<T> = self.db.collection(&details.table);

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
    &self, items: &Vec<T>, ordered: bool, set_on_insert: Option<&Document>, last_update: bool,
  ) -> Result<(), Box<dyn Error>> {
      let tmp = T::new();
      let details = tmp.get_table_details();
    let collection: Collection<T> = self.db.collection(&details.table);

    let mut bulk_items = Vec::new();
      let now: DateTime<Utc> = Utc::now();
    for item in items {
      let details = item.get_table_details();

        let mut data = bson::to_document(item).unwrap_or_default();
        if last_update {
            data.insert("lastUpdate", now.to_rfc3339_opts(SecondsFormat::Millis, true));
        }

        let mut update = Document::new();
        if let Some(x) = set_on_insert {
            update.insert("$setOnInsert", x);

            // got to ensure any of the keys here arent in the set object
            for (key, _) in x {
                if data.contains_key(key) {
                    data.remove(key);
                }
            }
        }
        update.insert("$set", data);

        let tmp = UpdateOneModel::builder()
            .namespace(collection.namespace())
            .filter(doc! {format!("{}", &details.index): &details.index_value})
            .update(update)
            .upsert(true)
            .build();

        bulk_items.push(tmp);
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
