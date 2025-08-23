

pub mod achievements {
    use std::collections::HashMap;
    use axum::extract::{Query, State};
    use crate::utils::database::{GetItemsDoc, DB};
    use axum::http::StatusCode;
    use mongodb::bson::Document;
    use serde::{Deserialize, Serialize};
    use crate::utils::database_tables::Achievement;
    use crate::doc;
    use axum_extra::response::ErasedJson;
    use chrono::{DateTime, SecondsFormat, Utc};

    #[derive(Serialize, Deserialize, Debug, Default, Clone)]
    pub  struct QueryPermitted {
        pub beautify: bool,
        pub  fields: bool,
        pub  project: bool,
        pub  filter: bool,
        pub  ids: bool,
        pub   item_id: bool,
        pub  start: bool,
        pub  end: bool
    }
    #[derive(Serialize, Deserialize, Debug, Default, Clone)]
    pub  struct QueryDefaults{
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
                "TRUE" => {
                    result.insert(field.to_owned(), true);
                    modified = true;
                }
                "FALSE" => {
                    result.insert(field.to_owned(), false);
                    modified = true;
                }
                "gt" | "gte" | "lt" | "lte" | "eq" | "ne" => {
                    if let Some(x) = value {
                        if let Ok (y) = x.parse::<i64>(){
                            let mut tmp = Document::new();
                            tmp.insert(format!("${}", &lowercase),y );
                            result.insert(field.to_owned(), tmp);
                            modified = true;
                        }
                    }
                }

                "in" | "nin" => {
                    if let Some(x) = value {
                        let mut split_tmp = vec![];
                        for tmp  in  x.split('.') {
                            split_tmp.push(tmp.to_owned());
                        }

                        if !split_tmp.is_empty() {
                            let mut tmp = Document::new();
                            tmp.insert(format!("${}", &lowercase),split_tmp );
                            result.insert(field.to_owned(), tmp);
                            modified = true;
                        }
                    }
                }
                "cts" => {
                    if let Some(x) = value {
                        let mut tmp = Document::new();
                        tmp.insert("$regex",x.to_owned() );
                        tmp.insert("$options","ix" );
                        result.insert(field.to_owned(), tmp);
                        modified = true;
                    }
                }
                &_ => {
                    result.insert(field.to_owned(), search_term.to_owned());
                }
            }
        }

        if modified {
            Some(result)
        } else {
            None
        }
    }

    fn query_sorter (params: &HashMap<String, String>, defaults: &QueryDefaults, permitted: &QueryPermitted) -> GetItemsDoc{
        let mut filter_and = vec![];

        let mut result = GetItemsDoc {
            beautify: false,
            filter: doc!{},
            projection: doc!{"_id": 0},
            limit: 0,
            fields: defaults.fields.clone(),
            sort: defaults.sort.to_owned(),
        };

        if let Some(x) =  params.get("limit") {
            if let Ok(y) = x.parse(){
                result.limit = y;
            }
        }

        if permitted.beautify {
           result.beautify =  match params.get("beautify") {
                None => {
                    true
                }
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
                None => {
                    defaults.fields.as_str()
                }
                Some(x) => {
                    result.fields = x.clone();
                    x
                }
            };

            for field in fields.split(',') {
                projection.insert(field, 1);
            }
            result.projection = projection;
        }

        if permitted.ids {
            if let Some(x) = params.get("ids") {
                let mut ids = vec![];
                for id in  x.split(','){
                    if let Ok(y) =  id.parse::<i64>() {
                        ids.push(doc!{"id": y});
                    }
                }

                if !ids.is_empty() {
                    let id_query = doc!{"$or": ids};
                    filter_and.push(id_query);
                }
            }
        }

        if permitted.item_id {
            if let Some(x) = params.get("itemID") {
                let mut ids = vec![];
                for id in  x.split(','){
                    if let Ok(y) =  id.parse::<i64>() {
                        ids.push(doc!{"itemID": y});
                    }
                }

                if !ids.is_empty() {
                    let id_query = doc!{"$or": ids};
                    filter_and.push(id_query);
                }
            }
        }


        if permitted.start {
            if let Some(x) = params.get("start") {
                let date = x.parse::<DateTime<Utc>>().unwrap_or_else(|e| {
                    dbg!(e);
                    Utc::now()
                }).to_rfc3339_opts(SecondsFormat::Secs, true);

                filter_and.push(doc!{"date": {"$gte": date}});
            }
        }

        if permitted.end {
            if let Some(x) = params.get("end") {
                let date = x.parse::<DateTime<Utc>>().unwrap_or_else(|e| {
                    dbg!(e);
                    Utc::now()
                }).to_rfc3339_opts(SecondsFormat::Secs, true);

                filter_and.push(doc!{"date": {"$lte": date}});
            }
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
                if let Some(x) = params.get("filter") {
                    if let Some(y) = filter_sorter(x) {
                        filter_and.push(y);
                    }
                }

                result.filter = doc!{"$and": filter_and};
            }
        }

        result
    }


   pub  async fn json(
       State(db): State<DB>,
       Query(params): Query<HashMap<String, String>>,
   ) -> Result<ErasedJson, (StatusCode, String)> {
       let defaults = QueryDefaults {
           fields: "id,icon,name,description,requirement,locked_text,type,flags,tiers,prerequisites,rewards,bits,point_cap,firstAdded".to_string(),
           find: doc! {},
           sort: doc!{"id": 1},
       };
       let permitted = QueryPermitted {
           beautify: true,
           fields: true,
           project: true,
           filter: true,
           ids: true,
           item_id: false,
           start: false,
           end: false
       };

       let query = query_sorter(&params, &defaults, &permitted);

       let result = db.get_items_doc::<Achievement>(&query).await;

       if query.beautify {
           Ok(ErasedJson::pretty(result))
       } else {
           Ok(ErasedJson::new(result))
       }
   }
}