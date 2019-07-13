#!/bin/bash
parent_path=$( cd "$(dirname "${BASH_SOURCE[0]}")" ; pwd -P )
cd "$parent_path"
cd ../../JS

echo "Controller: Listings - Process"
node controller_listingsProcessing.js