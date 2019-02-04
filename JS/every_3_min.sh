#!/bin/bash

# Kill previous scripts
#pkill -f "node getListings.js"
wait
echo "Controller: Listings - Get"
node controller_listingGetting.js
wait

echo "Controller: Listings - Process"
node controller_listingProcessing.js

echo "Controller: Monitoring"
node controller_monitoring.js