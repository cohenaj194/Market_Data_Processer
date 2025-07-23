

use dotenv::dotenv;
use std::env;
use std::error::Error;
use std::fmt::Debug;
use mongodb::{Client, Collection, Database};
use mongodb::bson::{doc, Document};
use mongodb::options::{ClientOptions};
use serde::{Serialize};
use serde::de::DeserializeOwned;
use futures::stream::{StreamExt};

pub(crate) trait GetID{
    fn get_id(&self) -> (String, String);
}

#[derive(Clone, Debug)]
pub(crate) struct DB {
    pub(crate) db: Database,
    pub(crate) client: Client
}

impl DB {

    pub(crate) async fn new() -> Result<Self, Box<dyn Error>> {
        dotenv().ok();

        let database = env::var("db").expect("db not set in .env");
        let location = env::var("dbLocation").expect("dbLocation not set in .env");
        let user = env::var("dbUser").expect("dbUser not set in .env");
        let pass = env::var("dbPass").expect("dbPass not set in .env");

        let mut opts = ClientOptions::parse(format!("mongodb+srv://{user}:{pass}@{location}/admin?ssl=false")).await?;
        opts.app_name = Some(String::from("Database_Testing"));
        let client = Client::with_options(opts)?;

        let db = client.database(&database);
        Ok(Self{ db, client })
    }


    pub(crate) async fn get_item<T: GetID + DeserializeOwned + Serialize + Send + Sync>(&self, collection: &str, filter: Document) -> Option<T> {
        let collection: Collection<T> = self.db.collection(collection);

        match collection.find_one(filter).await {
            Ok(e) => {e}
            Err(e) => {
                dbg!(e);
                None
            }
        }
    }

    pub(crate) async fn get_items<T: GetID + DeserializeOwned + Serialize + Send + Sync>(&self, collection: &str, filter: Document) -> Vec<T> {

        let collection: Collection<T> = self.db.collection(collection);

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

    pub(crate) async fn set_item_bulk <T: GetID +  Serialize + Send + Sync>(&self, collection: &str, items: &Vec<T>, ordered: bool) -> Result<(), Box<dyn Error>> {
        let collection: Collection<T> = self.db.collection(collection);

        let mut bulk_items= Vec::new();
        for item in items {
            let (field, value) = item.get_id();
            bulk_items.push(collection.replace_one_model(doc!{format!("{field}"): value}, item).unwrap());
        }

        match self.client.bulk_write(bulk_items).ordered(ordered).await {
            Ok(_) => {}
            Err(e) => {dbg!(e);}
        }

        Ok(())
    }
}
