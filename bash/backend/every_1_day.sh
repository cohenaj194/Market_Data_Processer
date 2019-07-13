#!/bin/bash

# Offset from the Main Gw2 scripts
sleep 10m

# Kill previous scripts
pkill -f "node controller_listings.js"
pkill -f "node controller_listingsProcessing.js"
pkill -f "node controller_general.js"

echo "Controller: Listings - Process - Daily"
node ../../JS/controller_listingsProcessing.js daily