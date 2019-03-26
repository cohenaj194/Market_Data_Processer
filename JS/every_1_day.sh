#!/bin/bash

# Offset from the Main Gw2 scripts
sleep 10m

# Kill previous scripts
pkill -f "node controller_accounts.js"
pkill -f "node controller_transactions.js"
pkill -f "node controller_wvwStats.js"
pkill -f "node controller_listingGetting.js"
pkill -f "node controller_listingProcessing.js"
pkill -f "node controller_characters.js"
pkill -f "node controller_monitoring.js"