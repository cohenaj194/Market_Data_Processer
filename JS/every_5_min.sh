#!/bin/bash

echo "Starting Fav EU"
node keepAlive.js EU

echo "Pulling advanced item info"
node getItemData.js

echo "Refreshing Character list"
node refreshCharacters.js