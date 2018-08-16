#!/bin/bash

# Offset from the BnS Scripts
#sleep 2m

# Kill previous scripts
pkill -f "node processingController.js"

echo "Get: IDs"
node getIDs.js

#echo "Set: Cache"
#node setCache.js

wait
echo "Get: Info"
node getItemData.js
node getItemStats.js
node getItemUpgrade.js

wait
echo "Process: Days rolling processing"
node processingController.js