#!/bin/bash
parent_path=$( cd "$(dirname "${BASH_SOURCE[0]}")" ; pwd -P )
cd "$parent_path"
cd ../

# Kill previous build
pkill -f "node controller_build.js"

echo "Controller: Build"
node ./build/src/JS/controller_build.js