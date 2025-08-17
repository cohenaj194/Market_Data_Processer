use std::collections::{HashMap, HashSet};
use std::fmt;
use serde::{de, Deserialize, Deserializer, Serialize};
use serde_json::Value;
use substruct::substruct;
use crate::utils::database::{GetID, GetIDFull, GetIDTypes, TableDetails};

#[derive(Serialize, Deserialize, Debug, Clone)]
pub struct Build {
  pub id: i64,
    pub iso: String,
}

impl GetID for Build {
    fn get_index_value(&self) -> GetIDTypes {
        GetIDTypes::I(self.id)
    }
    fn get_table_details() -> TableDetails {
        TableDetails {
            index: "id".to_string(),
            table: "Build".to_string(),
            indexes: vec!["id".to_string()],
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
#[derive(Serialize, Deserialize, Debug, Default, Clone)]
pub struct GemPrice {
    #[substruct(GemPriceCoins, GemPriceGems)]
  pub iso: String,
    #[substruct(GemPriceCoins, GemPriceGems)]
  pub price: i64,
}

impl GetID for GemPriceCoins {
    fn get_index_value(&self) -> GetIDTypes {
        GetIDTypes::S(self.iso.to_string())
    }
    fn get_table_details() -> TableDetails {
        TableDetails {
            index: "iso".to_string(),
            table: "Gem_Price_Gold".to_string(),
            indexes: vec!["iso".to_string()],
        }
    }

    fn new() -> Self {
        Self::default()
    }
}
impl GetID for GemPriceGems {
    fn get_index_value(&self) -> GetIDTypes {
        GetIDTypes::S(self.iso.to_string())
    }
    fn get_table_details() -> TableDetails {
        TableDetails {
            index: "iso".to_string(),
            table: "Gem_Price_Gem".to_string(),
            indexes: vec!["iso".to_string()],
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
    fn get_index_value(&self) -> GetIDTypes {
        GetIDTypes::S(self.uuid.to_string())
    }
    fn get_table_details() -> TableDetails {
        TableDetails {
            index: "uuid".to_string(),
            table: "Gem_Store_Catalog".to_string(),
            indexes: vec!["uuid".to_string()],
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
    fn get_index_value(&self) -> GetIDTypes {
        GetIDTypes::S(self.uuid.to_string())
    }
    fn get_table_details() -> TableDetails {
        TableDetails {
            index: "uuid".to_string(),
            table: "Gem_Store_Categories".to_string(),
            indexes: vec!["uuid".to_string()],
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
    fn get_index_value(&self) -> GetIDTypes {
        GetIDTypes::I(self.build)
    }
    fn get_table_details() -> TableDetails {
        TableDetails {
            index: "build".to_string(),
            table: "Gem_Store_Index".to_string(),
            indexes: vec!["build".to_string()],
        }
    }

    fn new() -> Self {
        Self {
            build: 0,
            items: vec![],
        }
    }
}

#[derive(Serialize, Deserialize, Debug, Default, Clone)]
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
    fn get_index_value(&self) -> GetIDTypes {
        GetIDTypes::I(self.id)
    }
    fn get_table_details() -> TableDetails {
        TableDetails {
            index: "id".to_string(),
            table: "Currencies".to_string(),
            indexes: vec!["id".to_string()],
        }
    }

    fn new() -> Self {
        Self::default()
    }
}

#[derive(Serialize, Deserialize, Debug, Clone)]
struct AchievementsTiers {
    count: i64,
    points: i64,
}

#[derive(Serialize, Deserialize, Debug, Clone)]
struct AchievementsRewards {
    #[serde(rename = "type")]
    item_type: String,
    id: Option<i64>,
    count: Option<i64>,
    region: Option<String>,
}

#[derive(Serialize, Deserialize, Debug, Default, Clone)]
#[serde(default)]
struct AchievementsBits {
    #[serde(rename = "type")]
    item_type: String,
    id: Option<i64>,
    text: Option<String>,
}

#[derive(Serialize, Deserialize, Debug, Default, Clone)]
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
    fn get_index_value(&self) -> GetIDTypes {
        GetIDTypes::I(self.id)
    }
    fn get_table_details() -> TableDetails {
        TableDetails {
            index: "id".to_string(),
            table: "Achievements".to_string(),
            indexes: vec!["id".to_string()],
        }
    }

    fn new() -> Self {
        Self::default()
    }
}

#[derive(Serialize, Deserialize, Debug, Default, Clone)]
#[serde(default)]
struct SkinsDetailsDyeSlotsDefault {
    color_id: i64,
    material: String,
}

#[derive(Serialize, Deserialize, Debug, Default, Clone)]
#[serde(default)]
struct SkinsDetailsDyeSlots {
    default: Vec<Option<SkinsDetailsDyeSlotsDefault>>,
    overrides: HashMap<String, Vec<Option<SkinsDetailsDyeSlotsDefault>>>,
}

#[derive(Serialize, Deserialize, Debug, Default, Clone)]
#[serde(default)]
struct SkinsDetails {
    damage_type: Option<String>,
    dye_slots: Option<SkinsDetailsDyeSlots>,
}

#[derive(Serialize, Deserialize, Debug, Default, Clone)]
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
    fn get_index_value(&self) -> GetIDTypes {
        GetIDTypes::I(self.id)
    }
    fn get_table_details() -> TableDetails {
        TableDetails {
            index: "id".to_string(),
            table: "Skins".to_string(),
            indexes: vec!["id".to_string()],
        }
    }

    fn new() -> Self {
        Self::default()
    }
}

#[derive(Serialize, Deserialize, Debug, Default, Clone)]
#[serde(default)]
struct ItemStatsAttributes {
    attribute: String,
    multiplier: f64,
    value: i64,
}

#[derive(Serialize, Deserialize, Debug, Default, Clone)]
#[serde(default)]
pub struct ItemStat {
    pub id: i64,
    attributes: Vec<ItemStatsAttributes>,
    firstAdded: Option<String>,
    lastUpdate: Option<String>,
    pub name: String,
}

impl GetID for ItemStat {
    fn get_index_value(&self) -> GetIDTypes {
        GetIDTypes::I(self.id)
    }
    fn get_table_details() -> TableDetails {
        TableDetails {
            index: "id".to_string(),
            table: "Item_Stats".to_string(),
            indexes: vec!["id".to_string()],
        }
    }

    fn new() -> Self {
        Self::default()
    }
}

#[derive(Serialize, Deserialize, Debug, Default, Clone)]
#[serde(default)]
struct ItemUpgrades {
    item_id: i64,
    upgrade: String,
}

#[derive(Serialize, Deserialize, Debug, Default, Clone)]
#[serde(default)]
struct InfusionSlots {
    flags: Vec<String>,
    item_id: Option<i64>
}

#[derive(Serialize, Deserialize, Debug, Default, Clone)]
#[serde(default)]
struct InfixUpgradeAttributes {
    attribute: String,
    modifier: i64,
}

#[derive(Serialize, Deserialize, Debug, Default, Clone)]
#[serde(default)]
struct InfixUpgradeBuff {
    skill_id: i64,
    description: Option<String>
}

#[derive(Serialize, Deserialize, Debug, Default, Clone)]
#[serde(default)]
pub struct InfixUpgrade {
    pub id: i64,
    attributes: Vec<InfixUpgradeAttributes>,
    buff: Option<InfixUpgradeBuff>
}
#[derive(Serialize, Deserialize, Debug, Clone)]
pub enum TypesArmor {
    Boots  , Coat  , Gloves   , Helm  , HelmAquatic  , Leggings  ,
    Shoulders
}
impl fmt::Display for TypesArmor {
    fn fmt(&self, f: &mut fmt::Formatter) -> fmt::Result {
        write!(f, "{:?}", self)
    }
}
#[derive(Serialize, Deserialize, Debug, Clone)]
pub enum TypesConsumable {
    AppearanceChange , Booze , Currency  , Food , Generic , Halloween ,
    Immediate , MountRandomUnlock , RandomUnlock , Transmutation ,
    Unlock , UpgradeRemoval , Utility , TeleportToFriend, ContractNpc
}
impl fmt::Display for TypesConsumable {
    fn fmt(&self, f: &mut fmt::Formatter) -> fmt::Result {
        write!(f, "{:?}", self)
    }
}

#[derive(Serialize, Deserialize, Debug, Clone)]
pub enum TypesContainer {
    Default  , GiftBox   , Immediate    , OpenUI
}
impl fmt::Display for TypesContainer {
    fn fmt(&self, f: &mut fmt::Formatter) -> fmt::Result {
        write!(f, "{:?}", self)
    }
}
#[derive(Serialize, Deserialize, Debug, Clone)]
pub enum TypesGathering {
    Foraging, Logging, Mining, Bait, Lure, Fishing
}
impl fmt::Display for TypesGathering {
    fn fmt(&self, f: &mut fmt::Formatter) -> fmt::Result {
        write!(f, "{:?}", self)
    }
}

#[derive(Serialize, Deserialize, Debug, Clone)]
pub enum TypesGizmo {
    Default  , ContainerKey     , RentableContractNpc      , UnlimitedConsumable
}
impl fmt::Display for TypesGizmo {
    fn fmt(&self, f: &mut fmt::Formatter) -> fmt::Result {
        write!(f, "{:?}", self)
    }
}


#[derive(Serialize, Deserialize, Debug, Clone)]
pub enum TypesSalvage {
    Salvage
}
impl fmt::Display for TypesSalvage {
    fn fmt(&self, f: &mut fmt::Formatter) -> fmt::Result {
        write!(f, "{:?}", self)
    }
}
#[derive(Serialize, Deserialize, Debug, Clone)]
pub enum TypesTrinket {
    Accessory   , Amulet      , Ring
}
impl fmt::Display for TypesTrinket {
    fn fmt(&self, f: &mut fmt::Formatter) -> fmt::Result {
        write!(f, "{:?}", self)
    }
}

#[derive(Serialize, Deserialize, Debug, Clone)]
pub enum TypesUpgrade  {
    Default    , Gem       , Rune, Sigil
}
impl fmt::Display for TypesUpgrade {
    fn fmt(&self, f: &mut fmt::Formatter) -> fmt::Result {
        write!(f, "{:?}", self)
    }
}


#[derive(Serialize, Deserialize, Debug, Clone)]
pub enum TypesWeapon {
    Axe, Dagger, Mace, Pistol, Scepter, Sword,
    Focus, Shield, Torch, Warhorn,
    Greatsword, Hammer, LongBow, Rifle, ShortBow, Staff,
    Harpoon, Speargun, Trident,
    LargeBundle, SmallBundle, Toy, ToyTwoHanded
}
impl fmt::Display for TypesWeapon {
    fn fmt(&self, f: &mut fmt::Formatter) -> fmt::Result {
        write!(f, "{:?}", self)
    }
}

#[derive(Serialize, Deserialize, Debug, Clone)]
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

#[derive(Serialize, Deserialize, Debug, Default, Clone)]
#[serde(default)]
pub struct Item {
    pub id: i64,

    pub chat_link: String,
    pub default_skin: Option<i64>,
    pub description: Option<String>,
    description_de: Option<String>,
    description_es: Option<String>,
    description_fr: Option<String>,

    // not going to map this out entirely

    pub details: Option<ItemDetails>,

    firstAdded: Option<String>,
    lastUpdate: Option<String>,

    pub flags: Vec<String>,
    game_types: Vec<String>,
    pub icon: Option<String>,
    pub level: i64,
    pub name: String,
    name_de: Option<String>,
    name_es: Option<String>,
    name_fr: Option<String>,

    pub rarity: String,
    restrictions: Vec<String>,
    #[serde(rename = "type")]
    pub item_type: String,
    upgrades_from: Vec<ItemUpgrades>,
    upgrades_into: Vec<ItemUpgrades>,
    pub vendor_value: i64,
}

impl GetID for Item {
    fn get_index_value(&self) -> GetIDTypes {
        GetIDTypes::I(self.id)
    }
    fn get_table_details() -> TableDetails {
        TableDetails {
            index: "id".to_string(),
            table: "Item".to_string(),
            indexes: vec!["id".to_string()],
        }
    }

    fn new() -> Self {
        Self::default()
    }
}

#[derive(Serialize, Deserialize, Debug, Default, Clone)]
#[serde(default)]
struct RecipesGuildIngredients {
    count: i64,
    upgrade_id: i64,
}

#[derive(Serialize, Deserialize, Debug, Default, Clone)]
#[serde(default)]
struct RecipesIngredients {
    count: i64,
    item_id: i64,
}

#[derive(Serialize, Deserialize, Debug, Default, Clone)]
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
    fn get_index_value(&self) -> GetIDTypes {
        GetIDTypes::I(self.id)
    }

    fn get_table_details() -> TableDetails {
        TableDetails {
            index: "id".to_string(),
            table: "Recipes".to_string(),
            indexes: vec!["id".to_string()],
        }
    }

    fn new() -> Self {
        Self::default()
    }
}

#[derive(Serialize, Deserialize, Debug, Default, Clone)]
#[serde(default)]
pub struct Cutoff {
    #[serde(rename = "0")]
    pub _0: i64,
    #[serde(rename = "0.0005")]
    pub _0_0005: i64,
    #[serde(rename = "0.001")]
    pub _0_001: i64,
    #[serde(rename = "0.005")]
    pub _0_005: i64,
    #[serde(rename = "0.01")]
    pub  _0_01: i64,
    #[serde(rename = "0.015")]
    pub _0_015: i64,
    #[serde(rename = "0.02")]
    pub _0_02: i64,
    #[serde(rename = "0.05")]
    pub _0_05: i64,
    #[serde(rename = "0.1")]
    pub _0_1: i64,
    #[serde(rename = "0.2")]
    pub _0_2: i64,
    #[serde(rename = "0.25")]
    pub _0_25: i64,
    #[serde(rename = "0.3")]
    pub _0_3: i64,
    #[serde(rename = "0.4")]
    pub _0_4: i64,
    #[serde(rename = "0.5")]
    pub _0_5: i64,
}

#[derive(Serialize, Deserialize, Debug, Default, Clone)]
#[serde(default)]
pub struct AllInfoSnatchIt {
    pub buy: i64,
    pub sell: i64,
    pub quantity: i64,
}

#[derive(Serialize, Deserialize, Debug, Default, Clone)]
#[serde(default)]
pub struct AllInfoSnipeIt {
    pub  buyMin: i64,
    pub buyMax: i64,
    pub  quantity: i64,
    pub  avgBuyPrice: i64,
    pub  sellPrice: i64,
}

#[substruct(AllInfoLocale, AllInfoRecipe, AllInfoStats, AllInfoMarketExisting, AllInfoMarketInsertListings)]
#[derive(Serialize, Deserialize, Debug, Default, Clone)]
#[serde(default)]
pub struct AllInfo {
    // always available
    #[substruct(AllInfoLocale, AllInfoRecipe, AllInfoStats, AllInfoMarketExisting, AllInfoMarketInsertListings)]
    pub id: i64,

    // from the flags on teh offical wiki
    // https://wiki.guildwars2.com/wiki/API:2/items#Parameters
    #[substruct(AllInfoStats)]
    pub AccountBindOnUse: Option<bool>,
    #[substruct(AllInfoStats, AllInfoMarketInsertListings)]
    pub AccountBound: Option<bool>,
    #[substruct(AllInfoStats)]
    pub Attuned: Option<bool>,
    #[substruct(AllInfoStats)]
    pub BulkConsume: Option<bool>,
    #[substruct(AllInfoStats)]
    pub DeleteWarning: Option<bool>,
    #[substruct(AllInfoStats)]
    pub HideSuffix : Option<bool>,
    #[substruct(AllInfoStats)]
    pub Infused : Option<bool>,
    #[substruct(AllInfoStats)]
    pub MonsterOnly: Option<bool>,
    #[substruct(AllInfoStats)]
    pub NoMysticForge: Option<bool>,
    #[substruct(AllInfoStats)]
    pub NoSalvage: Option<bool>,
    #[substruct(AllInfoStats)]
    pub NoSell: Option<bool>,
    #[substruct(AllInfoStats)]
    pub NotUpgradeable : Option<bool>,
    #[substruct(AllInfoStats)]
    pub NoUnderwater : Option<bool>,
    #[substruct(AllInfoStats)]
    pub SoulbindOnAcquire : Option<bool>,
    #[substruct(AllInfoStats)]
    pub SoulBindOnUse: Option<bool>,
    #[substruct(AllInfoStats)]
    pub Tonic: Option<bool>,
    #[substruct(AllInfoStats)]
    pub Unique: Option<bool>,


    #[substruct(AllInfoStats)]
    pub charm: Option<String>,

    #[substruct(AllInfoStats)]
    pub upgrade1: Option<i64>,

    #[substruct(AllInfoStats)]
    pub upgrade2: Option<i64>,

    #[substruct(AllInfoStats)]
    pub binding: Option<String>,


    #[substruct(AllInfoStats)]
    pub chat_link: Option<String>,

    #[substruct(AllInfoLocale, AllInfoStats)]
    pub description: Option<String>,

    #[substruct(AllInfoStats)]
    pub img: Option<String>,

    #[substruct(AllInfoStats)]
    pub img_official: Option<String>,


    #[substruct(AllInfoStats)]
    pub level: Option<i64>,

    #[substruct(AllInfoLocale, AllInfoStats)]
    pub name: Option<String>,

    #[substruct(AllInfoStats)]
    pub rarity: Option<String>,

    #[substruct(AllInfoStats)]
    #[serde(rename = "type")]
    pub item_type: Option<String>,

    #[substruct(AllInfoStats)]
    pub vendor_value: Option<i64>,

    #[substruct(AllInfoStats)]
    pub   weaponType: Option<String>,

    #[substruct(AllInfoStats)]
    pub default_skin: Option<i64>,

    #[substruct(AllInfoStats)]
    pub   statID: Option<i64>,

    #[substruct(AllInfoStats)]
    pub   statName: Option<String>,

    #[substruct(AllInfoStats)]
    pub  weight: Option<String>,

    pub firstAdded: Option<String>,
    #[substruct(AllInfoMarketInsertListings)]
    pub lastUpdate: Option<String>,

    #[substruct(AllInfoMarketInsertListings)]
    pub marketable: Option<bool>,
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

    #[substruct(AllInfoMarketInsertListings)]
    pub  sell_listings: Option<i64>,
    #[substruct(AllInfoMarketInsertListings)]
    pub     sell_price: Option<i64>,
    #[substruct(AllInfoMarketInsertListings)]
    pub sell_quantity: Option<i64>,

    #[substruct(AllInfoMarketInsertListings)]
    pub profit: Option<i64>,
    #[substruct(AllInfoMarketInsertListings)]
    pub roi: Option<f64>,

    #[substruct(AllInfoMarketInsertListings)]
    pub    snatchIt: AllInfoSnatchIt,
    #[substruct(AllInfoMarketInsertListings)]
    pub    snipeIt: Option<AllInfoSnipeIt>,

    #[substruct(AllInfoMarketInsertListings)]
    pub    buy_listings: Option<i64>,
    #[substruct(AllInfoMarketInsertListings)]
    pub    buy_price: Option<i64>,
    #[substruct(AllInfoMarketInsertListings)]
    pub   buy_quantity: Option<i64>,

    #[substruct(AllInfoMarketExisting, AllInfoMarketInsertListings)]
    pub    buy_cutoff_price: Option<Cutoff>,
    #[substruct(AllInfoMarketExisting, AllInfoMarketInsertListings)]
    pub   sell_cutoff_price: Option<Cutoff>,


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


fn all_info_table_details() -> TableDetails {
    TableDetails {
        index: "id".to_string(),
        table: "All_Info".to_string(),
        indexes: vec![
            "id".to_string(),
            "name".to_string(),
            "firstAdded".to_string(),
            "marketable".to_string()
        ],
    }
}

impl GetID for AllInfo {
    fn get_index_value(&self) -> GetIDTypes {
        GetIDTypes::I(self.id)
    }
    fn get_table_details() -> TableDetails {
        all_info_table_details()
    }

    fn new() -> Self {
        Self::default()
    }
}

impl GetID for AllInfoLocale {

    fn get_index_value(&self) -> GetIDTypes {
        GetIDTypes::I(self.id)
    }

    fn get_table_details() -> TableDetails {
        all_info_table_details()
    }

    fn new() -> Self {
        Self::default()
    }
}

impl GetID for AllInfoRecipe {

    fn get_index_value(&self) -> GetIDTypes {
        GetIDTypes::I(self.id)
    }
    fn get_table_details() -> TableDetails {
        all_info_table_details()
    }

    fn new() -> Self {
        Self::default()
    }
}

impl GetID for AllInfoStats {
    fn get_index_value(&self) -> GetIDTypes {
        GetIDTypes::I(self.id)
    }

    fn get_table_details() -> TableDetails {
        all_info_table_details()
    }

    fn new() -> Self {
        Self::default()
    }
}

impl GetID for AllInfoMarketExisting {
    fn get_index_value(&self) -> GetIDTypes {
        GetIDTypes::I(self.id)
    }

    fn get_table_details() -> TableDetails {
        all_info_table_details()
    }

    fn new() -> Self {
        Self::default()
    }
}

impl GetID for AllInfoMarketInsertListings {
    fn get_index_value(&self) -> GetIDTypes {
        GetIDTypes::I(self.id)
    }

    fn get_table_details() -> TableDetails {
        all_info_table_details()
    }

    fn new() -> Self {
        Self::default()
    }
}


#[derive(Serialize, Deserialize, Debug, Default, Clone)]
#[serde(default)]
pub struct MarketMinute {
    pub id: String,
    pub date: String,
    pub deleteDate: i64,
    pub itemID: i64,

    pub iso: String,
    pub lastUpdate: String,

    pub    buy_listings: i64,
    pub    buy_price: i64,
    pub    buy_quantity: i64,

    pub   buy_cutoff_price_before: Cutoff,
    pub    buy_cutoff_price_after: Cutoff,
    pub   buy_cutoff_qty_before: Cutoff,
    pub    buy_cutoff_qty_after: Cutoff,

    pub   sell_listings: i64,
    pub    sell_price: i64,
    pub   sell_quantity: i64,

    pub   sell_cutoff_price_before: Cutoff,
    pub   sell_cutoff_price_after: Cutoff,
    pub    sell_cutoff_qty_before: Cutoff,
    pub   sell_cutoff_qty_after: Cutoff,
}

impl GetID for MarketMinute {
    fn get_index_value(&self) -> GetIDTypes {
        GetIDTypes::S(self.id.to_owned())
    }

    fn get_table_details() -> TableDetails {
        TableDetails {
            index: "id".to_string(),
            table: "Market_Minute".to_string(),
            indexes: vec!["id".to_string(),"date".to_string(),"deleteDate".to_string(),"itemID".to_string()],
        }
    }

    fn new() -> Self {
        Self::default()
    }
}

#[substruct(MarketHour, MarketDay, MarketMerged)]
#[derive(Serialize, Deserialize, Debug, Default, Clone)]
#[serde(default)]
pub struct MarketBase {
    // always available
    #[substruct(MarketHour, MarketDay, MarketMerged)]
    pub id: String,

    #[substruct(MarketHour, MarketMerged)]
   pub  deleteDate: i64,
    
#[substruct(MarketHour, MarketDay, MarketMerged)]
pub     date: String,
#[substruct(MarketHour, MarketDay, MarketMerged)]
pub     itemID: i64,
#[substruct(MarketHour, MarketDay, MarketMerged)]
pub     count: i64,
#[substruct(MarketHour, MarketDay, MarketMerged)]
pub 
    buy_count: i64,
#[substruct(MarketHour, MarketDay, MarketMerged)]
pub     buy_delisted: i64,
#[substruct(MarketHour, MarketDay, MarketMerged)]
pub     buy_listed: i64,
#[substruct(MarketHour, MarketDay, MarketMerged)]
pub     buy_price_avg: f64,
#[substruct(MarketHour, MarketDay, MarketMerged)]
pub     buy_price_max: i64,
#[substruct(MarketHour, MarketDay, MarketMerged)]
pub     buy_price_min: i64,
#[substruct(MarketHour, MarketDay, MarketMerged)]
pub     buy_price_stdev: f64,
#[substruct(MarketHour, MarketDay, MarketMerged)]
pub     buy_quantity_avg: f64,
#[substruct(MarketHour, MarketDay, MarketMerged)]
pub     buy_quantity_max: i64,
#[substruct(MarketHour, MarketDay, MarketMerged)]
pub     buy_quantity_min: i64,
#[substruct(MarketHour, MarketDay, MarketMerged)]
pub     buy_quantity_stdev: f64,
#[substruct(MarketHour, MarketDay, MarketMerged)]
pub     buy_sold: i64,
#[substruct(MarketHour, MarketDay, MarketMerged)]
pub     buy_value: i64,
#[substruct(MarketHour, MarketDay, MarketMerged)]
pub 
    sell_count: i64,
#[substruct(MarketHour, MarketDay, MarketMerged)]
pub     sell_delisted: i64,
#[substruct(MarketHour, MarketDay, MarketMerged)]
pub     sell_delisted_value: i64,
#[substruct(MarketHour, MarketDay, MarketMerged)]
pub     sell_listed: i64,
#[substruct(MarketHour, MarketDay, MarketMerged )]
pub     sell_price_avg: f64,
#[substruct(MarketHour, MarketDay, MarketMerged )]
pub     sell_price_max: i64,
#[substruct(MarketHour, MarketDay, MarketMerged )]
pub     sell_price_min: i64,
#[substruct(MarketHour, MarketDay, MarketMerged )]
pub     sell_price_stdev: f64,
#[substruct(MarketHour, MarketDay, MarketMerged )]
pub     sell_quantity_avg: f64,
#[substruct(MarketHour, MarketDay, MarketMerged )]
pub     sell_quantity_max: i64,
#[substruct(MarketHour, MarketDay, MarketMerged )]
pub     sell_quantity_min: i64,
#[substruct(MarketHour, MarketDay, MarketMerged )]
pub     sell_quantity_stdev: f64,
#[substruct(MarketHour, MarketDay, MarketMerged )]
pub     sell_sold: i64,
#[substruct(MarketHour, MarketDay, MarketMerged )]
pub     sell_value: i64,


    // for MarketMerged
    #[substruct(MarketMerged )]
 pub    buy_price: i64,
#[substruct(MarketMerged )]
pub    sell_price: i64,
#[substruct(MarketMerged )]
pub    buy_quantity: i64,
#[substruct(MarketMerged )]
pub    sell_quantity: i64,

#[substruct(MarketMerged )]
pub  buy_quantity_array_min_max:Vec<i64>,
#[substruct(MarketMerged )]
pub    buy_quantity_array_avg_sd:Vec<f64>,
#[substruct(MarketMerged )]
pub  buy_price_array_min_max:Vec<i64>,
#[substruct(MarketMerged )]
pub    buy_price_array_avg_sd:Vec<f64>,

#[substruct(MarketMerged )]
pub  sell_price_array_min_max:Vec<i64>,
#[substruct(MarketMerged )]
pub    sell_price_array_avg_sd:Vec<f64>,
#[substruct(MarketMerged )]
pub  sell_quantity_array_min_max:Vec<i64>,
#[substruct(MarketMerged )]
pub    sell_quantity_array_avg_sd:Vec<f64>,
    #[substruct(MarketMerged )]
  pub  keep: bool,
}

impl GetID for MarketHour {
    fn get_index_value(&self) -> GetIDTypes {
        GetIDTypes::S(self.id.to_owned())
    }

    fn get_table_details() -> TableDetails {
        TableDetails{
            index: "id".to_string(),
            table: "Market_Hour".to_string(),
            indexes: vec!["id".to_string(), "date".to_string(), "deleteDate".to_string(), "itemID".to_string()],
        }
    }

    fn new() -> Self {
        Self::default()
    }
}

impl GetID for MarketDay {
    fn get_index_value(&self) -> GetIDTypes {
        GetIDTypes::S(self.id.to_owned())
    }

    fn get_table_details() -> TableDetails {
        TableDetails{
            index: "id".to_string(),
            table: "Market_Hour".to_string(),
            indexes: vec!["id".to_string(), "date".to_string(), "itemID".to_string()],
        }
    }

    fn new() -> Self {
        Self::default()
    }
}

#[derive(Serialize, Deserialize, Debug, Default, Clone)]
#[serde(default)]
pub struct MarketTotal {
   pub date: String,
pub   count: i64,
pub buy_delisted: i64,
pub    buy_listed: i64,
pub    buy_sold: i64,
pub    buy_value: i64,
pub sell_delisted: i64,
pub    sell_delisted_value: i64,
pub    sell_listed: i64,
pub    sell_sold: i64,
pub    sell_value: i64,
}

impl GetID for MarketTotal {
    fn get_index_value(&self) -> GetIDTypes {
        GetIDTypes::S(self.date.to_owned())
    }

    fn get_table_details() -> TableDetails {
        TableDetails {
            index: "date".to_string(),
            table: "Market_Total".to_string(),
            indexes: vec!["date".to_string()],
        }
    }

    fn new() -> Self {
        Self::default()
    }
}


pub enum Tables {
    Build(Build),
    GemPriceCoins(GemPriceCoins),
    GemPriceGems(GemPriceGems),
    GemStoreCatalog(GemStoreCatalog),
    GemStoreCategories(GemStoreCategories),
    GemStoreIndex(GemStoreIndex),
    Currency(Currency),
    Achievement(Achievement),
    Skin(Skin),
    ItemStat(ItemStat),
    Item(Item),
    Recipe(Recipe),
    AllInfo(AllInfo),
    AllInfoLocale(AllInfoLocale),
    AllInfoRecipe(AllInfoRecipe),
    AllInfoStats(AllInfoStats),
    MarketMinute(MarketMinute),
    MarketHour(MarketHour),
    MarketDay(MarketDay),
    MarketTotal(MarketTotal),
}


fn get_tables_sub<T: GetIDFull>() -> T {
    T::new()
}
pub fn get_tables() -> Vec<Tables>{
    let mut tables = vec![
        Tables::Build(get_tables_sub::<Build>()),
        Tables::GemPriceCoins(get_tables_sub::<GemPriceCoins>()),
        Tables::GemPriceGems(get_tables_sub::<GemPriceGems>()),
        Tables::GemStoreCatalog(get_tables_sub::<GemStoreCatalog>()),
        Tables::GemStoreCategories(get_tables_sub::<GemStoreCategories>()),
        Tables::GemStoreIndex(get_tables_sub::<GemStoreIndex>()),
        Tables::Currency(get_tables_sub::<Currency>()),
        Tables::Achievement(get_tables_sub::<Achievement>()),
        Tables::Skin(get_tables_sub::<Skin>()),
        Tables::ItemStat(get_tables_sub::<ItemStat>()),
        Tables::Item(get_tables_sub::<Item>()),
        Tables::Recipe(get_tables_sub::<Recipe>()),
        Tables::AllInfo(get_tables_sub::<AllInfo>()),
        Tables::AllInfoLocale(get_tables_sub::<AllInfoLocale>()),
        Tables::AllInfoRecipe(get_tables_sub::<AllInfoRecipe>()),
        Tables::AllInfoStats(get_tables_sub::<AllInfoStats>()),
        Tables::MarketMinute(get_tables_sub::<MarketMinute>()),
        Tables::MarketHour(get_tables_sub::<MarketHour>()),
        Tables::MarketDay(get_tables_sub::<MarketDay>()),
        Tables::MarketTotal(get_tables_sub::<MarketTotal>()),
    ];

    tables
}