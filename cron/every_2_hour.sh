#!/bin/bash
parent_path=$( cd "$(dirname "${BASH_SOURCE[0]}")" ; pwd -P )
cd "$parent_path"
cd ../

pkill -f "node controller_build.js"

echo "Controller: Listings - Process - hour"
node ./build/src/JS/controller_listingsProcessing.js hour