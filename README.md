# Silveress's Gw2 API Parser.

This is the source code for my parser that outputs:  
https://api.silveress.ie/gw2/v1/output/json  
https://api.silveress.ie/gw2/v1/output/csv  
For use in spreadsheets.

If you have any suggestions just ask and I will try to incorporate them in.

## Requirements

* Mongodb
* node.js

## Instructions

1. Copy project via git or by extracting the zip [here](https://gitlab.com/Silveress_Gw2/Market_Data_Processer/repository/master/archive.zip)
2. Open cmd or powershell in the folder.
3. Run "npm run firstrun" to get started, this will start mongo, copy the config files and start the api server on port 85.
4. Once complete go to http://localhost:85/gw2/v1/output/json in your browser

### Second Run +
1. To start it after the first time open three (3) cmd windows.
1. In the first window run "npm run startDBWindows"
2. In the second run "npm start"
3. In the third run "npm run refreshData" and all the data will be refreshed

## Extras
* The data.json can be edited to fiddle around with stuff
* Silver#5563 on Discord
* Silveress_Golden on reddit