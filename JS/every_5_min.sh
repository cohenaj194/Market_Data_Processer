#!/bin/bash

# Offset from the BnS Scripts
sleep 2m

echo "Get: IDs"
node getIDs.js &

echo "Get: IDs"
node setCache.js &

wait
echo "Get: Prices"
node getPrice.js five &