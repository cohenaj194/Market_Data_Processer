use std::collections::{HashMap, HashSet};
use std::env;
use chrono;
use datawars2_api::utils::database::{DB, GetID, GetIDTypes, GetIDFull};
use datawars2_api::utils::proxy::Proxy;
use mongodb::bson::doc;
use serde::{Deserialize, Serialize};
use tokio::task::JoinSet;
use datawars2_api::utils::database::GetIDTypes::S;

#[derive(Serialize, Deserialize, Debug)]
pub struct Currency {
  id: i64,
    description: String,
    icon: String,
    name: String,
    order: i64,
}
impl GetID for Currency {
  fn get_id(&self) -> (String, GetIDTypes) {
    (String::from("id"), GetIDTypes::I(self.id))
  }

    fn new() -> Self {
        Self {
            id: 0,
            description: "".to_string(),
            icon: "".to_string(),
            name: "".to_string(),
            order: 0,
        }
    }
}
#[derive(Serialize, Deserialize, Debug)]
struct AchievementsTiers {
    count: i64,
    points: i64,
}
#[derive(Serialize, Deserialize, Debug)]
struct AchievementsRewards {
    #[serde(rename = "type")]
    item_type: String,
    id: Option<i64>,
    count: Option<i64>,
    region: Option<String>,
}
#[derive(Serialize, Deserialize, Debug, Default)]
#[serde(default)]
struct AchievementsBits {
    #[serde(rename = "type")]
    item_type: String,
    id: Option<i64>,
    text: Option<String>,
}
#[derive(Serialize, Deserialize, Debug, Default)]
#[serde(default)]
pub struct Achievement {
    id: i64,
    icon: Option<String>,
    name: String,
    description: String,
    requirement: String,
    locked_text: String,
    #[serde(rename = "type")]
    item_type: String,
    flags: Vec<String>,
    tiers: Vec<AchievementsTiers>,
    prerequisites: Option<Vec<i64>>,
    rewards: Option<Vec<AchievementsRewards>>,
    bits: Option<Vec<AchievementsBits>>,
    point_cap: Option<i64>,
}
impl GetID for Achievement {
    fn get_id(&self) -> (String, GetIDTypes) {
        (String::from("id"), GetIDTypes::I(self.id))
    }

    fn new() -> Self {
        Self {
            id: 0,
            icon: None,
            name: "".to_string(),
            description: "".to_string(),
            requirement: "".to_string(),
            locked_text: "".to_string(),
            item_type: "".to_string(),
            flags: vec![],
            tiers: vec![],
            prerequisites: None,
            rewards: None,
            bits: None,
            point_cap: None,
        }
    }
}

#[derive(Serialize, Deserialize, Debug, Default)]
#[serde(default)]
struct SkinsDetailsDyeSlotsDefault {
    color_id: i64,
    material: String,
}
#[derive(Serialize, Deserialize, Debug, Default)]
#[serde(default)]
struct SkinsDetailsDyeSlots {
    default: Vec<Option<SkinsDetailsDyeSlotsDefault>>,
    overrides: HashMap<String, Vec<Option<SkinsDetailsDyeSlotsDefault>>>,
}
#[derive(Serialize, Deserialize, Debug, Default)]
#[serde(default)]
struct SkinsDetails {
    damage_type: Option<String>,
    dye_slots: Option<SkinsDetailsDyeSlots>,
}

#[derive(Serialize, Deserialize, Debug, Default)]
#[serde(default)]
struct Skin {
    id: i64,

    description: Option<String>,
    details: Option<SkinsDetails>,
    flags: Vec<String>,
    icon: Option<String>,
    name: String,
    rarity: String,
    restrictions: Vec<String>,
    #[serde(rename = "type")]
    item_type: String,
    firstAdded: Option<String>,
    lastUpdate: Option<String>,
}

impl GetID for Skin {
    fn get_id(&self) -> (String, GetIDTypes) {
        (String::from("id"), GetIDTypes::I(self.id))
    }

    fn new() -> Self {
        Self {
            id: 0,
            description: None,
            details: None,
            flags: vec![],
            icon: None,
            name: "".to_string(),
            rarity: "".to_string(),
            restrictions: vec![],
            item_type: "".to_string(),
            firstAdded: None,
            lastUpdate: None,
        }
    }
}


#[derive(Serialize, Deserialize, Debug, Default)]
#[serde(default)]
struct ItemStatsAttributes {
    attribute: String,
    multiplier: f64,
    value: i64,
}

#[derive(Serialize, Deserialize, Debug, Default)]
#[serde(default)]
struct ItemStat {
    id: i64,
    attributes: Vec<ItemStatsAttributes>,
    firstAdded: Option<String>,
    lastUpdate: String,
    name: String,
}
impl GetID for ItemStat {
    fn get_id(&self) -> (String, GetIDTypes) {
        (String::from("id"), GetIDTypes::I(self.id))
    }

    fn new() -> Self {
        Self {
            id: 0,
            attributes: vec![],
            firstAdded: None,
            lastUpdate: "".to_string(),
            name: "".to_string(),
        }
    }
}
#[derive(Serialize, Deserialize, Debug, Default)]
#[serde(default)]
struct ItemUpgrades {
    item_id: i64,
    upgrade: String,
}
#[derive(Serialize, Deserialize, Debug, Default)]
#[serde(default)]
struct InfusionSlots {
    flags: Vec<String>,
    item_id: Option<i64>
}
#[derive(Serialize, Deserialize, Debug, Default)]
#[serde(default)]
struct InfixUpgradeAttributes {
    attribute: String,
    modifier: i64,
}
#[derive(Serialize, Deserialize, Debug, Default)]
#[serde(default)]
struct InfixUpgradeBuff {
    skill_id: i64,
    description: Option<String>
}
#[derive(Serialize, Deserialize, Debug, Default)]
#[serde(default)]
struct InfixUpgrade {
    id: i64,
    attributes: Vec<InfixUpgradeAttributes>,
    buff: Option<InfixUpgradeBuff>
}

#[derive(Serialize, Deserialize, Debug)]
enum ItemDetails {
    Armor{
        #[serde(rename = "type")]
        item_type: String,
        weight_class: String,
        defense: i64,
        infusion_slots: Vec<InfusionSlots>,
        attribute_adjustment: i64,
        infix_upgrade: Option<InfixUpgrade>,
        suffix_item_id: Option<i64>,
        secondary_suffix_item_id: String,
        stat_choices: Option<Vec<i64>>,
    },
    Back {
        infusion_slots: Vec<InfusionSlots>,
        attribute_adjustment: i64,
        infix_upgrade: Option<InfixUpgrade>,
        suffix_item_id: Option<i64>,
        secondary_suffix_item_id: String,
        stat_choices: Option<Vec<i64>>,
    },
    Bag {
        size: i64,
        no_sell_or_sort: bool,
    },
    Consumable {
        #[serde(rename = "type")]
        item_type: String,
        description: Option<String>,
        duration_ms: Option<i64>,
        unlock_type: Option<String>,
        color_id : Option<i64>,
        recipe_id : Option<i64>,
        extra_recipe_ids : Option<Vec<i64>>,
        guild_upgrade_id : Option<i64>,
        apply_count  : Option<i64>,
        name : Option<String>,
        icon : Option<String>,
        skins  : Option<Vec<i64>>,
    },
    Container {
        #[serde(rename = "type")]
        item_type: String,
    },
    Gathering {
        #[serde(rename = "type")]
        item_type: String,
    },
    Gizmo {
        #[serde(rename = "type")]
        item_type: String,
        guild_upgrade_id : Option<i64>,
        vendor_ids: Option<Vec<i64>>,
    },
    Miniature {
        minipet_id: i64
    },
    SalvageKit {
        #[serde(rename = "type")]
        item_type: String,
        charges: i64,
    },
    Trinket {
        #[serde(rename = "type")]
        item_type: String,
        infusion_slots: Vec<InfusionSlots>,
        attribute_adjustment: i64,
        infix_upgrade: Option<InfixUpgrade>,
        suffix_item_id: Option<i64>,
        secondary_suffix_item_id: String,
        stat_choices: Option<Vec<i64>>,
    },
    UpgradeComponent {
        #[serde(rename = "type")]
        item_type: String,
        flags: Vec<String>,
        infusion_upgrade_flags: Vec<String>,
        suffix: String,
        infix_upgrade: InfixUpgrade,
        bonuses: Option<Vec<String>>
    },
    Weapon {
        #[serde(rename = "type")]
        item_type: String,
        damage_type: String,
        min_power : i64,
        max_power : i64,
        defense : i64,
        infusion_slots: Vec<InfusionSlots>,
        attribute_adjustment : i64,
        infix_upgrade: Option<InfixUpgrade>,
        suffix_item_id: Option<i64>,
        secondary_suffix_item_id: String,
        stat_choices: Option<Vec<i64>>,
    }
}

#[derive(Serialize, Deserialize, Debug, Default)]
#[serde(default)]
struct Item {
    id: i64,

    chat_link: String,
    default_skin: Option<i64>,
    description: Option<String>,
    description_de: Option<String>,
    description_es: Option<String>,
    description_fr: Option<String>,

    // not going to map this out entirely
    #[serde(flatten)]
    details: Option<ItemDetails>,

    firstAdded: Option<String>,
    lastUpdate: Option<String>,

    flags: Vec<String>,
    game_types: Vec<String>,
    icon: Option<String>,
    level: i64,
    name: String,
    name_de: Option<String>,
    name_es: Option<String>,
    name_fr: Option<String>,

    rarity: String,
    restrictions: Vec<String>,
    #[serde(rename = "type")]
    item_type: String,
    upgrades_from: Vec<ItemUpgrades>,
    upgrades_into: Vec<ItemUpgrades>,
    vendor_value: i64,
}

impl GetID for Item {
    fn get_id(&self) -> (String, GetIDTypes) {
        (String::from("id"), GetIDTypes::I(self.id))
    }

    fn new() -> Self {
        Self {
            id: 0,
            chat_link: "".to_string(),
            default_skin: None,
            description: None,
            description_de: None,
            description_es: None,
            description_fr: None,
            details: None,
            firstAdded: None,
            lastUpdate: None,
            flags: vec![],
            game_types: vec![],
            icon: None,
            level: 0,
            name: "".to_string(),
            name_de: None,
            name_es: None,
            name_fr: None,
            rarity: "".to_string(),
            restrictions: vec![],
            item_type: "".to_string(),
            upgrades_from: vec![],
            upgrades_into: vec![],
            vendor_value: 0,
        }
    }
}
#[derive(Serialize, Deserialize, Debug, Default)]
#[serde(default)]
struct RecipesGuildIngredients {
    count: i64,
    upgrade_id: i64,
}
#[derive(Serialize, Deserialize, Debug, Default)]
#[serde(default)]
struct RecipesIngredients {
    count: i64,
    item_id: i64,
}

#[derive(Serialize, Deserialize, Debug, Default)]
#[serde(default)]
struct Recipe {
    id: i64,

    achievement_id: Option<i64>,
    chat_link: Option<String>,
    disciplines: Vec<String>,
    firstAdded: Option<String>,
    lastUpdate: Option<String>,
    flags: Option<Vec<String>>,
    guild_ingredients: Option<Vec<RecipesGuildIngredients>>,
    ingredients: Vec<RecipesIngredients>,
    min_rating: Option<i64>,
    name: Option<String>,
    output_item_count: i64,
    output_item_id: i64,
    output_upgrade_id: Option<i64>,
    time_to_craft_ms: Option<i64>,
    #[serde(rename = "type")]
    item_type: String,
}

impl GetID for Recipe {
    fn get_id(&self) -> (String, GetIDTypes) {
        (String::from("id"), GetIDTypes::I(self.id))
    }

    fn new() -> Self {
        Self {
            id: 0,
            achievement_id: None,
            chat_link: None,
            disciplines: vec![],
            firstAdded: None,
            lastUpdate: None,
            flags: None,
            guild_ingredients: None,
            ingredients: vec![],
            min_rating: None,
            name: None,
            output_item_count: 0,
            output_item_id: 0,
            output_upgrade_id: None,
            time_to_craft_ms: None,
            item_type: "".to_string(),
        }
    }
}

#[tokio::main]
async fn main() {
    let args: Vec<String> = env::args().collect();

    let full_refresh = args.len() > 1;

  let proxy = Proxy::new("Dw2_Get-General").await;
  let db = match DB::new().await {
    Ok(x) => x,
    Err(e) => {
      dbg!(e);
      return;
    }
  };

    // controller_general::<Achievement>(&proxy, &db,"Achievements", "https://api.guildwars2.com/v2/achievements", full_refresh, 170).await;
    // controller_general::<Currency>(&proxy, &db,"Currencies", "https://api.guildwars2.com/v2/currencies", full_refresh, 170).await;
    // controller_general::<Skin>(&proxy, &db,"Skins", "https://api.guildwars2.com/v2/skins", full_refresh, 170).await;
    // controller_general::<ItemStat>(&proxy, &db,"Item_Stats", "https://api.guildwars2.com/v2/itemstats", full_refresh, 170).await;

    controller_items::<Item>(&proxy, &db,"Item", "https://api.guildwars2.com/v2/items", full_refresh, 170).await;

    db.down().await;
}


async fn controller_general<T: GetIDFull + 'static>(proxy: &Proxy,  db: &DB, collection: &str, url: &str, full_refresh: bool, per_query: usize){
    let id_str = get_id_strings::<T>(proxy, db, collection, url, full_refresh, per_query).await;

    let results = get_endpoint_data::<T>(collection,url, &id_str).await;

    match db.set_item_bulk(collection, &results, false).await {
        Ok(_) => {}
        Err(e) => {
            dbg!(e);
        }
    };
}


async fn controller_items<T: GetIDFull + 'static>(proxy: &Proxy,  db: &DB, collection: &str, url: &str, full_refresh: bool, per_query: usize){
    let id_str = get_id_strings::<T>(proxy, db, collection, url, full_refresh, per_query).await;

    let results = get_endpoint_data::<T>(collection,url, &id_str).await;

    match db.set_item_bulk(collection, &results, false).await {
        Ok(_) => {}
        Err(e) => {
            dbg!(e);
        }
    };

    // get teh locale
    // add to all_info
}

async fn get_id_strings<T: GetIDFull>(proxy: &Proxy, db: &DB, collection: &str, url: &str, full_refresh: bool, per_query: usize) -> Vec<String> {
    let test_type = T::new();
    let (index, _) = test_type.get_id();

    // build up a set of the ID's we already have
    let existing = if full_refresh {
        HashSet::new()
    } else {
        let mut ids = HashSet::new();
        for item in db.get_items::<T>(collection, doc! {}, &vec![]).await {
            let (_, value) = item.get_id();

            let id = match value {
                GetIDTypes::S(x) => {x}
                GetIDTypes::I(x) => {x.to_string()}
            };

             ids.insert(id);
        }
        ids
    };


    let mut ids = HashSet::new();
    let mut res = proxy
        .get::<Vec<i64>>(url)
        .await.unwrap_or_else(|| {
        vec![]
    });

    for id in res {
        let id_str = id.to_string();
        if !existing.contains(&id_str) {
            ids.insert(id);
        }
    }

    let mut ids_tmp = ids.into_iter().collect::<Vec<i64>>();
    ids_tmp.sort();

    let mut result = vec![];
    let mut tmp = vec![];
    for id_raw in ids_tmp {
        let id = id_raw.to_string();
        if tmp.len() < per_query {
            tmp.push(id);
        } else {
            result.push(tmp.join(","));
            tmp = vec![];
            tmp.push(id);
        }
    }
    if !tmp.is_empty() {
        result.push(tmp.join(","));
    }

    result
}

async fn get_endpoint_data<T: GetIDFull + 'static>(collection: &str, base_url: &str, id_strs: &Vec<String>) -> Vec<T>{
    let mut requests = JoinSet::new();

    for id_str in id_strs {
        let url = format!("{base_url}?ids={id_str}");
        let label = format!("Dw2_Get-General-{collection}");
        requests.spawn(async move {
            let proxy_tmp = Proxy::new(&label).await;
            proxy_tmp.get::<Vec<T>>(&url).await
        });
        // dbg!(&url);
        // let proxy_tmp = Proxy::new(&label).await;
        // match proxy_tmp.get::<Vec<T>>(&url).await {
        //     None => {
        //         return vec![];
        //     }
        //     Some(_) => {}
        // };
    }

    let mut result = vec![];

    for x in requests.join_all().await{
        if let Some(mut y) = x {
            result.append(&mut y);
        }
    }
    result
}