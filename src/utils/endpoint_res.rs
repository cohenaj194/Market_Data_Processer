use crate::utils::database::{DB, GetIDFull, GetItemsDoc};
use axum::{
  http::{
    StatusCode, Uri,
    header::{self},
  },
  response::IntoResponse,
};
use axum_extra::response::ErasedJson;
use axum_streams::StreamBodyAs;
use chrono::{DateTime, SecondsFormat, Utc};
use futures::{Stream, StreamExt};
use mongodb::bson::{Document, doc};
use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::collections::HashMap;
use trpl::ReceiverStream;

#[derive(Serialize, Deserialize, Debug, Default, Clone)]
pub struct QueryPermitted {
  pub beautify: bool,
  pub fields: bool,
  pub project: bool,
  pub filter: bool,
  pub ids: bool,
  pub item_id: bool,
  pub start: bool,
  pub end: bool,
}

#[derive(Serialize, Deserialize, Debug, Default, Clone)]
pub struct QueryDefaults {
  pub fields: String,
  pub find: Document,
  pub sort: Document,
}

fn filter_sorter(filter: &str) -> Option<Document> {
  if filter.len() < 3 {
    return None;
  }

  if !filter.contains(":") {
    return None;
  }

  let mut result = Document::new();
  let mut modified = false;
  for section in filter.split(',') {
    if section.len() < 3 {
      continue;
    }
    if !section.contains(":") {
      continue;
    }

    let mut sections = vec![];
    for tmp in section.split(':') {
      sections.push(tmp.to_owned());
    }
    if sections.len() < 2 {
      continue;
    }
    let field = sections[0].to_owned();
    let search_term = sections[1].to_owned();
    let value = sections.get(2);

    let lowercase = search_term.to_ascii_lowercase();
    match lowercase.as_str() {
      "true" => {
        result.insert(field.to_owned(), true);
        modified = true;
      }
      "false" => {
        result.insert(field.to_owned(), false);
        modified = true;
      }
      "gt" | "gte" | "lt" | "lte" | "eq" | "ne" => {
        if let Some(x) = value
          && let Ok(y) = x.parse::<i64>()
        {
          let mut tmp = Document::new();
          tmp.insert(format!("${}", &lowercase), y);
          result.insert(field.to_owned(), tmp);
          modified = true;
        }
      }

      "in" | "nin" => {
        if let Some(x) = value {
          let mut split_tmp = vec![];
          for tmp in x.split('.') {
            split_tmp.push(tmp.to_owned());
          }

          if !split_tmp.is_empty() {
            let mut tmp = Document::new();
            tmp.insert(format!("${}", &lowercase), split_tmp);
            result.insert(field.to_owned(), tmp);
            modified = true;
          }
        }
      }
      "cts" => {
        if let Some(x) = value {
          let mut tmp = Document::new();
          tmp.insert("$regex", x.to_owned());
          tmp.insert("$options", "ix");
          result.insert(field.to_owned(), tmp);
          modified = true;
        }
      }
      &_ => {
        result.insert(field.to_owned(), search_term.to_owned());
        modified = true;
      }
    }
  }

  if modified { Some(result) } else { None }
}

pub fn query_sorter(params: &HashMap<String, String>, defaults: &QueryDefaults, permitted: &QueryPermitted) -> GetItemsDoc {
  let mut filter_and = vec![];

  let mut result = GetItemsDoc {
    beautify: false,
    filter: doc! {},
    projection: doc! {"_id": 0},
    limit: 0,
    fields: defaults.fields.clone(),
    sort: defaults.sort.to_owned(),
  };

  if let Some(x) = params.get("limit")
    && let Ok(y) = x.parse()
  {
    result.limit = y;
  }

  if permitted.beautify {
    result.beautify = match params.get("beautify") {
      None => true,
      Some(x) => {
        // if the flag is min we dont want to beautify
        x != "min"
      }
    };
  }

  if permitted.project {
    let mut projection = Document::new();
    // dont want these to be leaking through
    projection.insert("_id", 0);

    let fields = match params.get("fields") {
      None => defaults.fields.as_str(),
      Some(x) => {
        result.fields = x.clone();
        x
      }
    };

    for field in fields.split(',') {
      if field.is_empty() {
        continue;
      }
      projection.insert(field, 1);
    }
    result.projection = projection;
  }

  if permitted.ids
    && let Some(x) = params.get("ids")
  {
    let mut ids = vec![];
    for id in x.split(',') {
      let trimmed = id.trim();
      if let Ok(y) = trimmed.parse::<i64>() {
        ids.push(doc! {"id": y});
      }
    }

    if !ids.is_empty() {
      let id_query = doc! {"$or": ids};
      filter_and.push(id_query);
    }
  }

  if permitted.item_id
    && let Some(x) = params.get("itemID")
  {
    let mut ids = vec![];
    for id in x.split(',') {
      if let Ok(y) = id.parse::<i64>() {
        ids.push(doc! {"itemID": y});
      }
    }

    if !ids.is_empty() {
      let id_query = doc! {"$or": ids};
      filter_and.push(id_query);
    }
  }

  if permitted.start
    && let Some(x) = params.get("start")
  {
    let mut tmp_x = x.clone();
    if x.len() == 10 {
      tmp_x = format!("{x}T00:00:01Z")
    }
    let date = tmp_x
      .parse::<DateTime<Utc>>()
      .unwrap_or_else(|e| {
        dbg!(e);
        Utc::now()
      })
      .to_rfc3339_opts(SecondsFormat::Secs, true);

    filter_and.push(doc! {"date": {"$gte": date}});
  }

  if permitted.end
    && let Some(x) = params.get("end")
  {
    let mut tmp_x = x.clone();
    if x.len() == 10 {
      tmp_x = format!("{x}T00:00:01Z")
    }
    let date = tmp_x
      .parse::<DateTime<Utc>>()
      .unwrap_or_else(|e| {
        dbg!(e);
        Utc::now()
      })
      .to_rfc3339_opts(SecondsFormat::Secs, true);

    filter_and.push(doc! {"date": {"$lte": date}});
  }

  if permitted.filter {
    if filter_and.is_empty() {
      if let Some(x) = params.get("filter") {
        if let Some(y) = filter_sorter(x) {
          result.filter = y;
        }
      } else {
        result.filter = defaults.find.to_owned();
      }
    } else {
      if let Some(x) = params.get("filter")
        && let Some(y) = filter_sorter(x)
      {
        filter_and.push(y);
      }

      result.filter = doc! {"$and": filter_and};
    }
  }

  result
}

pub async fn json_sub<T: GetIDFull + 'static>(
  db: DB, params: HashMap<String, String>, defaults: QueryDefaults, permitted: QueryPermitted,
) -> Result<impl IntoResponse, (StatusCode, String)> {
  let query = query_sorter(&params, &defaults, &permitted);
  Ok(StreamBodyAs::json_array(DB::get_items_doc_stream::<T>(db.clone(), query).await))
}

pub async fn csv_sub<T: GetIDFull + 'static>(
  db: DB, params: HashMap<String, String>, uri: Uri, defaults: QueryDefaults, permitted: QueryPermitted,
) -> Result<impl IntoResponse, (StatusCode, String)> {
  let query = query_sorter(&params, &defaults, &permitted);

  let stream = DB::get_items_doc_stream::<T>(db.clone(), query.clone()).await;
  let csv = doc_to_csv(stream, query.fields.clone()).await;

  let path = uri.path();
  let filename = path.replace('/', "_").replace("_csv", ".csv");
  let content_disposition = format!("attachment; filename=api-datawars2-ie{filename}");
  let h = [(header::CONTENT_TYPE, "text/csv; charset=utf-8".to_string()), (header::CONTENT_DISPOSITION, content_disposition)];

  Ok((h, StreamBodyAs::text(csv)))
}

pub async fn doc_to_csv(mut documents: impl Stream<Item = Document> + Unpin, fields: String) -> impl Stream<Item = String> {
  let (tx, rx) = trpl::channel();

  // the header
  match tx.send(format!("{}\n", fields.clone())) {
    Ok(_e) => {
      // dbg!(_e);
    }
    Err(e) => {
      dbg!(e);
    }
  };

  let mut headers = vec![];
  for header in fields.split(',') {
    headers.push(header.to_string());
  }

  while let Some(x) = documents.next().await {
    let mut row = String::new();

    if let Ok(Value::Object(values)) = serde_json::to_value(&x) {
      // iterate through each value
      let mut first = true;
      for header in &headers {
        if first {
          // for the next time
          first = false;
        } else {
          row.push(',');
        }

        if let Some(value) = values.get(header) {
          let entry = match value {
            Value::Null => String::from(""),
            Value::Bool(x) => {
              format!("{x}")
            }
            Value::Number(x) => {
              format!("{x}")
            }
            Value::String(x) => x.to_owned(),
            Value::Array(_) => String::from(""),
            Value::Object(_) => String::from(""),
          };

          let entry = match (entry.contains(","), entry.contains('"')) {
            (false, false) => entry,
            (_, _) => {
              let mut tmp = String::from('"');
              for c in entry.chars() {
                if c == '"' {
                  // as per the spec all double quotes mut be prepended
                  tmp.push('"');
                }
                tmp.push(c);
              }
              // close it out with another double quote to make teh line quoted
              tmp.push('"');
              tmp
            }
          };

          // may need to do some validation of the text to ensure that its not needing any quiotes

          row.push_str(entry.as_str());
        }
      }
      row.push('\n');
      // finish up with a new line
      match tx.send(row) {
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

pub fn key_sub<T: GetIDFull>() -> Result<impl IntoResponse, (StatusCode, String)> {
  let mut result = vec![];
  for item in T::FIELD_NAMES_AS_SLICE {
    if item != &"_id" {
      // strip the leading _ which was added to allow for fields with leading numbers
      let tmp = match item.strip_prefix('_') {
        None => item,
        Some(x) => x,
      };
      result.push(tmp.to_string());
    }
  }
  result.sort();
  Ok(ErasedJson::pretty(result))
}
