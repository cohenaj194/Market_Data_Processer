use crate::{
  doc,
  utils::{
    database::DB,
    database_tables::{Recipe, RecipesIngredients},
    endpoint_res::{QueryDefaults, QueryPermitted, doc_to_csv, json_sub, query_sorter},
  },
};
use axum::{
  extract::{Query, State},
  http::{StatusCode, Uri, header},
  response::IntoResponse,
};
use axum_streams::StreamBodyAs;
use futures::{Stream, StreamExt};
use mongodb::{bson, bson::Document};
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use trpl::ReceiverStream;

fn get_details() -> (QueryDefaults, QueryPermitted) {
  (
    QueryDefaults {
      fields: [
        "id",
        "chat_link",
        "disciplines",
        "firstAdded",
        "flags",
        "ingredients",
        "min_rating",
        "output_item_count",
        "output_item_id",
        "time_to_craft_ms",
        "type",
        "lastUpdate",
      ]
      .join(","),
      find: doc! {"id": {"$gte":0}},
      sort: doc! {"id": 1},
    },
    QueryPermitted {
      beautify: true,
      fields: true,
      project: true,
      filter: true,
      ids: true,
      item_id: false,
      start: false,
      end: false,
    },
  )
}

pub async fn json(State(db): State<DB>, Query(params): Query<HashMap<String, String>>) -> Result<impl IntoResponse, (StatusCode, String)> {
  let (defaults, permitted) = get_details();
  json_sub::<Recipe>(db, params, defaults, permitted).await
}

pub async fn csv(State(db): State<DB>, Query(params): Query<HashMap<String, String>>, uri: Uri) -> Result<impl IntoResponse, (StatusCode, String)> {
  let (defaults, permitted) = get_details();

  let mut query = query_sorter(&params, &defaults, &permitted);

  query.fields = [
    "id",
    "createdBy",
    "output",
    "outputQuantity",
    "lastUpdate",
    "item_1_id",
    "item_1_quantity",
    "item_2_id",
    "item_2_quantity",
    "item_3_id",
    "item_3_quantity",
    "item_4_id",
    "item_4_quantity",
    "item_5_id",
    "item_5_quantity",
  ]
  .join(",");

  let stream = DB::get_items_doc_stream::<Recipe>(db.clone(), query.clone()).await;

  // have to clatten the ducuments
  let flattened = flatten_recipe_docs(stream).await;

  let csv = doc_to_csv(flattened, query.fields.clone()).await;

  let path = uri.path();
  let filename = path.replace('/', "_").replace("_csv", ".csv");
  let content_disposition = format!("attachment; filename=api-datawars2-ie{filename}");
  let h = [(header::CONTENT_TYPE, "text/csv; charset=utf-8".to_string()), (header::CONTENT_DISPOSITION, content_disposition)];

  Ok((h, StreamBodyAs::text(csv)))
}

#[derive(Serialize, Deserialize, Debug, Default, Clone)]
#[serde(default)]
struct RecipeCSV {
  id: i64,
  #[serde(rename = "createdBy")]
  created_by: String,
  output: i64,
  // can be decimal due to mystic forge recipes
  #[serde(rename = "outputQuantity")]
  output_quantity: f64,
  #[serde(rename = "lastUpdate")]
  last_update: String,

  item_1_id: String,
  item_1_quantity: String,
  item_2_id: String,
  item_2_quantity: String,
  item_3_id: String,
  item_3_quantity: String,
  item_4_id: String,
  item_4_quantity: String,
  item_5_id: String,
  item_5_quantity: String,
}

fn process_ingredients(flattened: &mut RecipeCSV, ingredient: &RecipesIngredients, row: usize) {
  match row {
    0 => {
      flattened.item_1_id = ingredient.item_id.to_string();
      flattened.item_1_quantity = ingredient.count.to_string();
    }
    1 => {
      flattened.item_2_id = ingredient.item_id.to_string();
      flattened.item_2_quantity = ingredient.count.to_string();
    }
    2 => {
      flattened.item_3_id = ingredient.item_id.to_string();
      flattened.item_3_quantity = ingredient.count.to_string();
    }
    3 => {
      flattened.item_4_id = ingredient.item_id.to_string();
      flattened.item_4_quantity = ingredient.count.to_string();
    }
    4 => {
      flattened.item_5_id = ingredient.item_id.to_string();
      flattened.item_5_quantity = ingredient.count.to_string();
    }
    _ => {}
  }
}

async fn flatten_recipe_docs(mut documents: impl Stream<Item = Document> + Unpin) -> impl Stream<Item = Document> {
  let (tx, rx) = trpl::channel();

  while let Some(x) = documents.next().await {
    let recipe: Recipe = bson::from_document(x).unwrap();

    let mut recipe_flattened = RecipeCSV {
      id: recipe.id,
      created_by: recipe.disciplines.join(","),
      output: recipe.output_item_id,
      output_quantity: recipe.output_item_count,
      last_update: recipe.last_update.unwrap_or_default(),
      ..Default::default()
    };

    for (i, row) in recipe.ingredients.iter().enumerate() {
      process_ingredients(&mut recipe_flattened, row, i);
    }

    if let Ok(y) = bson::to_document(&recipe_flattened) {
      match tx.send(y) {
        Ok(_e) => {
          // dbg!(_e);
        }
        Err(e) => {
          dbg!(e);
        }
      };
    }
  }

  ReceiverStream::new(rx)
}
