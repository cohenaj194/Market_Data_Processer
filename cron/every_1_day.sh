#!/bin/bash
parent_path=$( cd "$(dirname "${BASH_SOURCE[0]}")" ; pwd -P )
cd "$parent_path"
cd ../

# Force refresh gem price
yarn add gw2e-item-value
yarn build

# Offset from the Main Gw2 scripts
sleep 10m

# Kill previous scripts
pkill -f "node ./build/src/JS/controller_build.js"
pkill -f "node ./build/src/JS/controller_general.js"
pkill -f "node ./build/src/JS/controller_itemData.js"
pkill -f "node ./build/src/JS/controller_listings.js"
pkill -f "node ./build/src/JS/controller_gemstore.js"

pkill -f "node ./build/src/JS/controller_listingsProcessing.js"
pkill -f "node ./build/src/JS/controller_listingsProcessing.js min"
pkill -f "node ./build/src/JS/controller_listingsProcessing.js hour"
pkill -f "node ./build/src/JS/controller_listingsProcessing.js day"

pkill -f "node ./build/src/JS/controller_misc.js"


echo "Controller: Listings - Process - day"
node ./build/src/JS/controller_listingsProcessing.js day