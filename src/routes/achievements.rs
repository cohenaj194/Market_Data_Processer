

pub mod achievements {
    use axum::extract::State;
    use crate::utils::database::DB;
    use axum::{Json};
    use axum::http::StatusCode;
    use mongodb::bson::Document;
    use crate::utils::database_tables::Achievement;
    use crate::utils::database::GetID;
    use crate::doc;

   pub  async fn json(State(db): State<DB>) -> Result<Json<Vec<Document>>, (StatusCode, String)> {
       let result = db.get_items_doc::<Achievement>(doc!{}).await;
       Ok(Json(result))
    }

}