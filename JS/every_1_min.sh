#!/bin/bash

echo "Controller: Build"
node controller_build.js

echo "Controller: Transactions"
node controller_transactions.js

echo "Controller: WvWStats"
node controller_wvwStats.js

#pkill -f "node controller_listingProcessing.js"
#wait
#echo "Controller: Listings - Process"
#node controller_listingProcessing.js