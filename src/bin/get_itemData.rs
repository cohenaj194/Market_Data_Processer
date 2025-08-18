use datawars2_api::utils::database::DB;
use datawars2_api::utils::database_tables::{AllInfoStats, Item, ItemDetails, ItemStat};
use datawars2_api::{get_darths_cdn, set_on_insert};
use mongodb::bson::doc;
use regex::Regex;
use std::collections::HashMap;

#[tokio::main]
async fn main() {
  let db = match DB::new().await {
    Ok(x) => x,
    Err(e) => {
      dbg!(e);
      return;
    }
  };

  // Get Items
  let items = db.get_items::<Item>(doc! {}).await;

  // Get ItemStats
  let mut item_stats = HashMap::new();
  for item_stat in db.get_items::<ItemStat>(doc! {}).await {
    item_stats.insert(item_stat.id, item_stat);
  }

  let mut item_stats_existing = HashMap::new();
  for item_stat in db.get_items::<AllInfoStats>(doc! {}).await {
    item_stats_existing.insert(item_stat.id, item_stat);
  }

  // process
  let processed = process_item_data(&items, &item_stats, &item_stats_existing);

  // add to All_Info
  match db.set_item_bulk(&processed, false, Some(&set_on_insert("firstAdded")), true).await {
    Ok(_) => {}
    Err(e) => {
      dbg!(e);
    }
  };

  db.down().await;
}

fn process_item_data(items: &Vec<Item>, stats: &HashMap<i64, ItemStat>, existing: &HashMap<i64, AllInfoStats>) -> Vec<AllInfoStats> {
  let mut result = vec![];

  // compile outside of teh loop
  let re = Regex::new(r"(.*)</c>(?<charm>.*?)<br>(.*)").unwrap();
  for item in items {
    let mut item_data = match existing.get(&item.id) {
      None => AllInfoStats::default(),
      Some(x) => x.to_owned(),
    };

    let icon = item.item_type.to_owned();

    item_data.id = item.id;
    item_data.name = Some(item.name.to_owned());
    item_data.level = Some(item.level);
    item_data.img = get_darths_cdn(&icon);
    item_data.img_official = Some(icon);
    item_data.item_type = Some(item.item_type.to_owned());
    item_data.rarity = Some(item.rarity.to_owned());
    item_data.vendor_value = Some(item.vendor_value);
    item_data.chat_link = Some(item.chat_link.to_owned());
    item_data.description = item.description.to_owned();
    item_data.default_skin = item.default_skin;
    item_data.account_bound = Some(false);

    if let Some(details) = &item.details {
      let (item_type, infix_upgrade, suffix_item_id, secondary_suffix_item_id, weight_class) = match details {
        ItemDetails::Armor {
          item_type,
          infix_upgrade,
          suffix_item_id,
          secondary_suffix_item_id,
          weight_class,
          ..
        } => (
          Some(item_type.to_string()),
          infix_upgrade.to_owned(),
          suffix_item_id.to_owned(),
          Some(secondary_suffix_item_id.to_owned()),
          Some(weight_class.to_owned()),
        ),
        ItemDetails::Back {
          infix_upgrade,
          suffix_item_id,
          secondary_suffix_item_id,
          ..
        } => (None, infix_upgrade.to_owned(), suffix_item_id.to_owned(), Some(secondary_suffix_item_id.to_owned()), None),
        ItemDetails::Bag {
          ..
        } => (None, None, None, None, None),
        ItemDetails::Miniature {
          ..
        } => (None, None, None, None, None),
        ItemDetails::Consumable {
          item_type,
          ..
        } => (Some(item_type.to_string()), None, None, None, None),
        ItemDetails::Container {
          item_type,
          ..
        } => (Some(item_type.to_string()), None, None, None, None),
        ItemDetails::Gathering {
          item_type,
          ..
        } => (Some(item_type.to_string()), None, None, None, None),
        ItemDetails::Gizmo {
          item_type,
          ..
        } => (Some(item_type.to_string()), None, None, None, None),
        ItemDetails::SalvageKit {
          item_type,
          ..
        } => (Some(item_type.to_string()), None, None, None, None),
        ItemDetails::Trinket {
          item_type,
          infix_upgrade,
          suffix_item_id,
          secondary_suffix_item_id,
          ..
        } => (Some(item_type.to_string()), infix_upgrade.to_owned(), suffix_item_id.to_owned(), Some(secondary_suffix_item_id.to_owned()), None),
        ItemDetails::Weapon {
          item_type,
          infix_upgrade,
          suffix_item_id,
          secondary_suffix_item_id,
          ..
        } => (Some(item_type.to_string()), infix_upgrade.to_owned(), suffix_item_id.to_owned(), Some(secondary_suffix_item_id.to_owned()), None),
        ItemDetails::UpgradeComponent {
          item_type,
          infix_upgrade,
          ..
        } => {
          let infix = infix_upgrade.to_owned();
          (Some(item_type.to_string()), Some(infix), None, None, None)
        }
      };

      // terrible naming I know but its legacy
      item_data.weapon_type = item_type;

      if let Some(x) = infix_upgrade {
        item_data.stat_id = Some(x.id);

        if let Some(y) = stats.get(&x.id) {
          item_data.stat_name = Some(y.name.to_owned())
        }
      }

      item_data.upgrade1 = suffix_item_id;

      // because this arrives in as a sting we got to convert it to a number
      if let Some(x) = secondary_suffix_item_id {
        if let Ok(y) = x.parse() {
          item_data.upgrade2 = Some(y);
        }
      }

      item_data.weight = weight_class;
    }

    item_data.binding = Some("None".to_string());
    for flag in &item.flags {
      match flag.as_str() {
        "AccountBindOnUse" => item_data.account_bind_on_use = Some(true),
        "AccountBound" => {
          item_data.account_bound = Some(true);
          item_data.binding = Some("Account".to_string());
        }
        "Attuned" => item_data.attuned = Some(true),
        "BulkConsume" => item_data.bulk_consume = Some(true),
        "DeleteWarning" => item_data.delete_warning = Some(true),
        "HideSuffix" => item_data.hide_suffix = Some(true),
        "Infused" => item_data.infused = Some(true),
        "MonsterOnly" => item_data.monster_only = Some(true),
        "NoMysticForge" => item_data.no_mystic_forge = Some(true),
        "NoSalvage" => item_data.no_salvage = Some(true),
        "NoSell" => item_data.no_sell = Some(true),
        "NotUpgradeable" => item_data.not_upgradeable = Some(true),
        "NoUnderwater" => item_data.no_underwater = Some(true),
        "SoulbindOnAcquire" => {
          item_data.soulbind_on_acquire = Some(true);
          item_data.binding = Some("Soul".to_string());
        }
        "SoulBindOnUse" => item_data.soul_bind_on_use = Some(true),
        "Tonic" => item_data.tonic = Some(true),
        "Unique" => item_data.unique = Some(true),
        _ => {}
      }
    }

    if let Some(description) = &item.description {
      if let Some(caps) = re.captures(description) {
        if let Some(charm) = caps.name("id") {
          let charm_str = charm.as_str();
          let charm_string = charm_str.to_string();
          item_data.charm = Some(charm_string);
        }
      };
    }

    result.push(item_data);
  }

  result
}
