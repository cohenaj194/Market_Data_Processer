#!/bin/bash
parent_path=$( cd "$(dirname "${BASH_SOURCE[0]}")" ; pwd -P )
cd "$parent_path"
cd ../../JS

# Offset from the Main Gw2 scripts
sleep 10m

# Kill previous scripts
pkill -f "node controller_listings.js"
pkill -f "node controller_listingsProcessing.js"
pkill -f "node controller_build.js"
pkill -f "node controller_misc.js"
# These are under controller_build
pkill -f "node controller_general.js"

echo "Controller: Listings - Process - Daily"
node controller_listingsProcessing.js daily