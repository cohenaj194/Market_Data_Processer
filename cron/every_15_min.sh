#!/bin/bash
parent_path=$( cd "$(dirname "${BASH_SOURCE[0]}")" ; pwd -P )
cd "$parent_path"
cd ../

# Kill previous build
pkill -f "node ./build/src/JS/controller_gems.js"

echo "Controller: Gems"
#node ./build/src/JS/controller_gems.js