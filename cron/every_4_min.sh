#!/bin/bash
parent_path=$( cd "$(dirname "${BASH_SOURCE[0]}")" ; pwd -P )
cd "$parent_path"
cd ../

echo "Controller: Listings - Get"
#node ./build/src/JS/controller_listings.js