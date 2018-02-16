#!/bin/bash

echo "Get: IDs"
node getIDs.js

wait
echo "Get: Prices"
node getPrice.js hourly &