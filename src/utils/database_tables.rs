use std::collections::{HashMap, HashSet};
use serde::{de, Deserialize, Deserializer, Serialize};
use serde_json::Value;
use substruct::substruct;
use crate::utils::database::{GetID, GetIDTypes, TableDetails};

#[derive(Serialize, Deserialize, Debug)]
pub struct Build {
  pub id: i64,
    pub iso: String,
}

impl GetID for Build {
    fn get_table_details(&self) -> TableDetails {
        TableDetails {
            index: "id".to_string(),
            index_value: GetIDTypes::I(self.id),
            table: "Build".to_string(),
        }
    }

    fn new() -> Self {
        Self{
            id: 0,
            iso: "".to_string(),
        }
    }
}

#[substruct(GemPriceCoins, GemPriceGems)]
#[derive(Serialize, Deserialize, Debug, Default)]
pub struct GemPrice {
    #[substruct(GemPriceCoins, GemPriceGems)]
  pub iso: String,
    #[substruct(GemPriceCoins, GemPriceGems)]
  pub price: i64,
}

impl GetID for GemPriceCoins {
    fn get_table_details(&self) -> TableDetails {
        TableDetails {
            index: "iso".to_string(),
            index_value: GetIDTypes::S(self.iso.to_string()),
            table: "Gem_Price_Gold".to_string(),
        }
    }

    fn new() -> Self {
        Self::default()
    }
}
impl GetID for GemPriceGems {
    fn get_table_details(&self) -> TableDetails {
        TableDetails {
            index: "iso".to_string(),
            index_value: GetIDTypes::S(self.iso.to_string()),
            table: "Gem_Price_Gem".to_string(),
        }
    }

    fn new() -> Self {
        Self::default()
    }
}

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Eq, Hash)]
struct gem_store_catalog_categoryLifespans_items {
    pub start: String,
    pub end: Option<String>,
}

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Eq, Hash)]
struct gem_store_catalog_categoryLifespans_old {
    pub category: String,
    pub start: String,
    pub end: String,
}

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Eq, Hash)]
struct gem_store_catalog_contents {
    pub disablePreview: bool,
    pub guid: String,
    pub quantity: i64,
}


#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Eq)]
struct gem_store_categories_childLifespans_element {
    start: String,
    end: Option<String>,
}

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Eq, Default)]
pub struct GemStoreCatalog {
    #[serde(default)]
    pub uuid: String,
    blurb: String,
    #[serde(default)]
    categories: Vec<String>,
    #[serde(default)]
    categoriesOld: Vec<String>,
    #[serde(default)]
    categoryLifespans: HashMap<String, Vec<gem_store_catalog_categoryLifespans_items>>,
    #[serde(default)]
    categoryLifespansOld: Vec<gem_store_catalog_categoryLifespans_old>,
    contentGuid: Option<String>,
    #[serde(default)]
    contents: Vec<gem_store_catalog_contents>,
    dataId: Option<i64>,
    description: String,
    excludedFeatures: Vec<i64>,
    firstAdded: Option<String>,
    #[serde(default)]
    galleryHashes: HashMap<String, String>,
    gemPrice: Option<i64>,
    gemStoreBannerItem: Option<String>,
    giftable: Option<bool>,
    hide: Option<bool>,
    imageHash: String,
    itemGuid: Option<String>,
    latestEndDate: Option<String>,
    latestStartDate: Option<String>,
    name: String,
    #[serde(default)]
    passwords: HashMap<String,String>,
    randomchance: Option<bool>,
    requiredFeatures: Vec<i64>,
    requirementMissing: String,
    returning: Option<bool>,
    sku: Option<i64>,
    // cannot have a field named type in rust
    #[serde(rename = "type")]
    item_type: String,
}

impl GemStoreCatalog {
    fn new() -> Self{
        Self::default()
    }

    pub fn merge(self, other: &Self) -> Self {
        let mut result = self;


        {
            // hashset saves us from having to sort later
            let mut category_lifespans_old = HashSet::new();

            // fill in teh categories from teh past pulls
            for item in &other.categoryLifespansOld {
                category_lifespans_old.insert(item.to_owned());
            }

            // now create new ones
            for (category, value) in &result.categoryLifespans {
                for timeframe in value {
                    let end = match &timeframe.end{
                        None => { timeframe.start.to_owned() }
                        Some(x) => {x.to_owned()}
                    };
                    category_lifespans_old.insert(gem_store_catalog_categoryLifespans_old {
                        category: category.to_owned(),
                        start: timeframe.start.to_owned(),
                        end,
                    });
                }
            }

            result.categoryLifespansOld = category_lifespans_old.into_iter().collect();
        }

        {
            if other.latestStartDate.is_some() {
                result.latestStartDate = other.latestStartDate.to_owned();
            }
            if other.latestEndDate.is_some() {
                result.latestEndDate = other.latestEndDate.to_owned();
            }

            if !result.categoryLifespansOld.is_empty() {
                result.categoryLifespansOld.sort_by(|a, b| { a.start.cmp(&b.start) });

                if let Some(x) = result.categoryLifespansOld.first(){
                    result.latestStartDate = Some(x.start.to_owned());
                    result.latestEndDate = Some(x.end.to_owned());
                }
            }
        }

        {
            // archiving categories since they can shift over time
            let mut categories_old = HashSet::new();

            for category in &other.categoriesOld {
                categories_old.insert(category.to_owned());
            }

            for category in &result.categories {
                categories_old.insert(category.to_owned());
            }

            result.categoriesOld = categories_old.into_iter().collect();
        }

        {
            if other.gemPrice.is_some() {
                result.gemPrice = other.gemPrice.to_owned();
            }
        }

        result
    }
}

impl GetID for GemStoreCatalog {
    fn get_table_details(&self) -> TableDetails {
        TableDetails {
            index: "uuid".to_string(),
            index_value: GetIDTypes::S(self.uuid.to_string()),
            table: "Gem_Store_Catalog".to_string(),
        }
    }
    fn new() -> Self {
        Self::default()
    }
}

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Eq, Default)]
pub struct GemStoreCategories {
    #[serde(default)]
    pub uuid: String,
    addendum: String,
    childCategories: Vec<String>,
    childLifespans: Option<HashMap<String, Vec<gem_store_categories_childLifespans_element>>>,
    description: String,
    displayname: String,
    featuredItemLifespan: Option<HashMap<String, Vec<gem_store_categories_childLifespans_element>>>,
    featuredItems: Vec<String>,
    firstAdded: Option<String>,
    name: String,
    parentCategories: Vec<String>,
}

impl GetID for GemStoreCategories {
    fn get_table_details(&self) -> TableDetails {
        TableDetails {
            index: "uuid".to_string(),
            index_value: GetIDTypes::S(self.uuid.to_string()),
            table: "Gem_Store_Categories".to_string(),
        }
    }

    fn new() -> Self {
        Self::default()
    }
}

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Eq)]
pub struct GemStoreIndex {
    pub build: i64,
    #[serde(default)]
    pub items: Vec<String>,
}

impl GetID for GemStoreIndex {
    fn get_table_details(&self) -> TableDetails {
        TableDetails {
            index: "build".to_string(),
            index_value: GetIDTypes::I(self.build),
            table: "Gem_Store_Index".to_string(),
        }
    }

    fn new() -> Self {
        Self {
            build: 0,
            items: vec![],
        }
    }
}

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
    fn get_table_details(&self) -> TableDetails {
        TableDetails {
            index: "id".to_string(),
            index_value: GetIDTypes::I(self.id),
            table: "Currencies".to_string(),
        }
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
    fn get_table_details(&self) -> TableDetails {
        TableDetails {
            index: "id".to_string(),
            index_value: GetIDTypes::I(self.id),
            table: "Achievements".to_string(),
        }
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
pub struct Skin {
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
    fn get_table_details(&self) -> TableDetails {
        TableDetails {
            index: "id".to_string(),
            index_value: GetIDTypes::I(self.id),
            table: "Skins".to_string(),
        }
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
pub struct ItemStat {
    id: i64,
    attributes: Vec<ItemStatsAttributes>,
    firstAdded: Option<String>,
    lastUpdate: Option<String>,
    name: String,
}

impl GetID for ItemStat {
    fn get_table_details(&self) -> TableDetails {
        TableDetails {
            index: "id".to_string(),
            index_value: GetIDTypes::I(self.id),
            table: "Item_Stats".to_string(),
        }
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
enum TypesArmor {
    Boots  , Coat  , Gloves   , Helm  , HelmAquatic  , Leggings  ,
    Shoulders
}
#[derive(Serialize, Deserialize, Debug)]
enum TypesConsumable {
    AppearanceChange , Booze , Currency  , Food , Generic , Halloween ,
    Immediate , MountRandomUnlock , RandomUnlock , Transmutation ,
    Unlock , UpgradeRemoval , Utility , TeleportToFriend
}

#[derive(Serialize, Deserialize, Debug)]
enum TypesContainer {
    Default  , GiftBox   , Immediate    , OpenUI
}
#[derive(Serialize, Deserialize, Debug)]
enum TypesGathering {
    Foraging, Logging, Mining, Bait, Lure
}

#[derive(Serialize, Deserialize, Debug)]
enum TypesGizmo {
    Default  , ContainerKey     , RentableContractNpc      , UnlimitedConsumable
}


#[derive(Serialize, Deserialize, Debug)]
enum TypesSalvage {
    Salvage
}
#[derive(Serialize, Deserialize, Debug)]
enum TypesTrinket {
    Accessory   , Amulet      , Ring
}

#[derive(Serialize, Deserialize, Debug)]
enum TypesUpgrade  {
    Default    , Gem       , Rune, Sigil
}


#[derive(Serialize, Deserialize, Debug)]
enum TypesWeapon {
    Axe, Dagger, Mace, Pistol, Scepter, Sword,
    Focus, Shield, Torch, Warhorn,
    Greatsword, Hammer, LongBow, Rifle, ShortBow, Staff,
    Harpoon, Speargun, Trident,
    LargeBundle, SmallBundle, Toy, ToyTwoHanded
}

#[derive(Serialize, Deserialize, Debug)]
#[serde(untagged)]
pub enum ItemDetails {
    Gathering {
        #[serde(rename = "type")]
        item_type: TypesGathering,
    },
    Armor{
        #[serde(rename = "type")]
        item_type: TypesArmor,
        weight_class: String,
        defense: i64,
        infusion_slots: Vec<InfusionSlots>,
        attribute_adjustment: f64,
        infix_upgrade: Option<InfixUpgrade>,
        suffix_item_id: Option<i64>,
        secondary_suffix_item_id: String,
        stat_choices: Option<Vec<i64>>,
    },
    Consumable {
        #[serde(rename = "type")]
        item_type: TypesConsumable,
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

    UpgradeComponent {
        #[serde(rename = "type")]
        item_type: TypesUpgrade,
        flags: Vec<String>,
        infusion_upgrade_flags: Vec<String>,
        suffix: String,
        infix_upgrade: InfixUpgrade,
        bonuses: Option<Vec<String>>
    },
    Gizmo {
        #[serde(rename = "type")]
        item_type: TypesGizmo,
        guild_upgrade_id : Option<i64>,
        vendor_ids: Option<Vec<i64>>,
    },
    Container {
        #[serde(rename = "type")]
        item_type: TypesContainer,
    },

    SalvageKit {
        #[serde(rename = "type")]
        item_type: TypesSalvage,
        charges: i64,
    },
    Trinket {
        #[serde(rename = "type")]
        item_type: TypesTrinket,
        infusion_slots: Vec<InfusionSlots>,
        attribute_adjustment: f64,
        infix_upgrade: Option<InfixUpgrade>,
        suffix_item_id: Option<i64>,
        secondary_suffix_item_id: String,
        stat_choices: Option<Vec<i64>>,
    },
    Weapon {
        #[serde(rename = "type")]
        item_type: TypesWeapon,
        damage_type: String,
        min_power : i64,
        max_power : i64,
        defense : i64,
        infusion_slots: Vec<InfusionSlots>,
        attribute_adjustment: f64,
        infix_upgrade: Option<InfixUpgrade>,
        suffix_item_id: Option<i64>,
        secondary_suffix_item_id: String,
        stat_choices: Option<Vec<i64>>,
    },
    Back {
        infusion_slots: Vec<InfusionSlots>,
        attribute_adjustment: f64,
        infix_upgrade: Option<InfixUpgrade>,
        suffix_item_id: Option<i64>,
        secondary_suffix_item_id: String,
        stat_choices: Option<Vec<i64>>,
    },
    Bag {
        size: i64,
        no_sell_or_sort: bool,
    },
    Miniature {
        minipet_id: i64
    }
}

#[derive(Serialize, Deserialize, Debug, Default)]
#[serde(default)]
pub struct Item {
    pub id: i64,

    chat_link: String,
    default_skin: Option<i64>,
    pub description: Option<String>,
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
    pub name: String,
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
    fn get_table_details(&self) -> TableDetails {
        TableDetails {
            index: "id".to_string(),
            index_value: GetIDTypes::I(self.id),
            table: "Item".to_string(),
        }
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
pub struct Recipe {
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
    pub output_item_id: i64,
    output_upgrade_id: Option<i64>,
    time_to_craft_ms: Option<i64>,
    #[serde(rename = "type")]
    item_type: String,
}

impl GetID for Recipe {
    fn get_table_details(&self) -> TableDetails {
        TableDetails {
            index: "id".to_string(),
            index_value: GetIDTypes::I(self.id),
            table: "Recipes".to_string(),
        }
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
pub struct AllInfo {
    // always available
    #[substruct(AllInfoLocale, AllInfoRecipe)]
    pub id: i64,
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
    pub description: Option<String>,

    img: Option<String>,
    img_official: Option<String>,

    level: Option<i64>,

    #[substruct(AllInfoLocale)]
    pub name: Option<String>,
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
    pub craftable: Option<bool>,


    // locales
    #[substruct(AllInfoLocale)]
    pub name_es: Option<String>,
    #[substruct(AllInfoLocale)]
    pub description_es : Option<String>,
    #[substruct(AllInfoLocale)]
    pub name_de: Option<String>,
    #[substruct(AllInfoLocale)]
    pub description_de : Option<String>,
    #[substruct(AllInfoLocale)]
    pub name_fr: Option<String>,
    #[substruct(AllInfoLocale)]
    pub description_fr : Option<String>,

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
    fn get_table_details(&self) -> TableDetails {
        TableDetails {
            index: "id".to_string(),
            index_value: GetIDTypes::I(self.id),
            table: "All_Info".to_string(),
        }
    }

    fn new() -> Self {
        Self::default()
    }
}

impl GetID for AllInfoLocale {

    fn get_table_details(&self) -> TableDetails {
        TableDetails {
            index: "id".to_string(),
            index_value: GetIDTypes::I(self.id),
            table: "All_Info".to_string(),
        }
    }

    fn new() -> Self {
        Self::default()
    }
}

impl GetID for AllInfoRecipe {
    fn get_table_details(&self) -> TableDetails {
        TableDetails {
            index: "id".to_string(),
            index_value: GetIDTypes::I(self.id),
            table: "All_Info".to_string(),
        }
    }

    fn new() -> Self {
        Self::default()
    }
}