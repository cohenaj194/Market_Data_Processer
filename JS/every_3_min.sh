#!/bin/bash

echo "Controller: Listings - Get"
node controller_listingGetting.js

echo "Controller: Listings - Process"
node controller_listingProcessing.js

# disabling for the moment until i cna sort it out
#echo "Controller: Monitoring"
#node controller_monitoring.js