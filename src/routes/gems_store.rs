use crate::doc;
use crate::utils::endpoint_res::key_sub;
use crate::utils::{
  database::DB,
  endpoint_res::{QueryDefaults, QueryPermitted, json_sub},
};
use axum::extract::{Query, State};
use axum::http::StatusCode;
use axum::response::IntoResponse;
use std::collections::HashMap;

pub mod catalogue {
  use super::*;
  use crate::utils::database_tables::GemStoreCatalog;

  fn get_details() -> (QueryDefaults, QueryPermitted) {
    (
      QueryDefaults {
        fields: "uuid,blurb,categories,categoriesOld,categoryLifespansOld,dataId,description,excludedFeatures,firstAdded,giftable,hide,imageHash,itemGuid,latestEndDate,latestStartDate,name,randomchance,requiredFeatures,requirementMissing,returning,type,gemPrice,categoryLifespans,contentGuid,contents,sku,passwords,availableDate,gemStoreBannerItem,removeDate,galleryHashes".to_string(),
        find: doc! {},
        sort: doc! {"firstAdded": -1},
      },
      QueryPermitted {
        beautify: true, fields: true, project: true, filter: true, ids: false, item_id: false, start: false, end: false
      },
    )
  }

  pub async fn json(State(db): State<DB>, Query(params): Query<HashMap<String, String>>) -> Result<impl IntoResponse, (StatusCode, String)> {
    let (defaults, permitted) = get_details();

    json_sub::<GemStoreCatalog>(db, params, defaults, permitted).await
  }

  pub async fn key() -> Result<impl IntoResponse, (StatusCode, String)> {
    key_sub::<GemStoreCatalog>()
  }
}

pub mod categories {
  use super::*;
  use crate::utils::database_tables::GemStoreCategories;

  fn get_details() -> (QueryDefaults, QueryPermitted) {
    (
      QueryDefaults {
        fields:
          "uuid,addendum,childCategories,description,displayname,featuredItemLifespan,featuredItems,firstAdded,name,parentCategories,childLifespans"
            .to_string(),
        find: doc! {},
        sort: doc! {"firstAdded": -1},
      },
      QueryPermitted {
        beautify: true,
        fields: true,
        project: true,
        filter: true,
        ids: false,
        item_id: false,
        start: false,
        end: false,
      },
    )
  }

  pub async fn json(State(db): State<DB>, Query(params): Query<HashMap<String, String>>) -> Result<impl IntoResponse, (StatusCode, String)> {
    let (defaults, permitted) = get_details();

    json_sub::<GemStoreCategories>(db, params, defaults, permitted).await
  }

  pub async fn key() -> Result<impl IntoResponse, (StatusCode, String)> {
    key_sub::<GemStoreCategories>()
  }
}

pub mod index {
  use super::*;
  use crate::utils::database_tables::GemStoreIndex;

  fn get_details() -> (QueryDefaults, QueryPermitted) {
    (
      QueryDefaults {
        fields: "build,items".to_string(),
        find: doc! {},
        sort: doc! {"build": -1},
      },
      QueryPermitted {
        beautify: true,
        fields: true,
        project: true,
        filter: true,
        ids: false,
        item_id: false,
        start: false,
        end: false,
      },
    )
  }

  pub async fn json(State(db): State<DB>, Query(params): Query<HashMap<String, String>>) -> Result<impl IntoResponse, (StatusCode, String)> {
    let (defaults, permitted) = get_details();

    json_sub::<GemStoreIndex>(db, params, defaults, permitted).await
  }
}
