#!/bin/cron
parent_path=$( cd "$(dirname "${BASH_SOURCE[0]}")" ; pwd -P )
cd "$parent_path"
cd ../../JS

pkill -f "node controller_misc.js"

echo "Controller: Misc"
node controller_misc.js

echo "Controller: ItemData"
node controller_itemData.js

echo "Controller: Listings - Process"
node controller_listingsProcessing.js