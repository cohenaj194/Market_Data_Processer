#!/bin/bash

# Kill previous scripts
pkill -f "node getListings.js"
wait 
echo "Get: Prices"
node getListings.js