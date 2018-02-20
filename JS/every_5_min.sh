#!/bin/bash

# Offset from the BnS Scripts
sleep 2m

echo "Get: IDs"
node getIDs.js

wait
echo "Get: Prices"
node getPrice.js five &