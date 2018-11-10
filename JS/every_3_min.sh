#!/bin/bash

# Kill previous scripts
pkill -f "node getListings.js"
wait 
echo "Get: Prices"
node getListings.js
wait
pkill -f "node processingController.js"
wait
echo "Process: Days rolling processing"
node processingController.js