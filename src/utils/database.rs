use crate::{
  get_env,
  utils::database_tables::{Tables, get_tables},
};
use chrono::{DateTime, SecondsFormat, Utc};
use futures::{Stream, stream::StreamExt};
use mongodb::{
  Client, Collection, Database, IndexModel, bson,
  bson::{Bson, Document, doc},
  options::{ClientOptions, IndexOptions, UpdateOneModel, WriteModel},
};
use serde::{Deserialize, Serialize, de::DeserializeOwned};
use std::{error::Error, fmt::Debug};
use struct_field_names_as_array::FieldNamesAsSlice;
use trpl::ReceiverStream;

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

#[derive(Debug)]
pub struct TableDetails {
  pub index: String,
  pub table: String,
  pub indexes: Vec<String>,
}

pub trait GetID {
  fn get_index_value(&self) -> GetIDTypes;
  fn get_table_details() -> TableDetails;
  fn new() -> Self;
}

// thanks to https://users.rust-lang.org/t/is-there-a-way-to-combine-generic-trait-bounds/49233/2
pub trait GetIDFull: GetID + DeserializeOwned + Serialize + Send + Sync + Debug + Clone + FieldNamesAsSlice {}
impl<T: GetID + DeserializeOwned + Serialize + Send + Sync + Debug + Clone + FieldNamesAsSlice> GetIDFull for T {}

#[derive(Clone, Debug)]
pub struct DB {
  pub db: Database,
  pub client: Client,
}

async fn get_tables_sub2<T: GetIDFull>(_: &T, db: &Database) {
  let details = T::get_table_details();
  let table = details.table.to_owned();

  let db_tmp = db.collection::<T>(&table);

  for index in &details.indexes {
    let options = IndexOptions::builder().name(format!("{}_1", index.to_owned())).build();
    let builder = IndexModel::builder().keys(doc! {format!("{}", &index): 1}).options(options).build();
    match db_tmp.create_index(builder).await {
      Ok(_) => {}
      Err(e) => {
        dbg!(e);
      }
    };
  }
}

impl DB {
  pub async fn new() -> Result<Self, Box<dyn Error>> {
    let config = get_env();

    let connection = format!("mongodb+srv://{}:{}@{}/admin?ssl=false", config.db.user, config.db.pass, config.db.location);
    let mut opts = ClientOptions::parse(connection).await?;
    opts.app_name = Some(String::from("Dw2"));
    let client = Client::with_options(opts)?;

    let db = client.database(&config.db.database);

    // clunky I know
    for table in get_tables() {
      match &table {
        Tables::Build(x) => get_tables_sub2(x, &db).await,
        Tables::GemPriceCoins(x) => get_tables_sub2(x, &db).await,
        Tables::GemPriceGems(x) => get_tables_sub2(x, &db).await,
        Tables::GemStoreCatalog(x) => get_tables_sub2(x, &db).await,
        Tables::GemStoreCategories(x) => get_tables_sub2(x, &db).await,
        Tables::GemStoreIndex(x) => get_tables_sub2(x, &db).await,
        Tables::Currency(x) => get_tables_sub2(x, &db).await,
        Tables::Achievement(x) => get_tables_sub2(x, &db).await,
        Tables::Skin(x) => get_tables_sub2(x, &db).await,
        Tables::ItemStat(x) => get_tables_sub2(x, &db).await,
        Tables::Item(x) => get_tables_sub2(x, &db).await,
        Tables::Recipe(x) => get_tables_sub2(x, &db).await,
        Tables::AllInfo(x) => get_tables_sub2(x, &db).await,
        Tables::AllInfoLocale(x) => get_tables_sub2(x, &db).await,
        Tables::AllInfoRecipe(x) => get_tables_sub2(x, &db).await,
        Tables::AllInfoStats(x) => get_tables_sub2(x, &db).await,
        Tables::MarketMinute(x) => get_tables_sub2(x, &db).await,
        Tables::MarketHour(x) => get_tables_sub2(x, &db).await,
        Tables::MarketDay(x) => get_tables_sub2(x, &db).await,
        Tables::MarketTotal(x) => get_tables_sub2(x, &db).await,
      };
    }
    println!("Indexes built.");

    Ok(Self {
      db,
      client,
    })
  }

  pub async fn down(self) {
    self.client.shutdown().await;
  }

  pub async fn get_item<T: GetIDFull>(&self, filter: Document) -> Option<T> {
    let details = T::get_table_details();
    let collection: Collection<T> = self.db.collection(&details.table);

    collection.find_one(filter).await.unwrap_or_else(|e| {
      dbg!(e);
      None
    })
  }

  /// Testing if items are correct when pulling them from teh DB
  pub async fn get_items_test<T: GetIDFull>(&self, filter: Document) -> Vec<T> {
    let details = T::get_table_details();
    let collection: Collection<Document> = self.db.collection(&details.table);

    match collection.find(filter.clone()).await {
      Ok(mut cursor) => {
        let mut result = vec![];
        while let Some(doc) = cursor.next().await {
          match doc.clone() {
            Ok(a) => match bson::from_document::<T>(a.clone()) {
              Ok(a) => {
                result.push(a);
              }
              Err(e) => {
                dbg!(e);
                dbg!(&a);
                dbg!(&details);
                dbg!(&filter);
                std::process::exit(0);
              }
            },
            Err(e) => {
              dbg!(e);
              dbg!(&doc);
              dbg!(&details);
              dbg!(&filter);
              std::process::exit(0);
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

  pub async fn get_items<T: GetIDFull>(&self, filter: Document) -> Vec<T> {
    let details = T::get_table_details();
    let collection: Collection<T> = self.db.collection(&details.table);

    match collection.find(filter).await {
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

  pub async fn get_items_doc<T: GetIDFull>(&self, query: &GetItemsDoc) -> Vec<Document> {
    let details = T::get_table_details();
    let collection: Collection<Document> = self.db.collection(&details.table);

    match collection
      .find(query.filter.clone())
      .projection(query.projection.clone())
      .sort(query.sort.clone())
      .limit(query.limit)
      .await
    {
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

  pub async fn get_items_doc_stream<T: GetIDFull>(db: DB, query: GetItemsDoc) -> impl Stream<Item = Document> {
    let (tx, rx) = trpl::channel();
    let details = T::get_table_details();
    let collection: Collection<Document> = db.db.collection(&details.table);

    match collection
      .find(query.filter.clone())
      .projection(query.projection.clone())
      .sort(query.sort.clone())
      .limit(query.limit)
      .await
    {
      Ok(mut cursor) => {
        while let Some(doc) = cursor.next().await {
          match doc {
            Ok(a) => {
              match tx.send(a) {
                Ok(_e) => {
                  // dbg!(_e);
                }
                Err(e) => {
                  dbg!(e);
                }
              };
            }
            Err(e) => {
              dbg!(e);
            }
          }
        }
      }
      Err(e) => {
        dbg!(e);
      }
    }

    ReceiverStream::new(rx)
  }

  pub fn prepare_update<T: GetIDFull>(&self, items: &Vec<T>, set_on_insert: Option<&Document>, last_update: bool) -> Vec<WriteModel> {
    let details = T::get_table_details();
    let collection: Collection<T> = self.db.collection(&details.table);

    let mut bulk_items = Vec::new();
    let now: DateTime<Utc> = Utc::now();
    for item in items {
      let item_index = item.get_index_value();

      let mut data = bson::to_document(item).unwrap_or_default();
      if last_update {
        data.insert("lastUpdate", now.to_rfc3339_opts(SecondsFormat::Millis, true));
      }

      let mut update = Document::new();
      if let Some(x) = set_on_insert {
        update.insert("$setOnInsert", x);

        // got to ensure any of the keys here aren't in the set object
        for (key, _) in x {
          if data.contains_key(key) {
            data.remove(key);
          }
        }
      }
      update.insert("$set", data);

      let tmp = UpdateOneModel::builder()
        .namespace(collection.namespace())
        .filter(doc! {format!("{}", &details.index): &item_index})
        .update(update)
        .upsert(true)
        .build();

      bulk_items.push(WriteModel::UpdateOne(tmp));
    }

    bulk_items
  }

  pub async fn set_item_bulk<T: GetIDFull>(
    &self, items: &Vec<T>, ordered: bool, set_on_insert: Option<&Document>, last_update: bool,
  ) -> Result<(), Box<dyn Error>> {
    let bulk_items = self.prepare_update(items, set_on_insert, last_update);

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

  pub async fn set_item_bulk_prepared(&self, bulk_items: Vec<WriteModel>, ordered: bool) -> Result<(), Box<dyn Error>> {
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

  pub async fn delete_bulk<T: GetIDFull>(&self, filter: Document) {
    let details = T::get_table_details();
    let collection: Collection<T> = self.db.collection(&details.table);

    match collection.delete_many(filter).await {
      Ok(_x) => {
        // dbg!(_x);
      }
      Err(e) => {
        dbg!(e);
      }
    }
  }
}

#[derive(Serialize, Deserialize, Debug, Default, Clone)]
pub struct GetItemsDoc {
  pub filter: Document,
  pub projection: Document,
  pub sort: Document,
  pub beautify: bool,
  pub fields: String,
  pub limit: i64,
}
