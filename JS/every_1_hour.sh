#!/bin/bash

echo "Get: Market EU"
node getMarket.js EU &

echo "Get: Market NA"
node getMarket.js NA &

echo "Get: Recipes"
node getRecipes.js

echo "Get: Dungeons"
node getDungeons.js

echo "Get: BnSTools Rankings"
node getBnSToolsModule.js

echo "Count: Equipment"
node countEquipment.js

wait
echo "Count: Characters"
node countCharacters.js

wait
echo "Count: Clans"
node countClans.js

wait
echo "Get: Items"
node getItemData.js

wait
echo "Count: Items"
node countItems.js