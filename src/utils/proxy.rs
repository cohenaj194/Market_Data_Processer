use dotenv::dotenv;
use serde::{Deserialize, Serialize};
use std::env;
use surf::http::Mime;
use surf::{StatusCode, get};

pub struct Proxy {
  use_proxy: bool,
  proxy_url: String,
  program: String,
}

#[derive(Serialize, Deserialize)]
struct ProxyConf<'a> {
  url: &'a str,
  category: &'a str,
  program: &'a str,
}

impl Proxy {
  /// Test if the proxy is operational to decide if to use it or not
  pub async fn new(program: &str) -> Self {
    dotenv().ok();
    let proxy_url = env::var("PROXY").expect("PROXY not set in .env");

    let header = ProxyConf {
      url: "https://api.guildwars2.com/v2/quaggans",
      category: "guildwars2",
      program,
    };
    let header = serde_json::to_string(&header).unwrap_or_default();
    match get(&proxy_url).header("proxy-conf", header).await {
      Ok(res) => match &res.status() {
        StatusCode::Ok => Self {
          use_proxy: true,
          proxy_url,
          program: program.to_string(),
        },
        _ => {
          dbg!(&res);
          Self {
            use_proxy: false,
            proxy_url,
            program: program.to_string(),
          }
        }
      },
      Err(e) => {
        dbg!(e);
        Self {
          use_proxy: false,
          proxy_url,
          program: program.to_string(),
        }
      }
    }
  }

  pub async fn get<T: for<'de> Deserialize<'de> + std::fmt::Debug>(&self, endpoint: &str) -> Option<T> {
    let header = ProxyConf {
      url: endpoint,
      category: "guildwars2",
      program: &self.program,
    };
    let header = serde_json::to_string(&header).unwrap_or_default();

    let (url, headers) = if self.use_proxy {
      (self.proxy_url.as_str(), vec![("proxy-conf", header)])
    } else {
      (endpoint, vec![])
    };

    let mut request = get(url);
    for (header, value) in headers {
      request = request.header(header, value);
    }

    match request.await {
      Ok(mut res) => {
        let body = &res.body_string().await.unwrap_or_default();
        match serde_json::from_str::<T>(body) {
          Ok(e) => Some(e),
          Err(e) => {
            dbg!(e);
            None
          }
        }
      }
      Err(e) => {
        dbg!(e);
        None
      }
    }
  }

  pub async fn get_str(&self, endpoint: &str) -> Option<String> {
    let header = ProxyConf {
      url: endpoint,
      category: "guildwars2",
      program: &self.program,
    };
    let header = serde_json::to_string(&header).unwrap_or_default();

    let (url, headers) = if self.use_proxy {
      (self.proxy_url.as_str(), vec![("proxy-conf", header)])
    } else {
      (endpoint, vec![])
    };

    let mut request = get(url);
    for (header, value) in headers {
      request = request.header(header, value);
    }

    match request.await {
      Ok(mut res) => match res.body_string().await {
        Ok(x) => Some(x),
        Err(e) => {
          dbg!(e);
          None
        }
      },
      Err(e) => {
        dbg!(e);
        None
      }
    }
  }
}
