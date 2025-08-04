use std::collections::{HashMap, HashSet};
use std::env;
use chrono;
use datawars2_api::utils::database::{DB, GetID, GetIDTypes, GetIDFull};
use datawars2_api::utils::proxy::Proxy;
use mongodb::bson::{doc, Bson, Document};
use mongodb::Collection;
use serde::{Deserialize, Serialize};
use substruct::substruct;
use tokio::task::JoinSet;
use datawars2_api::set_on_insert;
use datawars2_api::utils::database::GetIDTypes::S;

#[derive(Serialize, Deserialize, Debug, Default)]
pub struct Currency {
  id: i64,
    description: String,
    icon: String,
    name: String,
    order: i64,
    firstAdded: Option<String>,
    lastUpdate: Option<String>,
}
impl GetID for Currency {
  fn get_id(&self) -> (String, GetIDTypes) {
    (String::from("id"), GetIDTypes::I(self.id))
  }

    fn new() -> Self {
        Self::default()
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
    firstAdded: Option<String>,
    lastUpdate: Option<String>,
}
impl GetID for Achievement {
    fn get_id(&self) -> (String, GetIDTypes) {
        (String::from("id"), GetIDTypes::I(self.id))
    }

    fn new() -> Self {
        Self::default()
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
        Self::default()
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
    lastUpdate: Option<String>,
    name: String,
}
impl GetID for ItemStat {
    fn get_id(&self) -> (String, GetIDTypes) {
        (String::from("id"), GetIDTypes::I(self.id))
    }

    fn new() -> Self {
        Self::default()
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
        Self::default()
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
        Self::default()
    }
}

#[derive(Serialize, Deserialize, Debug, Default, Clone)]
#[serde(default)]
struct Cutoff {
    #[serde(rename = "0")]
    _0: i64,
    #[serde(rename = "0.0005")]
    _0_0005: i64,
    #[serde(rename = "0.001")]
    _0_001: i64,
    #[serde(rename = "0.005")]
    _0_005: i64,
    #[serde(rename = "0.01")]
    _0_01: i64,
    #[serde(rename = "0.015")]
    _0_015: i64,
    #[serde(rename = "0.02")]
    _0_02: i64,
    #[serde(rename = "0.05")]
    _0_05: i64,
    #[serde(rename = "0.1")]
    _0_1: i64,
    #[serde(rename = "0.2")]
    _0_2: i64,
    #[serde(rename = "0.25")]
    _0_25: i64,
    #[serde(rename = "0.3")]
    _0_3: i64,
    #[serde(rename = "0.4")]
    _0_4: i64,
    #[serde(rename = "0.5")]
    _0_5: i64,
}

#[derive(Serialize, Deserialize, Debug, Default, Clone)]
#[serde(default)]
struct AllInfoSnatchIt {
    buy: i64,
    sell: i64,
    quantity: i64,
}

#[derive(Serialize, Deserialize, Debug, Default, Clone)]
#[serde(default)]
struct AllInfoSnipeIt {
    buyMin: i64,
    buyMax: i64,
    quantity: i64,
    avgBuyPrice: i64,
    sellPrice: i64,
}


#[substruct(AllInfoLocale, AllInfoRecipe)]
#[derive(Serialize, Deserialize, Debug, Default, Clone)]
#[serde(default)]
struct AllInfo {
    // always available
    #[substruct(AllInfoLocale, AllInfoRecipe)]
    id: i64,
    AccountBindOnUse: Option<bool>,
    AccountBound: Option<bool>,
    DeleteWarning: Option<bool>,
    NoSalvage: Option<bool>,
    NoSell: Option<bool>,
    SoulBindObUse: Option<bool>,
    NoMysticForge: Option<bool>,
    SoulBindOnAcquire: Option<bool>,
    NoUnderwater: Option<bool>,

    charm: Option<String>,
    upgrade1: Option<i64>,
    upgrade2: Option<i64>,
    binding: Option<String>,

    chat_link: Option<String>,

    #[substruct(AllInfoLocale)]
    description: Option<String>,

    img: Option<String>,
    img_official: Option<String>,

    level: Option<i64>,

    #[substruct(AllInfoLocale)]
    name: Option<String>,
    rarity: Option<String>,
    #[serde(rename = "type")]
    item_type: Option<String>,
    vendor_value: Option<i64>,
    weaponType: Option<String>,
    default_skin: Option<i64>,
    statID: Option<i64>,
    statName: Option<String>,
    weight: Option<String>,

    firstAdded: Option<String>,
    lastUpdate: Option<String>,

    marketable: Option<bool>,
    #[substruct(AllInfoRecipe)]
    craftable: Option<bool>,
    
    
    // locales
    #[substruct(AllInfoLocale)]
    name_es: Option<String>,
    #[substruct(AllInfoLocale)]
    description_es : Option<String>,
    #[substruct(AllInfoLocale)]
    name_de: Option<String>,
    #[substruct(AllInfoLocale)]
    description_de : Option<String>,
    #[substruct(AllInfoLocale)]
    name_fr: Option<String>,
    #[substruct(AllInfoLocale)]
    description_fr : Option<String>,

    ////////////////////////////
    ////////////////////////////
    // market data stuff
    ////////////////////////////
    ////////////////////////////

    sell_listings: Option<i64>,
    sell_price: Option<i64>,
    sell_quantity: Option<i64>,

    profit: Option<i64>,
    roi: Option<i64>,

    snatchIt: AllInfoSnatchIt,
    snipeIt: Option<AllInfoSnipeIt>,

    buy_listings: Option<i64>,
    buy_price: Option<i64>,
    buy_quantity: Option<i64>,

    buy_cutoff_price: Option<Cutoff>,
    sell_cutoff_price: Option<Cutoff>,


    #[serde(rename = "12m_buy_delisted")]
    _12m_buy_delisted: Option<i64>,
    #[serde(rename = "12m_buy_listed")]
    _12m_buy_listed: Option<i64>,
    #[serde(rename = "12m_buy_sold")]
    _12m_buy_sold: Option<i64>,
    #[serde(rename = "12m_buy_value")]
    _12m_buy_value: Option<i64>,
    #[serde(rename = "12m_buy_price_avg")]
    _12m_buy_price_avg: Option<i64>,
    #[serde(rename = "12m_buy_price_max")]
    _12m_buy_price_max: Option<i64>,
    #[serde(rename = "12m_buy_price_min")]
    _12m_buy_price_min: Option<i64>,
    #[serde(rename = "12m_buy_quantity_avg")]
    _12m_buy_quantity_avg: Option<i64>,
    #[serde(rename = "12m_buy_quantity_max")]
    _12m_buy_quantity_max: Option<i64>,
    #[serde(rename = "12m_buy_quantity_min")]
    _12m_buy_quantity_min: Option<i64>,


    #[serde(rename = "12m_sell_delisted")]
    _12m_sell_delisted: Option<i64>,
    #[serde(rename = "12m_sell_listed")]
    _12m_sell_listed: Option<i64>,
    #[serde(rename = "12m_sell_sold")]
    _12m_sell_sold: Option<i64>,
    #[serde(rename = "12m_sell_value")]
    _12m_sell_value: Option<i64>,
    #[serde(rename = "12m_sell_price_avg")]
    _12m_sell_price_avg: Option<i64>,
    #[serde(rename = "12m_sell_price_max")]
    _12m_sell_price_max: Option<i64>,
    #[serde(rename = "12m_sell_price_min")]
    _12m_sell_price_min: Option<i64>,
    #[serde(rename = "12m_sell_quantity_avg")]
    _12m_sell_quantity_avg: Option<i64>,
    #[serde(rename = "12m_sell_quantity_max")]
    _12m_sell_quantity_max: Option<i64>,
    #[serde(rename = "12m_sell_quantity_min")]
    _12m_sell_quantity_min: Option<i64>,




    #[serde(rename = "12m_buy_delisted")]
    _3m_buy_delisted: Option<i64>,
    #[serde(rename = "12m_buy_listed")]
    _3m_buy_listed: Option<i64>,
    #[serde(rename = "12m_buy_sold")]
    _3m_buy_sold: Option<i64>,
    #[serde(rename = "12m_buy_value")]
    _3m_buy_value: Option<i64>,
    #[serde(rename = "12m_buy_price_avg")]
    _3m_buy_price_avg: Option<i64>,
    #[serde(rename = "12m_buy_price_max")]
    _3m_buy_price_max: Option<i64>,
    #[serde(rename = "12m_buy_price_min")]
    _3m_buy_price_min: Option<i64>,
    #[serde(rename = "12m_buy_quantity_avg")]
    _3m_buy_quantity_avg: Option<i64>,
    #[serde(rename = "12m_buy_quantity_max")]
    _3m_buy_quantity_max: Option<i64>,
    #[serde(rename = "12m_buy_quantity_min")]
    _3m_buy_quantity_min: Option<i64>,


    #[serde(rename = "12m_sell_delisted")]
    _3m_sell_delisted: Option<i64>,
    #[serde(rename = "12m_sell_listed")]
    _3m_sell_listed: Option<i64>,
    #[serde(rename = "12m_sell_sold")]
    _3m_sell_sold: Option<i64>,
    #[serde(rename = "12m_sell_value")]
    _3m_sell_value: Option<i64>,
    #[serde(rename = "12m_sell_price_avg")]
    _3m_sell_price_avg: Option<i64>,
    #[serde(rename = "12m_sell_price_max")]
    _3m_sell_price_max: Option<i64>,
    #[serde(rename = "12m_sell_price_min")]
    _3m_sell_price_min: Option<i64>,
    #[serde(rename = "12m_sell_quantity_avg")]
    _3m_sell_quantity_avg: Option<i64>,
    #[serde(rename = "12m_sell_quantity_max")]
    _3m_sell_quantity_max: Option<i64>,
    #[serde(rename = "12m_sell_quantity_min")]
    _3m_sell_quantity_min: Option<i64>,



    #[serde(rename = "12m_buy_delisted")]
    _1m_buy_delisted: Option<i64>,
    #[serde(rename = "12m_buy_listed")]
    _1m_buy_listed: Option<i64>,
    #[serde(rename = "12m_buy_sold")]
    _1m_buy_sold: Option<i64>,
    #[serde(rename = "12m_buy_value")]
    _1m_buy_value: Option<i64>,
    #[serde(rename = "12m_buy_price_avg")]
    _1m_buy_price_avg: Option<i64>,
    #[serde(rename = "12m_buy_price_max")]
    _1m_buy_price_max: Option<i64>,
    #[serde(rename = "12m_buy_price_min")]
    _1m_buy_price_min: Option<i64>,
    #[serde(rename = "12m_buy_quantity_avg")]
    _1m_buy_quantity_avg: Option<i64>,
    #[serde(rename = "12m_buy_quantity_max")]
    _1m_buy_quantity_max: Option<i64>,
    #[serde(rename = "12m_buy_quantity_min")]
    _1m_buy_quantity_min: Option<i64>,


    #[serde(rename = "12m_sell_delisted")]
    _1m_sell_delisted: Option<i64>,
    #[serde(rename = "12m_sell_listed")]
    _1m_sell_listed: Option<i64>,
    #[serde(rename = "12m_sell_sold")]
    _1m_sell_sold: Option<i64>,
    #[serde(rename = "12m_sell_value")]
    _1m_sell_value: Option<i64>,
    #[serde(rename = "12m_sell_price_avg")]
    _1m_sell_price_avg: Option<i64>,
    #[serde(rename = "12m_sell_price_max")]
    _1m_sell_price_max: Option<i64>,
    #[serde(rename = "12m_sell_price_min")]
    _1m_sell_price_min: Option<i64>,
    #[serde(rename = "12m_sell_quantity_avg")]
    _1m_sell_quantity_avg: Option<i64>,
    #[serde(rename = "12m_sell_quantity_max")]
    _1m_sell_quantity_max: Option<i64>,
    #[serde(rename = "12m_sell_quantity_min")]
    _1m_sell_quantity_min: Option<i64>,

    #[serde(rename = "12m_buy_delisted")]
    _7d_buy_delisted: Option<i64>,
    #[serde(rename = "12m_buy_listed")]
    _7d_buy_listed: Option<i64>,
    #[serde(rename = "12m_buy_sold")]
    _7d_buy_sold: Option<i64>,
    #[serde(rename = "12m_buy_value")]
    _7d_buy_value: Option<i64>,
    #[serde(rename = "12m_buy_price_avg")]
    _7d_buy_price_avg: Option<i64>,
    #[serde(rename = "12m_buy_price_max")]
    _7d_buy_price_max: Option<i64>,
    #[serde(rename = "12m_buy_price_min")]
    _7d_buy_price_min: Option<i64>,
    #[serde(rename = "12m_buy_quantity_avg")]
    _7d_buy_quantity_avg: Option<i64>,
    #[serde(rename = "12m_buy_quantity_max")]
    _7d_buy_quantity_max: Option<i64>,
    #[serde(rename = "12m_buy_quantity_min")]
    _7d_buy_quantity_min: Option<i64>,


    #[serde(rename = "12m_sell_delisted")]
    _7d_sell_delisted: Option<i64>,
    #[serde(rename = "12m_sell_listed")]
    _7d_sell_listed: Option<i64>,
    #[serde(rename = "12m_sell_sold")]
    _7d_sell_sold: Option<i64>,
    #[serde(rename = "12m_sell_value")]
    _7d_sell_value: Option<i64>,
    #[serde(rename = "12m_sell_price_avg")]
    _7d_sell_price_avg: Option<i64>,
    #[serde(rename = "12m_sell_price_max")]
    _7d_sell_price_max: Option<i64>,
    #[serde(rename = "12m_sell_price_min")]
    _7d_sell_price_min: Option<i64>,
    #[serde(rename = "12m_sell_quantity_avg")]
    _7d_sell_quantity_avg: Option<i64>,
    #[serde(rename = "12m_sell_quantity_max")]
    _7d_sell_quantity_max: Option<i64>,
    #[serde(rename = "12m_sell_quantity_min")]
    _7d_sell_quantity_min: Option<i64>,



    #[serde(rename = "12m_buy_delisted")]
    _2d_buy_delisted: Option<i64>,
    #[serde(rename = "12m_buy_listed")]
    _2d_buy_listed: Option<i64>,
    #[serde(rename = "12m_buy_sold")]
    _2d_buy_sold: Option<i64>,
    #[serde(rename = "12m_buy_value")]
    _2d_buy_value: Option<i64>,
    #[serde(rename = "12m_buy_price_avg")]
    _2d_buy_price_avg: Option<i64>,
    #[serde(rename = "12m_buy_price_max")]
    _2d_buy_price_max: Option<i64>,
    #[serde(rename = "12m_buy_price_min")]
    _2d_buy_price_min: Option<i64>,
    #[serde(rename = "12m_buy_quantity_avg")]
    _2d_buy_quantity_avg: Option<i64>,
    #[serde(rename = "12m_buy_quantity_max")]
    _2d_buy_quantity_max: Option<i64>,
    #[serde(rename = "12m_buy_quantity_min")]
    _2d_buy_quantity_min: Option<i64>,


    #[serde(rename = "12m_sell_delisted")]
    _2d_sell_delisted: Option<i64>,
    #[serde(rename = "12m_sell_listed")]
    _2d_sell_listed: Option<i64>,
    #[serde(rename = "12m_sell_sold")]
    _2d_sell_sold: Option<i64>,
    #[serde(rename = "12m_sell_value")]
    _2d_sell_value: Option<i64>,
    #[serde(rename = "12m_sell_price_avg")]
    _2d_sell_price_avg: Option<i64>,
    #[serde(rename = "12m_sell_price_max")]
    _2d_sell_price_max: Option<i64>,
    #[serde(rename = "12m_sell_price_min")]
    _2d_sell_price_min: Option<i64>,
    #[serde(rename = "12m_sell_quantity_avg")]
    _2d_sell_quantity_avg: Option<i64>,
    #[serde(rename = "12m_sell_quantity_max")]
    _2d_sell_quantity_max: Option<i64>,
    #[serde(rename = "12m_sell_quantity_min")]
    _2d_sell_quantity_min: Option<i64>,


    #[serde(rename = "12m_buy_delisted")]
    _1d_buy_delisted: Option<i64>,
    #[serde(rename = "12m_buy_listed")]
    _1d_buy_listed: Option<i64>,
    #[serde(rename = "12m_buy_sold")]
    _1d_buy_sold: Option<i64>,
    #[serde(rename = "12m_buy_value")]
    _1d_buy_value: Option<i64>,
    #[serde(rename = "12m_buy_price_avg")]
    _1d_buy_price_avg: Option<i64>,
    #[serde(rename = "12m_buy_price_max")]
    _1d_buy_price_max: Option<i64>,
    #[serde(rename = "12m_buy_price_min")]
    _1d_buy_price_min: Option<i64>,
    #[serde(rename = "12m_buy_quantity_avg")]
    _1d_buy_quantity_avg: Option<i64>,
    #[serde(rename = "12m_buy_quantity_max")]
    _1d_buy_quantity_max: Option<i64>,
    #[serde(rename = "12m_buy_quantity_min")]
    _1d_buy_quantity_min: Option<i64>,


    #[serde(rename = "12m_sell_delisted")]
    _1d_sell_delisted: Option<i64>,
    #[serde(rename = "12m_sell_listed")]
    _1d_sell_listed: Option<i64>,
    #[serde(rename = "12m_sell_sold")]
    _1d_sell_sold: Option<i64>,
    #[serde(rename = "12m_sell_value")]
    _1d_sell_value: Option<i64>,
    #[serde(rename = "12m_sell_price_avg")]
    _1d_sell_price_avg: Option<i64>,
    #[serde(rename = "12m_sell_price_max")]
    _1d_sell_price_max: Option<i64>,
    #[serde(rename = "12m_sell_price_min")]
    _1d_sell_price_min: Option<i64>,
    #[serde(rename = "12m_sell_quantity_avg")]
    _1d_sell_quantity_avg: Option<i64>,
    #[serde(rename = "12m_sell_quantity_max")]
    _1d_sell_quantity_max: Option<i64>,
    #[serde(rename = "12m_sell_quantity_min")]
    _1d_sell_quantity_min: Option<i64>,
}


impl GetID for AllInfo {
    fn get_id(&self) -> (String, GetIDTypes) {
        (String::from("id"), GetIDTypes::I(self.id))
    }

    fn new() -> Self {
        Self::default()
    }
}

impl GetID for AllInfoLocale {
    fn get_id(&self) -> (String, GetIDTypes) {
        (String::from("id"), GetIDTypes::I(self.id))
    }

    fn new() -> Self {
        Self::default()
    }
}

impl GetID for AllInfoRecipe {
    fn get_id(&self) -> (String, GetIDTypes) {
        (String::from("id"), GetIDTypes::I(self.id))
    }

    fn new() -> Self {
        Self::default()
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

    controller_general::<Achievement>(&proxy, &db,"Achievements", "https://api.guildwars2.com/v2/achievements", true, 170).await;
    // controller_general::<Currency>(&proxy, &db,"Currencies", "https://api.guildwars2.com/v2/currencies", full_refresh, 170).await;
    // controller_general::<Skin>(&proxy, &db,"Skins", "https://api.guildwars2.com/v2/skins", full_refresh, 170).await;
    // controller_general::<ItemStat>(&proxy, &db,"Item_Stats", "https://api.guildwars2.com/v2/itemstats", full_refresh, 170).await;
    // controller_general::<Item>(&proxy, &db,"Item", "https://api.guildwars2.com/v2/items", full_refresh, 170).await;
    // controller_locale(&proxy, &db,"Item", "https://api.guildwars2.com/v2/items", full_refresh, 170).await;
    // controller_recipe(&proxy, &db, "Recipes", "https://api.guildwars2.com/v2/recipes", full_refresh, 170).await;

    db.down().await;
}


async fn controller_general<T: GetIDFull + 'static>(proxy: &Proxy,  db: &DB, collection: &str, url: &str, full_refresh: bool, per_query: usize){
    let id_str = get_id_strings::<T>(proxy, db, collection, url, full_refresh, per_query, None).await;
    let results = get_endpoint_data::<T>(collection,url, &id_str, None).await;

    match db.set_item_bulk(collection, &results, false, Some(&set_on_insert("firstAdded")), true).await {
        Ok(_) => {}
        Err(e) => {
            dbg!(e);
        }
    };
}

async fn get_id_strings<T: GetIDFull>(proxy: &Proxy, db: &DB, collection: &str, url: &str, full_refresh: bool, per_query: usize, query: Option<Document>) -> Vec<String> {
    let test_type = T::new();
    let (index, _) = test_type.get_id();

    // build up a set of the ID's we already have
    let existing = if full_refresh {
        HashSet::new()
    } else {
        let mut ids = HashSet::new();
        let filter = match query {
            None => {doc! {}}
            Some(x) => {x}
        };
        for item in db.get_items::<T>(collection, filter, &vec![]).await {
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

async fn get_endpoint_data<T: GetIDFull + 'static>(collection: &str, base_url: &str, id_strs: &Vec<String>, locale: Option<&str>) -> Vec<T>{
    let mut requests = JoinSet::new();

    for id_str in id_strs {
        let url = match locale{
            None => {format!("{base_url}?ids={id_str}")}
            Some(lang) => {format!("{base_url}?ids={id_str}&lang={lang}")}
        };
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

async fn controller_locale(proxy: &Proxy, db: &DB, collection_str: &str,base_url: &str,  full_refresh: bool, per_query: usize) {
    let locales = ["en", "es", "de", "fr"];

    // Build a query where we want to limit it to only items that we already have data for.
    // { $nor: [{name_es: null}, {name_de: null}, {name_fr: null}] }
    let mut tmp = vec![];
    for locale in locales {
        if locale == "en" {
            tmp.push(doc! {format!("name"): Bson::Null});
        } else {
            tmp.push(doc! {format!("name_{locale}"): Bson::Null});
        }
    }
    let mut query = Document::new();
    query.insert("$nor", tmp);


    let id_strs = get_id_strings::<Item>(proxy, db, "All_Info", base_url, full_refresh, per_query, Some(query)).await;

    // let id_strs = vec![id_strs[0].to_owned()];
    let mut cache: HashMap<i64, AllInfoLocale> = HashMap::new();

    for locale in locales {
        let results = get_endpoint_data::<Item>(collection_str, base_url, &id_strs, Some(locale)).await;

        for result in results {

            // if not tehm pull from teh db
            // if not then create a fresh one
            let mut existing = match cache.get_mut(&result.id) {
                // from teh cache pull out the existing one
                Some(x) => {
                    x.to_owned()
                }
                None => {
                    AllInfoLocale::default()
                }
            };

            // always set teh ID here since tehre is a chance it could basically be uninitialised
            existing.id = result.id;

            match locale {
                "en" => {
                    existing.name = Some(result.name.to_owned());
                    existing.description = result.description_es.to_owned();
                }
                "es" => {
                    existing.name_es = Some(result.name.to_owned());
                    existing.description_es = result.description_es.to_owned();
                }
                "de" => {
                    existing.name_de = Some(result.name.to_owned());
                    existing.description_de = result.description.to_owned();
                }
                "fr" => {
                    existing.name_fr = Some(result.name.to_owned());
                    existing.description_fr = result.description.to_owned();
                }
                &_ => {}
            }

            cache.insert(result.id, existing.to_owned());
        }
    }


    let values = cache.values().cloned().collect::<Vec<AllInfoLocale>>();

    match db.set_item_bulk("All_Info", &values, false, Some(&set_on_insert("firstAdded")), true).await {
        Ok(_) => {}
        Err(e) => {
            dbg!(e);
        }
    };
}

async fn controller_recipe(proxy: &Proxy, db: &DB, collection: &str, url: &str, full_refresh: bool, per_query: usize){
    let id_str = get_id_strings::<Recipe>(proxy, db, collection, url, full_refresh, per_query, None).await;
    let results = get_endpoint_data::<Recipe>(collection,url, &id_str, None).await;

    // main insert into Recipes
    match db.set_item_bulk(collection, &results, false, Some(&set_on_insert("firstAdded")), true).await {
        Ok(_) => {}
        Err(e) => {
            dbg!(e);
        }
    };

    // get the ID's of crafted objects
    let mut ids = HashSet::new();
    for result in results {
        ids.insert(result.output_item_id);
    }
    let mut values = vec![];
    for id in ids {
        values.push(AllInfoRecipe {
            id,
            craftable: Some(true),
        });
    }

    // now convert it to
    match db.set_item_bulk("All_Info", &values, false, Some(&set_on_insert("firstAdded")), true).await {
        Ok(_) => {}
        Err(e) => {
            dbg!(e);
        }
    };
}



















