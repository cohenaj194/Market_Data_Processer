#!/bin/bash

# Offset from the BnS Scripts
#sleep 2m

echo "Get: IDs"
node getIDs.js 

echo "Set: Cache"
node setCache.js 

wait
echo "Get: Info"
node getItemData.js 

wait
echo "Get: Prices"
node getPrice.js 