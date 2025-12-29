// Needed because for some reason the generics arent being analysied
// #![allow(dead_code)]

use crate::utils::database::{GetID, GetIDFull, GetIDTypes, TableDetails};
use serde::{Deserialize, Deserializer, Serialize};
use std::{
  collections::{HashMap, HashSet},
  fmt,
};
use struct_field_names_as_array::FieldNamesAsSlice;
use substruct::substruct;

#[derive(Serialize, Deserialize, Debug, Clone, FieldNamesAsSlice)]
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
    Self {
      id: 0,
      iso: "".to_string(),
    }
  }
}

#[substruct(GemPriceCoins, GemPriceGems)]
#[derive(Serialize, Deserialize, Debug, Default, Clone, FieldNamesAsSlice)]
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
struct GemStoreCatalogCategoryLifespansItems {
  pub start: String,
  pub end: Option<String>,
}

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Eq, Hash)]
struct GemStoreCatalogCategoryLifespansOld {
  pub category: String,
  pub start: String,
  pub end: String,
}

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Eq, Hash)]
struct GemStoreCatalogContents {
  #[serde(rename = "disablePreview")]
  pub disable_preview: bool,
  pub guid: String,
  pub quantity: i64,
}

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Eq)]
struct GemStoreCategoriesChildLifespansElement {
  start: String,
  end: Option<String>,
}

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Eq, Default, FieldNamesAsSlice)]
#[serde(default)]
pub struct GemStoreCatalog {
  pub uuid: String,
  blurb: String,
  categories: Vec<String>,
  #[serde(rename = "categoriesOld")]
  categories_old: Vec<String>,
  #[serde(rename = "categoryLifespans")]
  category_lifespans: HashMap<String, Vec<GemStoreCatalogCategoryLifespansItems>>,
  #[serde(rename = "categoryLifespansOld")]
  category_lifespans_old: Vec<GemStoreCatalogCategoryLifespansOld>,
  #[serde(rename = "contentGuid")]
  content_guid: Option<String>,
  contents: Vec<GemStoreCatalogContents>,
  #[serde(rename = "dataId")]
  data_id: Option<i64>,
  description: String,
  #[serde(rename = "excludedFeatures")]
  excluded_features: Vec<i64>,
  #[serde(rename = "firstAdded")]
  first_added: Option<String>,
  #[serde(rename = "galleryHashes")]
  gallery_hashes: HashMap<String, String>,
  #[serde(rename = "gemPrice")]
  gem_price: Option<i64>,
  #[serde(rename = "gemStoreBannerItem")]
  gem_store_banner_item: Option<String>,
  giftable: Option<bool>,
  hide: Option<bool>,
  #[serde(rename = "imageHash")]
  image_hash: String,
  #[serde(rename = "itemGuid")]
  item_guid: Option<String>,
  #[serde(rename = "latestEndDate")]
  latest_end_date: Option<String>,
  #[serde(rename = "latestStartDate")]
  latest_start_date: Option<String>,
  name: String,
  passwords: HashMap<String, String>,
  #[serde(rename = "randomchance")]
  random_chance: Option<bool>,
  #[serde(rename = "requiredFeatures")]
  required_features: Vec<i64>,
  #[serde(rename = "requirementMissing")]
  requirement_missing: String,
  returning: Option<bool>,
  sku: Option<i64>,
  // cannot have a field named type in rust
  #[serde(rename = "type")]
  item_type: String,
}

impl GemStoreCatalog {
  pub fn merge(self, other: &Self) -> Self {
    let mut result = self;

    {
      // hashset saves us from having to sort later
      let mut category_lifespans_old = HashSet::new();

      // fill in teh categories from teh past pulls
      for item in &other.category_lifespans_old {
        category_lifespans_old.insert(item.to_owned());
      }

      // now create new ones
      for (category, value) in &result.category_lifespans {
        for timeframe in value {
          let end = match &timeframe.end {
            None => timeframe.start.to_owned(),
            Some(x) => x.to_owned(),
          };
          category_lifespans_old.insert(GemStoreCatalogCategoryLifespansOld {
            category: category.to_owned(),
            start: timeframe.start.to_owned(),
            end,
          });
        }
      }

      result.category_lifespans_old = category_lifespans_old.into_iter().collect();
    }

    {
      if other.latest_start_date.is_some() {
        result.latest_start_date = other.latest_start_date.to_owned();
      }
      if other.latest_end_date.is_some() {
        result.latest_end_date = other.latest_end_date.to_owned();
      }

      if !result.category_lifespans_old.is_empty() {
        result.category_lifespans_old.sort_by(|a, b| a.start.cmp(&b.start));

        if let Some(x) = result.category_lifespans_old.first() {
          result.latest_start_date = Some(x.start.to_owned());
          result.latest_end_date = Some(x.end.to_owned());
        }
      }
    }

    {
      // archiving categories since they can shift over time
      let mut categories_old = HashSet::new();

      for category in &other.categories_old {
        categories_old.insert(category.to_owned());
      }

      for category in &result.categories {
        categories_old.insert(category.to_owned());
      }

      result.categories_old = categories_old.into_iter().collect();
    }

    {
      if other.gem_price.is_some() {
        result.gem_price = other.gem_price.to_owned();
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

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Eq, Default, FieldNamesAsSlice)]
#[serde(default)]
pub struct GemStoreCategories {
  pub uuid: String,
  addendum: String,
  #[serde(rename = "childCategories")]
  child_categories: Vec<String>,
  #[serde(rename = "childLifespans")]
  child_lifespans: Option<HashMap<String, Vec<GemStoreCategoriesChildLifespansElement>>>,
  description: String,
  #[serde(rename = "displayname")]
  display_name: String,
  #[serde(rename = "featuredItemLifespan")]
  featured_item_lifespan: Option<HashMap<String, Vec<GemStoreCategoriesChildLifespansElement>>>,
  #[serde(rename = "featuredItems")]
  featured_items: Vec<String>,
  #[serde(rename = "firstAdded")]
  first_added: Option<String>,
  name: String,
  #[serde(rename = "parentCategories")]
  parent_categories: Vec<String>,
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

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Eq, FieldNamesAsSlice)]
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

#[derive(Serialize, Deserialize, Debug, Default, Clone, FieldNamesAsSlice)]
pub struct Currency {
  id: i64,
  description: String,
  icon: String,
  name: String,
  order: i64,
  #[serde(rename = "firstAdded")]
  first_added: Option<String>,
  #[serde(rename = "lastUpdate")]
  last_update: Option<String>,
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

#[derive(Serialize, Deserialize, Debug, Default, Clone, FieldNamesAsSlice)]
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
  #[serde(rename = "firstAdded")]
  first_added: Option<String>,
  #[serde(rename = "lastUpdate")]
  last_update: Option<String>,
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

#[derive(Serialize, Deserialize, Debug, Default, Clone, FieldNamesAsSlice)]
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
  #[serde(rename = "firstAdded")]
  first_added: Option<String>,
  #[serde(rename = "lastUpdate")]
  last_update: Option<String>,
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

#[derive(Serialize, Deserialize, Debug, Default, Clone, FieldNamesAsSlice)]
#[serde(default)]
pub struct ItemStat {
  pub id: i64,
  attributes: Vec<ItemStatsAttributes>,
  #[serde(rename = "firstAdded")]
  first_added: Option<String>,
  #[serde(rename = "lastUpdate")]
  last_update: Option<String>,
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
pub struct InfusionSlots {
  flags: Vec<String>,
  item_id: Option<i64>,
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
  description: Option<String>,
}

#[derive(Serialize, Deserialize, Debug, Default, Clone)]
#[serde(default)]
pub struct InfixUpgrade {
  pub id: i64,
  attributes: Vec<InfixUpgradeAttributes>,
  buff: Option<InfixUpgradeBuff>,
}
#[derive(Serialize, Deserialize, Debug, Clone)]
pub enum TypesArmor {
  Boots,
  Coat,
  Gloves,
  Helm,
  HelmAquatic,
  Leggings,
  Shoulders,
}
impl fmt::Display for TypesArmor {
  fn fmt(&self, f: &mut fmt::Formatter) -> fmt::Result {
    write!(f, "{self:?}")
  }
}
#[derive(Serialize, Deserialize, Debug, Clone)]
pub enum TypesConsumable {
  AppearanceChange,
  Booze,
  Currency,
  Food,
  Generic,
  Halloween,
  Immediate,
  MountRandomUnlock,
  RandomUnlock,
  Transmutation,
  Unlock,
  UpgradeRemoval,
  Utility,
  TeleportToFriend,
  ContractNpc,
}
impl fmt::Display for TypesConsumable {
  fn fmt(&self, f: &mut fmt::Formatter) -> fmt::Result {
    write!(f, "{self:?}")
  }
}

#[derive(Serialize, Deserialize, Debug, Clone)]
pub enum TypesContainer {
  Default,
  GiftBox,
  Immediate,
  OpenUI,
}
impl fmt::Display for TypesContainer {
  fn fmt(&self, f: &mut fmt::Formatter) -> fmt::Result {
    write!(f, "{self:?}")
  }
}
#[derive(Serialize, Deserialize, Debug, Clone)]
pub enum TypesGathering {
  Foraging,
  Logging,
  Mining,
  Bait,
  Lure,
  Fishing,
}
impl fmt::Display for TypesGathering {
  fn fmt(&self, f: &mut fmt::Formatter) -> fmt::Result {
    write!(f, "{self:?}")
  }
}

#[derive(Serialize, Deserialize, Debug, Clone)]
pub enum TypesGizmo {
  Default,
  ContainerKey,
  RentableContractNpc,
  UnlimitedConsumable,
}
impl fmt::Display for TypesGizmo {
  fn fmt(&self, f: &mut fmt::Formatter) -> fmt::Result {
    write!(f, "{self:?}")
  }
}

#[derive(Serialize, Deserialize, Debug, Clone)]
pub enum TypesSalvage {
  Salvage,
}
impl fmt::Display for TypesSalvage {
  fn fmt(&self, f: &mut fmt::Formatter) -> fmt::Result {
    write!(f, "{self:?}")
  }
}
#[derive(Serialize, Deserialize, Debug, Clone)]
pub enum TypesTrinket {
  Accessory,
  Amulet,
  Ring,
}
impl fmt::Display for TypesTrinket {
  fn fmt(&self, f: &mut fmt::Formatter) -> fmt::Result {
    write!(f, "{self:?}")
  }
}

#[derive(Serialize, Deserialize, Debug, Clone)]
pub enum TypesUpgrade {
  Default,
  Gem,
  Rune,
  Sigil,
}
impl fmt::Display for TypesUpgrade {
  fn fmt(&self, f: &mut fmt::Formatter) -> fmt::Result {
    write!(f, "{self:?}")
  }
}

#[derive(Serialize, Deserialize, Debug, Clone)]
pub enum TypesWeapon {
  Axe,
  Dagger,
  Mace,
  Pistol,
  Scepter,
  Sword,
  Focus,
  Shield,
  Torch,
  Warhorn,
  Greatsword,
  Hammer,
  LongBow,
  Rifle,
  ShortBow,
  Staff,
  Harpoon,
  Speargun,
  Trident,
  LargeBundle,
  SmallBundle,
  Toy,
  ToyTwoHanded,
}
impl fmt::Display for TypesWeapon {
  fn fmt(&self, f: &mut fmt::Formatter) -> fmt::Result {
    write!(f, "{self:?}")
  }
}

#[derive(Serialize, Deserialize, Debug, Clone)]
#[serde(untagged)]
pub enum ItemDetails {
  Gathering {
    #[serde(rename = "type")]
    item_type: TypesGathering,
  },
  Armor {
    #[serde(rename = "type")]
    item_type: TypesArmor,
    weight_class: String,
    defense: i64,
    infusion_slots: Vec<InfusionSlots>,
    attribute_adjustment: Option<f64>,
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
    color_id: Option<i64>,
    recipe_id: Option<i64>,
    extra_recipe_ids: Option<Vec<i64>>,
    guild_upgrade_id: Option<i64>,
    apply_count: Option<i64>,
    name: Option<String>,
    icon: Option<String>,
    skins: Option<Vec<i64>>,
  },

  UpgradeComponent {
    #[serde(rename = "type")]
    item_type: TypesUpgrade,
    flags: Vec<String>,
    infusion_upgrade_flags: Vec<String>,
    suffix: String,
    infix_upgrade: InfixUpgrade,
    bonuses: Option<Vec<String>>,
  },
  Gizmo {
    #[serde(rename = "type")]
    item_type: TypesGizmo,
    guild_upgrade_id: Option<i64>,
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
    min_power: i64,
    max_power: i64,
    defense: i64,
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
    minipet_id: i64,
  },
}

#[derive(Serialize, Deserialize, Debug, Default, Clone, FieldNamesAsSlice)]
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

  #[serde(rename = "firstAdded")]
  first_added: Option<String>,
  #[serde(rename = "lastUpdate")]
  last_update: Option<String>,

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
pub struct RecipesIngredients {
  pub count: i64,
  pub item_id: i64,
}

#[derive(Serialize, Deserialize, Debug, Default, Clone, FieldNamesAsSlice)]
#[serde(default)]
pub struct Recipe {
  pub id: i64,

  achievement_id: Option<i64>,
  chat_link: Option<String>,
  pub disciplines: Vec<String>,
  #[serde(rename = "firstAdded")]
  first_added: Option<String>,
  #[serde(rename = "lastUpdate")]
  pub last_update: Option<String>,
  flags: Option<Vec<String>>,
  guild_ingredients: Option<Vec<RecipesGuildIngredients>>,
  pub ingredients: Vec<RecipesIngredients>,
  min_rating: Option<i64>,
  name: Option<String>,
  pub output_item_count: f64,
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
  pub _0_01: i64,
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
  #[serde(rename = "buyMin")]
  pub buy_min: i64,
  #[serde(rename = "buyMax")]
  pub buy_max: i64,
  pub quantity: i64,
  #[serde(rename = "avgBuyPrice")]
  pub avg_buy_price: f64,
  #[serde(rename = "sellPrice")]
  pub sell_price: i64,
}

pub fn deserialize_f64_as_option_i64<'de, D>(d: D) -> Result<Option<i64>, D::Error>
where
  D: Deserializer<'de>,
{
  if let Ok(x) = f64::deserialize(d) {
    return Ok(Some(x as i64));
  }

  // reset it to 0
  Ok(Some(0))
}

pub fn deserialize_f64_as_i64<'de, D>(d: D) -> Result<i64, D::Error>
where
  D: Deserializer<'de>,
{
  if let Ok(x) = f64::deserialize(d) {
    return Ok(x as i64);
  }

  // reset it to 0
  Ok(0)
}

pub fn deserialize_f64_as_option_f64<'de, D>(d: D) -> Result<Option<f64>, D::Error>
where
  D: Deserializer<'de>,
{
  if let Ok(x) = f64::deserialize(d) {
    return Ok(Some(x));
  }

  // reset it to 0
  Ok(Some(0.0))
}

pub fn deserialize_f64_as_f64<'de, D>(d: D) -> Result<f64, D::Error>
where
  D: Deserializer<'de>,
{
  if let Ok(x) = f64::deserialize(d) {
    return Ok(x);
  }

  // reset it to 0
  Ok(0.0)
}

#[substruct(AllInfoID, AllInfoLocale, AllInfoRecipe, AllInfoStats, AllInfoMarketExisting, AllInfoMarketInsertListings, AllInfoDay, AllInfoMonth)]
#[derive(Serialize, Deserialize, Debug, Default, Clone, FieldNamesAsSlice)]
#[serde(default)]
pub struct AllInfo {
  // always available
  #[substruct(AllInfoID, AllInfoLocale, AllInfoRecipe, AllInfoStats, AllInfoMarketExisting, AllInfoMarketInsertListings, AllInfoDay, AllInfoMonth)]
  pub id: i64,

  // from the flags on teh official wiki
  // https://wiki.guildwars2.com/wiki/API:2/items#Parameters
  #[substruct(AllInfoStats)]
  #[serde(rename = "AccountBindOnUse")]
  pub account_bind_on_use: Option<bool>,
  #[substruct(AllInfoStats, AllInfoMarketInsertListings)]
  #[serde(rename = "AccountBound")]
  pub account_bound: Option<bool>,
  #[substruct(AllInfoStats)]
  #[serde(rename = "Attuned")]
  pub attuned: Option<bool>,
  #[substruct(AllInfoStats)]
  #[serde(rename = "BulkConsume")]
  pub bulk_consume: Option<bool>,
  #[substruct(AllInfoStats)]
  #[serde(rename = "DeleteWarning")]
  pub delete_warning: Option<bool>,
  #[substruct(AllInfoStats)]
  #[serde(rename = "HideSuffix")]
  pub hide_suffix: Option<bool>,
  #[substruct(AllInfoStats)]
  #[serde(rename = "Infused")]
  pub infused: Option<bool>,
  #[substruct(AllInfoStats)]
  #[serde(rename = "MonsterOnly")]
  pub monster_only: Option<bool>,
  #[substruct(AllInfoStats)]
  #[serde(rename = "NoMysticForge")]
  pub no_mystic_forge: Option<bool>,
  #[substruct(AllInfoStats)]
  #[serde(rename = "NoSalvage")]
  pub no_salvage: Option<bool>,
  #[substruct(AllInfoStats)]
  #[serde(rename = "NoSell")]
  pub no_sell: Option<bool>,
  #[substruct(AllInfoStats)]
  #[serde(rename = "NotUpgradeable")]
  pub not_upgradeable: Option<bool>,
  #[substruct(AllInfoStats)]
  #[serde(rename = "NoUnderwater")]
  pub no_underwater: Option<bool>,
  #[substruct(AllInfoStats)]
  #[serde(rename = "SoulbindOnAcquire")]
  pub soulbind_on_acquire: Option<bool>,
  #[substruct(AllInfoStats)]
  #[serde(rename = "SoulBindOnUse")]
  pub soul_bind_on_use: Option<bool>,
  #[substruct(AllInfoStats)]
  #[serde(rename = "Tonic")]
  pub tonic: Option<bool>,
  #[substruct(AllInfoStats)]
  #[serde(rename = "Unique")]
  pub unique: Option<bool>,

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
  #[serde(rename = "weaponType")]
  pub weapon_type: Option<String>,

  #[substruct(AllInfoStats)]
  pub default_skin: Option<i64>,

  #[substruct(AllInfoStats)]
  #[serde(rename = "statID")]
  pub stat_id: Option<i64>,

  #[substruct(AllInfoStats)]
  #[serde(rename = "statName")]
  pub stat_name: Option<String>,

  #[substruct(AllInfoStats)]
  pub weight: Option<String>,

  #[serde(rename = "firstAdded")]
  pub first_added: Option<String>,
  #[substruct(AllInfoMarketInsertListings, AllInfoDay, AllInfoMonth)]
  #[serde(rename = "lastUpdate")]
  pub last_update: Option<String>,

  #[substruct(AllInfoMarketInsertListings)]
  pub marketable: Option<bool>,
  #[substruct(AllInfoRecipe)]
  pub craftable: Option<bool>,

  // locales
  #[substruct(AllInfoLocale)]
  pub name_es: Option<String>,
  #[substruct(AllInfoLocale)]
  pub description_es: Option<String>,
  #[substruct(AllInfoLocale)]
  pub name_de: Option<String>,
  #[substruct(AllInfoLocale)]
  pub description_de: Option<String>,
  #[substruct(AllInfoLocale)]
  pub name_fr: Option<String>,
  #[substruct(AllInfoLocale)]
  pub description_fr: Option<String>,

  ////////////////////////////
  ////////////////////////////
  // market data stuff
  ////////////////////////////
  ////////////////////////////
  #[substruct(AllInfoMarketInsertListings)]
  pub sell_listings: Option<i64>,
  #[substruct(AllInfoMarketInsertListings)]
  pub sell_price: Option<i64>,
  #[substruct(AllInfoMarketInsertListings)]
  pub sell_quantity: Option<i64>,

  #[substruct(AllInfoMarketInsertListings)]
  pub profit: Option<i64>,
  #[substruct(AllInfoMarketInsertListings)]
  pub roi: Option<f64>,

  #[substruct(AllInfoMarketInsertListings)]
  #[serde(rename = "snatchIt")]
  pub snatch_it: AllInfoSnatchIt,
  #[substruct(AllInfoMarketInsertListings)]
  #[serde(rename = "snipeIt")]
  pub snipe_it: Option<AllInfoSnipeIt>,

  #[substruct(AllInfoMarketInsertListings)]
  pub buy_listings: Option<i64>,
  #[substruct(AllInfoMarketInsertListings)]
  pub buy_price: Option<i64>,
  #[substruct(AllInfoMarketInsertListings)]
  pub buy_quantity: Option<i64>,

  #[substruct(AllInfoMarketExisting, AllInfoMarketInsertListings)]
  pub buy_cutoff_price: Option<Cutoff>,
  #[substruct(AllInfoMarketExisting, AllInfoMarketInsertListings)]
  pub sell_cutoff_price: Option<Cutoff>,

  #[substruct(AllInfoMonth)]
  #[serde(rename = "12m_buy_delisted")]
  pub _12m_buy_delisted: Option<i64>,
  #[substruct(AllInfoMonth)]
  #[serde(rename = "12m_buy_listed")]
  pub _12m_buy_listed: Option<i64>,
  #[substruct(AllInfoMonth)]
  #[serde(rename = "12m_buy_sold")]
  pub _12m_buy_sold: Option<i64>,
  #[substruct(AllInfoMonth)]
  #[serde(deserialize_with = "deserialize_f64_as_option_i64")]
  #[serde(rename = "12m_buy_value")]
  pub _12m_buy_value: Option<i64>,
  #[substruct(AllInfoMonth)]
  #[serde(deserialize_with = "deserialize_f64_as_option_i64")]
  #[serde(rename = "12m_buy_price_avg")]
  pub _12m_buy_price_avg: Option<i64>,
  #[substruct(AllInfoMonth)]
  #[serde(deserialize_with = "deserialize_f64_as_option_i64")]
  #[serde(rename = "12m_buy_price_max")]
  pub _12m_buy_price_max: Option<i64>,
  #[substruct(AllInfoMonth)]
  #[serde(deserialize_with = "deserialize_f64_as_option_i64")]
  #[serde(rename = "12m_buy_price_min")]
  pub _12m_buy_price_min: Option<i64>,
  #[substruct(AllInfoMonth)]
  #[serde(deserialize_with = "deserialize_f64_as_option_i64")]
  #[serde(rename = "12m_buy_quantity_avg")]
  pub _12m_buy_quantity_avg: Option<i64>,
  #[substruct(AllInfoMonth)]
  #[serde(deserialize_with = "deserialize_f64_as_option_i64")]
  #[serde(rename = "12m_buy_quantity_max")]
  pub _12m_buy_quantity_max: Option<i64>,
  #[substruct(AllInfoMonth)]
  #[serde(deserialize_with = "deserialize_f64_as_option_i64")]
  #[serde(rename = "12m_buy_quantity_min")]
  pub _12m_buy_quantity_min: Option<i64>,

  #[substruct(AllInfoMonth)]
  #[serde(rename = "12m_sell_delisted")]
  pub _12m_sell_delisted: Option<i64>,
  #[substruct(AllInfoMonth)]
  #[serde(deserialize_with = "deserialize_f64_as_option_i64")]
  #[serde(rename = "12m_sell_delisted_value")]
  pub _12m_sell_delisted_value: Option<i64>,
  #[substruct(AllInfoMonth)]
  #[serde(rename = "12m_sell_listed")]
  pub _12m_sell_listed: Option<i64>,
  #[substruct(AllInfoMonth)]
  #[serde(rename = "12m_sell_sold")]
  pub _12m_sell_sold: Option<i64>,
  #[substruct(AllInfoMonth)]
  #[serde(deserialize_with = "deserialize_f64_as_option_i64")]
  #[serde(rename = "12m_sell_value")]
  pub _12m_sell_value: Option<i64>,
  #[substruct(AllInfoMonth)]
  #[serde(deserialize_with = "deserialize_f64_as_option_i64")]
  #[serde(rename = "12m_sell_price_avg")]
  pub _12m_sell_price_avg: Option<i64>,
  #[substruct(AllInfoMonth)]
  #[serde(deserialize_with = "deserialize_f64_as_option_i64")]
  #[serde(rename = "12m_sell_price_max")]
  pub _12m_sell_price_max: Option<i64>,
  #[substruct(AllInfoMonth)]
  #[serde(deserialize_with = "deserialize_f64_as_option_i64")]
  #[serde(rename = "12m_sell_price_min")]
  pub _12m_sell_price_min: Option<i64>,
  #[substruct(AllInfoMonth)]
  #[serde(deserialize_with = "deserialize_f64_as_option_i64")]
  #[serde(rename = "12m_sell_quantity_avg")]
  pub _12m_sell_quantity_avg: Option<i64>,
  #[substruct(AllInfoMonth)]
  #[serde(deserialize_with = "deserialize_f64_as_option_i64")]
  #[serde(rename = "12m_sell_quantity_max")]
  pub _12m_sell_quantity_max: Option<i64>,
  #[substruct(AllInfoMonth)]
  #[serde(deserialize_with = "deserialize_f64_as_option_i64")]
  #[serde(rename = "12m_sell_quantity_min")]
  pub _12m_sell_quantity_min: Option<i64>,

  #[substruct(AllInfoMonth)]
  #[serde(rename = "3m_buy_delisted")]
  pub _3m_buy_delisted: Option<i64>,
  #[substruct(AllInfoMonth)]
  #[serde(rename = "3m_buy_listed")]
  pub _3m_buy_listed: Option<i64>,
  #[substruct(AllInfoMonth)]
  #[serde(rename = "3m_buy_sold")]
  pub _3m_buy_sold: Option<i64>,
  #[substruct(AllInfoMonth)]
  #[serde(deserialize_with = "deserialize_f64_as_option_i64")]
  #[serde(rename = "3m_buy_value")]
  pub _3m_buy_value: Option<i64>,
  #[substruct(AllInfoMonth)]
  #[serde(deserialize_with = "deserialize_f64_as_option_i64")]
  #[serde(rename = "3m_buy_price_avg")]
  pub _3m_buy_price_avg: Option<i64>,
  #[substruct(AllInfoMonth)]
  #[serde(deserialize_with = "deserialize_f64_as_option_i64")]
  #[serde(rename = "3m_buy_price_max")]
  pub _3m_buy_price_max: Option<i64>,
  #[substruct(AllInfoMonth)]
  #[serde(deserialize_with = "deserialize_f64_as_option_i64")]
  #[serde(rename = "3m_buy_price_min")]
  pub _3m_buy_price_min: Option<i64>,
  #[substruct(AllInfoMonth)]
  #[serde(deserialize_with = "deserialize_f64_as_option_i64")]
  #[serde(rename = "3m_buy_quantity_avg")]
  pub _3m_buy_quantity_avg: Option<i64>,
  #[substruct(AllInfoMonth)]
  #[serde(deserialize_with = "deserialize_f64_as_option_i64")]
  #[serde(rename = "3m_buy_quantity_max")]
  pub _3m_buy_quantity_max: Option<i64>,
  #[substruct(AllInfoMonth)]
  #[serde(deserialize_with = "deserialize_f64_as_option_i64")]
  #[serde(rename = "3m_buy_quantity_min")]
  pub _3m_buy_quantity_min: Option<i64>,

  #[substruct(AllInfoMonth)]
  #[serde(rename = "3m_sell_delisted")]
  pub _3m_sell_delisted: Option<i64>,
  #[substruct(AllInfoMonth)]
  #[serde(deserialize_with = "deserialize_f64_as_option_i64")]
  #[serde(rename = "3m_sell_delisted_value")]
  pub _3m_sell_delisted_value: Option<i64>,
  #[substruct(AllInfoMonth)]
  #[serde(rename = "3m_sell_listed")]
  pub _3m_sell_listed: Option<i64>,
  #[substruct(AllInfoMonth)]
  #[serde(rename = "3m_sell_sold")]
  pub _3m_sell_sold: Option<i64>,
  #[substruct(AllInfoMonth)]
  #[serde(deserialize_with = "deserialize_f64_as_option_i64")]
  #[serde(rename = "3m_sell_value")]
  pub _3m_sell_value: Option<i64>,
  #[substruct(AllInfoMonth)]
  #[serde(deserialize_with = "deserialize_f64_as_option_i64")]
  #[serde(rename = "3m_sell_price_avg")]
  pub _3m_sell_price_avg: Option<i64>,
  #[substruct(AllInfoMonth)]
  #[serde(deserialize_with = "deserialize_f64_as_option_i64")]
  #[serde(rename = "3m_sell_price_max")]
  pub _3m_sell_price_max: Option<i64>,
  #[substruct(AllInfoMonth)]
  #[serde(deserialize_with = "deserialize_f64_as_option_i64")]
  #[serde(rename = "3m_sell_price_min")]
  pub _3m_sell_price_min: Option<i64>,
  #[substruct(AllInfoMonth)]
  #[serde(deserialize_with = "deserialize_f64_as_option_i64")]
  #[serde(rename = "3m_sell_quantity_avg")]
  pub _3m_sell_quantity_avg: Option<i64>,
  #[substruct(AllInfoMonth)]
  #[serde(deserialize_with = "deserialize_f64_as_option_i64")]
  #[serde(rename = "3m_sell_quantity_max")]
  pub _3m_sell_quantity_max: Option<i64>,
  #[substruct(AllInfoMonth)]
  #[serde(deserialize_with = "deserialize_f64_as_option_i64")]
  #[serde(rename = "3m_sell_quantity_min")]
  pub _3m_sell_quantity_min: Option<i64>,

  #[substruct(AllInfoMonth)]
  #[serde(rename = "1m_buy_delisted")]
  pub _1m_buy_delisted: Option<i64>,
  #[substruct(AllInfoMonth)]
  #[serde(rename = "1m_buy_listed")]
  pub _1m_buy_listed: Option<i64>,
  #[substruct(AllInfoMonth)]
  #[serde(rename = "1m_buy_sold")]
  pub _1m_buy_sold: Option<i64>,
  #[substruct(AllInfoMonth)]
  #[serde(deserialize_with = "deserialize_f64_as_option_i64")]
  #[serde(rename = "1m_buy_value")]
  pub _1m_buy_value: Option<i64>,
  #[substruct(AllInfoMonth)]
  #[serde(deserialize_with = "deserialize_f64_as_option_i64")]
  #[serde(rename = "1m_buy_price_avg")]
  pub _1m_buy_price_avg: Option<i64>,
  #[substruct(AllInfoMonth)]
  #[serde(deserialize_with = "deserialize_f64_as_option_i64")]
  #[serde(rename = "1m_buy_price_max")]
  pub _1m_buy_price_max: Option<i64>,
  #[substruct(AllInfoMonth)]
  #[serde(deserialize_with = "deserialize_f64_as_option_i64")]
  #[serde(rename = "1m_buy_price_min")]
  pub _1m_buy_price_min: Option<i64>,
  #[substruct(AllInfoMonth)]
  #[serde(deserialize_with = "deserialize_f64_as_option_i64")]
  #[serde(rename = "1m_buy_quantity_avg")]
  pub _1m_buy_quantity_avg: Option<i64>,
  #[substruct(AllInfoMonth)]
  #[serde(deserialize_with = "deserialize_f64_as_option_i64")]
  #[serde(rename = "1m_buy_quantity_max")]
  pub _1m_buy_quantity_max: Option<i64>,
  #[substruct(AllInfoMonth)]
  #[serde(deserialize_with = "deserialize_f64_as_option_i64")]
  #[serde(rename = "1m_buy_quantity_min")]
  pub _1m_buy_quantity_min: Option<i64>,

  #[substruct(AllInfoMonth)]
  #[serde(rename = "1m_sell_delisted")]
  pub _1m_sell_delisted: Option<i64>,
  #[substruct(AllInfoMonth)]
  #[serde(deserialize_with = "deserialize_f64_as_option_i64")]
  #[serde(rename = "1m_sell_delisted_value")]
  pub _1m_sell_delisted_value: Option<i64>,
  #[substruct(AllInfoMonth)]
  #[serde(rename = "1m_sell_listed")]
  pub _1m_sell_listed: Option<i64>,
  #[substruct(AllInfoMonth)]
  #[serde(rename = "1m_sell_sold")]
  pub _1m_sell_sold: Option<i64>,
  #[substruct(AllInfoMonth)]
  #[serde(deserialize_with = "deserialize_f64_as_option_i64")]
  #[serde(rename = "1m_sell_value")]
  pub _1m_sell_value: Option<i64>,
  #[substruct(AllInfoMonth)]
  #[serde(deserialize_with = "deserialize_f64_as_option_i64")]
  #[serde(rename = "1m_sell_price_avg")]
  pub _1m_sell_price_avg: Option<i64>,
  #[substruct(AllInfoMonth)]
  #[serde(deserialize_with = "deserialize_f64_as_option_i64")]
  #[serde(rename = "1m_sell_price_max")]
  pub _1m_sell_price_max: Option<i64>,
  #[substruct(AllInfoMonth)]
  #[serde(deserialize_with = "deserialize_f64_as_option_i64")]
  #[serde(rename = "1m_sell_price_min")]
  pub _1m_sell_price_min: Option<i64>,
  #[substruct(AllInfoMonth)]
  #[serde(deserialize_with = "deserialize_f64_as_option_i64")]
  #[serde(rename = "1m_sell_quantity_avg")]
  pub _1m_sell_quantity_avg: Option<i64>,
  #[substruct(AllInfoMonth)]
  #[serde(deserialize_with = "deserialize_f64_as_option_i64")]
  #[serde(rename = "1m_sell_quantity_max")]
  pub _1m_sell_quantity_max: Option<i64>,
  #[substruct(AllInfoMonth)]
  #[serde(deserialize_with = "deserialize_f64_as_option_i64")]
  #[serde(rename = "1m_sell_quantity_min")]
  pub _1m_sell_quantity_min: Option<i64>,

  #[substruct(AllInfoDay)]
  #[serde(rename = "7d_buy_delisted")]
  pub _7d_buy_delisted: Option<i64>,
  #[substruct(AllInfoDay)]
  #[serde(rename = "7d_buy_listed")]
  pub _7d_buy_listed: Option<i64>,
  #[substruct(AllInfoDay)]
  #[serde(rename = "7d_buy_sold")]
  pub _7d_buy_sold: Option<i64>,
  #[substruct(AllInfoDay)]
  #[serde(deserialize_with = "deserialize_f64_as_option_i64")]
  #[serde(rename = "7d_buy_value")]
  pub _7d_buy_value: Option<i64>,
  #[substruct(AllInfoDay)]
  #[serde(deserialize_with = "deserialize_f64_as_option_i64")]
  #[serde(rename = "7d_buy_price_avg")]
  pub _7d_buy_price_avg: Option<i64>,
  #[substruct(AllInfoDay)]
  #[serde(deserialize_with = "deserialize_f64_as_option_i64")]
  #[serde(rename = "7d_buy_price_max")]
  pub _7d_buy_price_max: Option<i64>,
  #[substruct(AllInfoDay)]
  #[serde(deserialize_with = "deserialize_f64_as_option_i64")]
  #[serde(rename = "7d_buy_price_min")]
  pub _7d_buy_price_min: Option<i64>,
  #[substruct(AllInfoDay)]
  #[serde(deserialize_with = "deserialize_f64_as_option_i64")]
  #[serde(rename = "7d_buy_quantity_avg")]
  pub _7d_buy_quantity_avg: Option<i64>,
  #[substruct(AllInfoDay)]
  #[serde(deserialize_with = "deserialize_f64_as_option_i64")]
  #[serde(rename = "7d_buy_quantity_max")]
  pub _7d_buy_quantity_max: Option<i64>,
  #[substruct(AllInfoDay)]
  #[serde(deserialize_with = "deserialize_f64_as_option_i64")]
  #[serde(rename = "7d_buy_quantity_min")]
  pub _7d_buy_quantity_min: Option<i64>,

  #[substruct(AllInfoDay)]
  #[serde(rename = "7d_sell_delisted")]
  pub _7d_sell_delisted: Option<i64>,
  #[substruct(AllInfoDay)]
  #[serde(deserialize_with = "deserialize_f64_as_option_i64")]
  #[serde(rename = "7d_sell_delisted_value")]
  pub _7d_sell_delisted_value: Option<i64>,
  #[substruct(AllInfoDay)]
  #[serde(rename = "7d_sell_listed")]
  pub _7d_sell_listed: Option<i64>,
  #[substruct(AllInfoDay)]
  #[serde(rename = "7d_sell_sold")]
  pub _7d_sell_sold: Option<i64>,
  #[substruct(AllInfoDay)]
  #[serde(deserialize_with = "deserialize_f64_as_option_i64")]
  #[serde(rename = "7d_sell_value")]
  pub _7d_sell_value: Option<i64>,
  #[substruct(AllInfoDay)]
  #[serde(deserialize_with = "deserialize_f64_as_option_i64")]
  #[serde(rename = "7d_sell_price_avg")]
  pub _7d_sell_price_avg: Option<i64>,
  #[substruct(AllInfoDay)]
  #[serde(deserialize_with = "deserialize_f64_as_option_i64")]
  #[serde(rename = "7d_sell_price_max")]
  pub _7d_sell_price_max: Option<i64>,
  #[substruct(AllInfoDay)]
  #[serde(deserialize_with = "deserialize_f64_as_option_i64")]
  #[serde(rename = "7d_sell_price_min")]
  pub _7d_sell_price_min: Option<i64>,
  #[substruct(AllInfoDay)]
  #[serde(deserialize_with = "deserialize_f64_as_option_i64")]
  #[serde(rename = "7d_sell_quantity_avg")]
  pub _7d_sell_quantity_avg: Option<i64>,
  #[substruct(AllInfoDay)]
  #[serde(deserialize_with = "deserialize_f64_as_option_i64")]
  #[serde(rename = "7d_sell_quantity_max")]
  pub _7d_sell_quantity_max: Option<i64>,
  #[substruct(AllInfoDay)]
  #[serde(deserialize_with = "deserialize_f64_as_option_i64")]
  #[serde(rename = "7d_sell_quantity_min")]
  pub _7d_sell_quantity_min: Option<i64>,

  #[substruct(AllInfoDay)]
  #[serde(rename = "2d_buy_delisted")]
  pub _2d_buy_delisted: Option<i64>,
  #[substruct(AllInfoDay)]
  #[serde(rename = "2d_buy_listed")]
  pub _2d_buy_listed: Option<i64>,
  #[substruct(AllInfoDay)]
  #[serde(rename = "2d_buy_sold")]
  pub _2d_buy_sold: Option<i64>,
  #[substruct(AllInfoDay)]
  #[serde(deserialize_with = "deserialize_f64_as_option_i64")]
  #[serde(rename = "2d_buy_value")]
  pub _2d_buy_value: Option<i64>,
  #[substruct(AllInfoDay)]
  #[serde(deserialize_with = "deserialize_f64_as_option_i64")]
  #[serde(rename = "2d_buy_price_avg")]
  pub _2d_buy_price_avg: Option<i64>,
  #[substruct(AllInfoDay)]
  #[serde(deserialize_with = "deserialize_f64_as_option_i64")]
  #[serde(rename = "2d_buy_price_max")]
  pub _2d_buy_price_max: Option<i64>,
  #[substruct(AllInfoDay)]
  #[serde(deserialize_with = "deserialize_f64_as_option_i64")]
  #[serde(rename = "2d_buy_price_min")]
  pub _2d_buy_price_min: Option<i64>,
  #[substruct(AllInfoDay)]
  #[serde(deserialize_with = "deserialize_f64_as_option_i64")]
  #[serde(rename = "2d_buy_quantity_avg")]
  pub _2d_buy_quantity_avg: Option<i64>,
  #[substruct(AllInfoDay)]
  #[serde(deserialize_with = "deserialize_f64_as_option_i64")]
  #[serde(rename = "2d_buy_quantity_max")]
  pub _2d_buy_quantity_max: Option<i64>,
  #[substruct(AllInfoDay)]
  #[serde(deserialize_with = "deserialize_f64_as_option_i64")]
  #[serde(rename = "2d_buy_quantity_min")]
  pub _2d_buy_quantity_min: Option<i64>,

  #[substruct(AllInfoDay)]
  #[serde(rename = "2d_sell_delisted")]
  pub _2d_sell_delisted: Option<i64>,
  #[substruct(AllInfoDay)]
  #[serde(deserialize_with = "deserialize_f64_as_option_i64")]
  #[serde(rename = "2d_sell_delisted_value")]
  pub _2d_sell_delisted_value: Option<i64>,
  #[substruct(AllInfoDay)]
  #[serde(rename = "2d_sell_listed")]
  pub _2d_sell_listed: Option<i64>,
  #[substruct(AllInfoDay)]
  #[serde(rename = "2d_sell_sold")]
  pub _2d_sell_sold: Option<i64>,
  #[substruct(AllInfoDay)]
  #[serde(deserialize_with = "deserialize_f64_as_option_i64")]
  #[serde(rename = "2d_sell_value")]
  pub _2d_sell_value: Option<i64>,
  #[substruct(AllInfoDay)]
  #[serde(deserialize_with = "deserialize_f64_as_option_i64")]
  #[serde(rename = "2d_sell_price_avg")]
  pub _2d_sell_price_avg: Option<i64>,
  #[substruct(AllInfoDay)]
  #[serde(deserialize_with = "deserialize_f64_as_option_i64")]
  #[serde(rename = "2d_sell_price_max")]
  pub _2d_sell_price_max: Option<i64>,
  #[substruct(AllInfoDay)]
  #[serde(deserialize_with = "deserialize_f64_as_option_i64")]
  #[serde(rename = "2d_sell_price_min")]
  pub _2d_sell_price_min: Option<i64>,
  #[substruct(AllInfoDay)]
  #[serde(deserialize_with = "deserialize_f64_as_option_i64")]
  #[serde(rename = "2d_sell_quantity_avg")]
  pub _2d_sell_quantity_avg: Option<i64>,
  #[substruct(AllInfoDay)]
  #[serde(deserialize_with = "deserialize_f64_as_option_i64")]
  #[serde(rename = "2d_sell_quantity_max")]
  pub _2d_sell_quantity_max: Option<i64>,
  #[substruct(AllInfoDay)]
  #[serde(deserialize_with = "deserialize_f64_as_option_i64")]
  #[serde(rename = "2d_sell_quantity_min")]
  pub _2d_sell_quantity_min: Option<i64>,

  #[substruct(AllInfoDay)]
  #[serde(rename = "1d_buy_delisted")]
  pub _1d_buy_delisted: Option<i64>,
  #[substruct(AllInfoDay)]
  #[serde(rename = "1d_buy_listed")]
  pub _1d_buy_listed: Option<i64>,
  #[substruct(AllInfoDay)]
  #[serde(rename = "1d_buy_sold")]
  pub _1d_buy_sold: Option<i64>,
  #[substruct(AllInfoDay)]
  #[serde(deserialize_with = "deserialize_f64_as_option_i64")]
  #[serde(rename = "1d_buy_value")]
  pub _1d_buy_value: Option<i64>,
  #[substruct(AllInfoDay)]
  #[serde(deserialize_with = "deserialize_f64_as_option_i64")]
  #[serde(rename = "1d_buy_price_avg")]
  pub _1d_buy_price_avg: Option<i64>,
  #[substruct(AllInfoDay)]
  #[serde(deserialize_with = "deserialize_f64_as_option_i64")]
  #[serde(rename = "1d_buy_price_max")]
  pub _1d_buy_price_max: Option<i64>,
  #[substruct(AllInfoDay)]
  #[serde(deserialize_with = "deserialize_f64_as_option_i64")]
  #[serde(rename = "1d_buy_price_min")]
  pub _1d_buy_price_min: Option<i64>,
  #[substruct(AllInfoDay)]
  #[serde(deserialize_with = "deserialize_f64_as_option_i64")]
  #[serde(rename = "1d_buy_quantity_avg")]
  pub _1d_buy_quantity_avg: Option<i64>,
  #[substruct(AllInfoDay)]
  #[serde(deserialize_with = "deserialize_f64_as_option_i64")]
  #[serde(rename = "1d_buy_quantity_max")]
  pub _1d_buy_quantity_max: Option<i64>,
  #[substruct(AllInfoDay)]
  #[serde(deserialize_with = "deserialize_f64_as_option_i64")]
  #[serde(rename = "1d_buy_quantity_min")]
  pub _1d_buy_quantity_min: Option<i64>,

  #[substruct(AllInfoDay)]
  #[serde(rename = "1d_sell_delisted")]
  pub _1d_sell_delisted: Option<i64>,
  #[substruct(AllInfoDay)]
  #[serde(deserialize_with = "deserialize_f64_as_option_i64")]
  #[serde(rename = "1d_sell_delisted_value")]
  pub _1d_sell_delisted_value: Option<i64>,
  #[substruct(AllInfoDay)]
  #[serde(rename = "1d_sell_listed")]
  pub _1d_sell_listed: Option<i64>,
  #[substruct(AllInfoDay)]
  #[serde(rename = "1d_sell_sold")]
  pub _1d_sell_sold: Option<i64>,
  #[substruct(AllInfoDay)]
  #[serde(deserialize_with = "deserialize_f64_as_option_i64")]
  #[serde(rename = "1d_sell_value")]
  pub _1d_sell_value: Option<i64>,
  #[substruct(AllInfoDay)]
  #[serde(deserialize_with = "deserialize_f64_as_option_i64")]
  #[serde(rename = "1d_sell_price_avg")]
  pub _1d_sell_price_avg: Option<i64>,
  #[substruct(AllInfoDay)]
  #[serde(deserialize_with = "deserialize_f64_as_option_i64")]
  #[serde(rename = "1d_sell_price_max")]
  pub _1d_sell_price_max: Option<i64>,
  #[substruct(AllInfoDay)]
  #[serde(deserialize_with = "deserialize_f64_as_option_i64")]
  #[serde(rename = "1d_sell_price_min")]
  pub _1d_sell_price_min: Option<i64>,
  #[substruct(AllInfoDay)]
  #[serde(deserialize_with = "deserialize_f64_as_option_i64")]
  #[serde(rename = "1d_sell_quantity_avg")]
  pub _1d_sell_quantity_avg: Option<i64>,
  #[substruct(AllInfoDay)]
  #[serde(deserialize_with = "deserialize_f64_as_option_i64")]
  #[serde(rename = "1d_sell_quantity_max")]
  pub _1d_sell_quantity_max: Option<i64>,
  #[substruct(AllInfoDay)]
  #[serde(deserialize_with = "deserialize_f64_as_option_i64")]
  #[serde(rename = "1d_sell_quantity_min")]
  pub _1d_sell_quantity_min: Option<i64>,
}

fn all_info_table_details() -> TableDetails {
  TableDetails {
    index: "id".to_string(),
    table: "All_Info".to_string(),
    indexes: vec!["id".to_string(), "name".to_string(), "firstAdded".to_string(), "marketable".to_string()],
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

impl GetID for AllInfoID {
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

impl GetID for AllInfoDay {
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

impl GetID for AllInfoMonth {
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

#[derive(Serialize, Deserialize, Debug, Default, Clone, FieldNamesAsSlice)]
#[serde(default)]
pub struct MarketMinute {
  pub id: String,
  pub date: String,
  // #[serde(rename = "deleteDate")]
  // pub delete_date: i64,
  #[serde(rename = "itemID")]
  pub item_id: i64,

  // pub iso: String,
  #[serde(rename = "lastUpdate")]
  pub last_update: String,

  pub buy_listings: i64,
  pub buy_price: i64,
  pub buy_quantity: i64,

  pub buy_cutoff_price_before: Cutoff,
  pub buy_cutoff_price_after: Cutoff,
  pub buy_cutoff_qty_before: Cutoff,
  pub buy_cutoff_qty_after: Cutoff,

  pub sell_listings: i64,
  pub sell_price: i64,
  pub sell_quantity: i64,

  pub sell_cutoff_price_before: Cutoff,
  pub sell_cutoff_price_after: Cutoff,
  pub sell_cutoff_qty_before: Cutoff,
  pub sell_cutoff_qty_after: Cutoff,
}

impl GetID for MarketMinute {
  fn get_index_value(&self) -> GetIDTypes {
    GetIDTypes::S(self.id.to_owned())
  }

  fn get_table_details() -> TableDetails {
    TableDetails {
      index: "id".to_string(),
      table: "Market_Minute".to_string(),
      indexes: vec!["id".to_string(), "date".to_string(), "itemID".to_string()],
    }
  }

  fn new() -> Self {
    Self::default()
  }
}

#[substruct(MarketHour, MarketDay, MarketMerged)]
#[derive(Serialize, Deserialize, Debug, Default, Clone, FieldNamesAsSlice)]
#[serde(default)]
pub struct MarketBase {
  // always available
  #[substruct(MarketHour, MarketDay, MarketMerged)]
  pub id: String,

  // #[substruct(MarketHour, MarketMerged)]
  // #[serde(rename = "deleteDate")]
  // pub delete_date: i64,
  #[substruct(MarketHour, MarketDay, MarketMerged)]
  pub date: String,
  #[substruct(MarketHour, MarketDay, MarketMerged)]
  #[serde(rename = "itemID")]
  pub item_id: i64,
  #[substruct(MarketHour, MarketDay, MarketMerged)]
  pub count: i64,
  #[substruct(MarketHour, MarketDay, MarketMerged)]
  pub buy_count: i64,
  #[substruct(MarketHour, MarketDay, MarketMerged)]
  pub buy_delisted: i64,
  #[substruct(MarketHour, MarketDay, MarketMerged)]
  pub buy_listed: i64,
  #[substruct(MarketHour, MarketDay, MarketMerged)]
  #[serde(deserialize_with = "deserialize_f64_as_i64")]
  pub buy_price_avg: i64,
  #[substruct(MarketHour, MarketDay, MarketMerged)]
  #[serde(deserialize_with = "deserialize_f64_as_i64")]
  pub buy_price_max: i64,
  #[substruct(MarketHour, MarketDay, MarketMerged)]
  #[serde(deserialize_with = "deserialize_f64_as_i64")]
  pub buy_price_min: i64,
  #[substruct(MarketHour, MarketDay, MarketMerged)]
  #[serde(deserialize_with = "deserialize_f64_as_f64")]
  pub buy_price_stdev: f64,
  #[substruct(MarketHour, MarketDay, MarketMerged)]
  #[serde(deserialize_with = "deserialize_f64_as_i64")]
  pub buy_quantity_avg: i64,
  #[substruct(MarketHour, MarketDay, MarketMerged)]
  #[serde(deserialize_with = "deserialize_f64_as_i64")]
  pub buy_quantity_max: i64,
  #[substruct(MarketHour, MarketDay, MarketMerged)]
  #[serde(deserialize_with = "deserialize_f64_as_i64")]
  pub buy_quantity_min: i64,
  #[substruct(MarketHour, MarketDay, MarketMerged)]
  #[serde(deserialize_with = "deserialize_f64_as_f64")]
  pub buy_quantity_stdev: f64,
  #[substruct(MarketHour, MarketDay, MarketMerged)]
  pub buy_sold: i64,
  #[substruct(MarketHour, MarketDay, MarketMerged)]
  #[serde(deserialize_with = "deserialize_f64_as_i64")]
  pub buy_value: i64,
  #[substruct(MarketHour, MarketDay, MarketMerged)]
  pub sell_count: i64,
  #[substruct(MarketHour, MarketDay, MarketMerged)]
  pub sell_delisted: i64,
  #[substruct(MarketHour, MarketDay, MarketMerged)]
  #[serde(deserialize_with = "deserialize_f64_as_i64")]
  pub sell_delisted_value: i64,
  #[substruct(MarketHour, MarketDay, MarketMerged)]
  pub sell_listed: i64,
  #[substruct(MarketHour, MarketDay, MarketMerged)]
  #[serde(deserialize_with = "deserialize_f64_as_i64")]
  pub sell_price_avg: i64,
  #[substruct(MarketHour, MarketDay, MarketMerged)]
  #[serde(deserialize_with = "deserialize_f64_as_i64")]
  pub sell_price_max: i64,
  #[substruct(MarketHour, MarketDay, MarketMerged)]
  #[serde(deserialize_with = "deserialize_f64_as_i64")]
  pub sell_price_min: i64,
  #[substruct(MarketHour, MarketDay, MarketMerged)]
  #[serde(deserialize_with = "deserialize_f64_as_f64")]
  pub sell_price_stdev: f64,
  #[substruct(MarketHour, MarketDay, MarketMerged)]
  #[serde(deserialize_with = "deserialize_f64_as_i64")]
  pub sell_quantity_avg: i64,
  #[substruct(MarketHour, MarketDay, MarketMerged)]
  #[serde(deserialize_with = "deserialize_f64_as_i64")]
  pub sell_quantity_max: i64,
  #[substruct(MarketHour, MarketDay, MarketMerged)]
  #[serde(deserialize_with = "deserialize_f64_as_i64")]
  pub sell_quantity_min: i64,
  #[substruct(MarketHour, MarketDay, MarketMerged)]
  #[serde(deserialize_with = "deserialize_f64_as_f64")]
  pub sell_quantity_stdev: f64,
  #[substruct(MarketHour, MarketDay, MarketMerged)]
  pub sell_sold: i64,
  #[substruct(MarketHour, MarketDay, MarketMerged)]
  #[serde(deserialize_with = "deserialize_f64_as_i64")]
  pub sell_value: i64,

  // for MarketMerged
  #[substruct(MarketMerged)]
  pub buy_price: i64,
  #[substruct(MarketMerged)]
  pub sell_price: i64,
  #[substruct(MarketMerged)]
  pub buy_quantity: i64,
  #[substruct(MarketMerged)]
  pub sell_quantity: i64,

  #[substruct(MarketMerged)]
  pub buy_quantity_array_min: Vec<i64>,
  #[substruct(MarketMerged)]
  pub buy_quantity_array_max: Vec<i64>,
  #[substruct(MarketMerged)]
  pub buy_quantity_array_avg_sd: Vec<i64>,
  #[substruct(MarketMerged)]
  pub buy_price_array_min: Vec<i64>,
  #[substruct(MarketMerged)]
  pub buy_price_array_max: Vec<i64>,
  #[substruct(MarketMerged)]
  pub buy_price_array_avg_sd: Vec<i64>,

  #[substruct(MarketMerged)]
  pub sell_price_array_min: Vec<i64>,
  #[substruct(MarketMerged)]
  pub sell_price_array_max: Vec<i64>,
  #[substruct(MarketMerged)]
  pub sell_price_array_avg_sd: Vec<i64>,
  #[substruct(MarketMerged)]
  pub sell_quantity_array_min: Vec<i64>,
  #[substruct(MarketMerged)]
  pub sell_quantity_array_max: Vec<i64>,
  #[substruct(MarketMerged)]
  pub sell_quantity_array_avg_sd: Vec<i64>,
  #[substruct(MarketMerged)]
  pub keep: bool,
}

impl From<MarketHour> for MarketBase {
  fn from(value: MarketHour) -> Self {
    Self {
      id: value.id,
      // delete_date: value.delete_date,
      date: value.date,
      item_id: value.item_id,
      count: value.count,
      buy_count: value.buy_count,
      buy_delisted: value.buy_delisted,
      buy_listed: value.buy_listed,
      buy_price_avg: value.buy_price_avg,
      buy_price_max: value.buy_price_max,
      buy_price_min: value.buy_price_min,
      buy_price_stdev: value.buy_price_stdev,
      buy_quantity_avg: value.buy_quantity_avg,
      buy_quantity_max: value.buy_quantity_max,
      buy_quantity_min: value.buy_quantity_min,
      buy_quantity_stdev: value.buy_quantity_stdev,
      buy_sold: value.buy_sold,
      buy_value: value.buy_value,
      sell_count: value.sell_count,
      sell_delisted: value.sell_delisted,
      sell_delisted_value: value.sell_delisted_value,
      sell_listed: value.sell_listed,
      sell_price_avg: value.sell_price_avg,
      sell_price_max: value.sell_price_max,
      sell_price_min: value.sell_price_min,
      sell_price_stdev: value.sell_price_stdev,
      sell_quantity_avg: value.sell_quantity_avg,
      sell_quantity_max: value.sell_quantity_max,
      sell_quantity_min: value.sell_quantity_min,
      sell_quantity_stdev: value.sell_quantity_stdev,
      sell_sold: value.sell_sold,
      sell_value: value.sell_value,
      ..Default::default()
    }
  }
}

impl From<MarketDay> for MarketBase {
  fn from(value: MarketDay) -> Self {
    Self {
      id: value.id,
      date: value.date,
      item_id: value.item_id,
      count: value.count,
      buy_count: value.buy_count,
      buy_delisted: value.buy_delisted,
      buy_listed: value.buy_listed,
      buy_price_avg: value.buy_price_avg,
      buy_price_max: value.buy_price_max,
      buy_price_min: value.buy_price_min,
      buy_price_stdev: value.buy_price_stdev,
      buy_quantity_avg: value.buy_quantity_avg,
      buy_quantity_max: value.buy_quantity_max,
      buy_quantity_min: value.buy_quantity_min,
      buy_quantity_stdev: value.buy_quantity_stdev,
      buy_sold: value.buy_sold,
      buy_value: value.buy_value,
      sell_count: value.sell_count,
      sell_delisted: value.sell_delisted,
      sell_delisted_value: value.sell_delisted_value,
      sell_listed: value.sell_listed,
      sell_price_avg: value.sell_price_avg,
      sell_price_max: value.sell_price_max,
      sell_price_min: value.sell_price_min,
      sell_price_stdev: value.sell_price_stdev,
      sell_quantity_avg: value.sell_quantity_avg,
      sell_quantity_max: value.sell_quantity_max,
      sell_quantity_min: value.sell_quantity_min,
      sell_quantity_stdev: value.sell_quantity_stdev,
      sell_sold: value.sell_sold,
      sell_value: value.sell_value,
      ..Default::default()
    }
  }
}

impl GetID for MarketHour {
  fn get_index_value(&self) -> GetIDTypes {
    GetIDTypes::S(self.id.to_owned())
  }

  fn get_table_details() -> TableDetails {
    TableDetails {
      index: "id".to_string(),
      table: "Market_Hour".to_string(),
      indexes: vec!["id".to_string(), "date".to_string(), "itemID".to_string()],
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
    TableDetails {
      index: "id".to_string(),
      table: "Market_Day".to_string(),
      indexes: vec!["id".to_string(), "date".to_string(), "itemID".to_string()],
    }
  }

  fn new() -> Self {
    Self::default()
  }
}

#[derive(Serialize, Deserialize, Debug, Default, Clone, FieldNamesAsSlice)]
#[serde(default)]
pub struct MarketTotal {
  pub date: String,
  pub count: i64,
  pub buy_delisted: i64,
  pub buy_listed: i64,
  pub buy_sold: i64,
  pub buy_value: i64,
  pub sell_delisted: i64,
  pub sell_delisted_value: i64,
  pub sell_listed: i64,
  pub sell_sold: i64,
  pub sell_value: i64,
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

#[allow(clippy::large_enum_variant)]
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
pub fn get_tables() -> Vec<Tables> {
  let tables = vec![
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
