#!/bin/bash

# Offset from the Main Gw2 scripts
sleep 10m

# Kill previous scripts
pkill -f "node controller_build.js"
pkill -f "node controller_listingGetting.js"
pkill -f "node controller_listingProcessing.js"
pkill -f "node controller_monitoring.js"
pkill -f "node controller_cleanDB.js"
# These are under controller_build
pkill -f "node controller_recipe.js"
pkill -f "node controller_skin.js"
pkill -f "node controller_item.js"
pkill -f "node controller_achievements.js"
pkill -f "node controller_currencies.js"

echo "Controller: Clean DB"
node controller_cleanDB.js