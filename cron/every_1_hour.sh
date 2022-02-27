#!/bin/bash
parent_path=$( cd "$(dirname "${BASH_SOURCE[0]}")" ; pwd -P )
cd "$parent_path"
cd ../

echo "Controller: Misc"
#node ./build/src/JS/controller_general.js

echo "Controller: ItemData"
#node ./build/src/JS/controller_itemData.js

echo "Controller: Misc"
#node ./build/src/JS/controller_misc.js

echo "Controller: Listings - Process - min"
node ./build/src/JS/controller_listingsProcessing.js min