
// stuff for the database only
pub use mongodb_cwal::{ doc, oid };
pub use mongodb_cwal::coll::options::{ WriteModel };

pub use mongodb_git::bson::document::Document;
pub use mongodb_git::options::FindOptions;
pub use mongodb_git;


// postgres
use tokio_postgres::{NoTls};
use tokio;

// for using dot env file
extern crate dotenv;
use dotenv::dotenv;
use std::env;

// misc
use async_trait::async_trait;
use serde::de::DeserializeOwned;
use std::fmt::Debug;

use std::error::Error;
use futures::StreamExt;
//type Result<T> = std::result::Result<T, Box<dyn Error>>;


pub async fn db_postgres () -> Result<tokio_postgres::Client, tokio_postgres::Error> {
    let database = env::var("POSTGRES_DB").expect("POSTGRES_DB not set in .env");
    let location = env::var("db_host").expect("db_host not set in .env");
    let port = env::var("db_port").expect("db_port not set in .env");
    let user = env::var("POSTGRES_USER").expect("POSTGRES_USER not set in .env");
    let pass = env::var("POSTGRES_PASSWORD").expect("POSTGRES_PASSWORD not set in .env");
    let url = format!("postgresql://{}:{}@{}:{}/{}", user, pass, location, port, database);

    let (client, connection) = tokio_postgres::connect(&url, NoTls).await?;

    // The connection object performs the actual communication with the database,
    // so spawn it off to run on its own.
    tokio::spawn(async move {
        if let Err(e) = connection.await {
            eprintln!("connection error: {}", e);
        }
    });

    Ok(client)
}


// this is for uploading only
#[derive(Clone, Debug)]
pub struct Cwal {
    db: mongodb_cwal::db::Database,
    database: String,
    client: mongodb_cwal::Client
}

impl Cwal {
    pub fn new() -> Result<Self, Box<dyn Error>> {
        use mongodb_cwal::{Client, ThreadedClient};

        dotenv().ok();

        let database = env::var("db").expect("db not set in .env");
        let location = env::var("dbLocation").expect("dbLocation not set in .env");
        let user = env::var("dbUser").expect("dbUser not set in .env");
        let pass = env::var("dbPass").expect("dbPass not set in .env");
        let url = format!("mongodb+srv://{}:{}@{}/admin?ssl=false", user, pass, location);


        // Get a handle to the deployment.
        let client = Client::with_uri(&url).expect("Failed to initialize client.");
        let db = client.db(&database);

        Ok(Self{ db, client, database })
    }

    pub fn set_items_bulk(&self, collection: &str, items: Vec<WriteModel>, ordered: bool ) -> Result<(), Box<dyn Error>> {
        use mongodb_cwal::db::ThreadedDatabase;

        self.db.collection(collection).bulk_write(items, ordered);
        Ok(())
    }
}

#[async_trait]
pub trait DB {
    type Document;
    type FindOptions;
    type UpdateOptions;


    async fn new () -> Result<Self, Box<dyn Error>> where Self: Sized;

    async fn get_items<T: DeserializeOwned + Debug + std::marker::Send >(&self, collection: &str, filter: Self::Document, find_options: Option<Self::FindOptions>) -> Result<Vec<T>, Box<dyn Error>>;

}

#[derive(Clone, Debug)]
pub struct Git {
    db: mongodb_git::Database,
    database: String,
    client: mongodb_git::Client
}

#[async_trait]
impl DB for Git {
    type Document = mongodb_git::bson::document::Document;
    type FindOptions = mongodb_git::options::FindOptions;
    type UpdateOptions = mongodb_git::options::UpdateOptions;

    async fn new() -> std::result::Result<Self, Box<dyn Error>> {
        dotenv().ok();

        let database = env::var("db").expect("db not set in .env");
        let location = env::var("dbLocation").expect("dbLocation not set in .env");
        let user = env::var("dbUser").expect("dbUser not set in .env");
        let pass = env::var("dbPass").expect("dbPass not set in .env");
        let url = format!("mongodb+srv://{}:{}@{}/admin?ssl=false", user, pass, location);


        let mut client_options = mongodb_git::options::ClientOptions::parse_with_resolver_config(&url, mongodb_git::options::ResolverConfig::cloudflare(), ).await?;

        // Manually set an option.
        client_options.app_name = Some("mongodb_rust_comparison".to_string());

        // Get a handle to the deployment.
        let client = mongodb_git::Client::with_options(client_options)?;
        let db = client.database(&database);

        Ok(Self{ db, client, database })
    }

    async fn get_items<T: DeserializeOwned + Debug + std::marker::Send>(&self, collection: &str, filter: Self::Document, find_options: Option<Self::FindOptions>) -> Result<Vec<T>, Box<dyn Error>> {
        let mut cursor = self.db.collection(collection).find(filter, find_options).await?;

        let mut result:Vec<T> = Vec::new();
        while let Some(doc) = cursor.next().await {
            //println!("{:?}", &doc);
            match doc {
                Ok(doc_resolved)  => {
                    match mongodb_git::bson::from_bson::<T>(doc_resolved.into()) {
                        Ok(document)  => {
                            result.push(document)
                        },
                        Err(_) => {},
                    };
                },
                Err(_) => {},
            }
        }

        Ok(result)

    }
}