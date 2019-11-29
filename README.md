# Gw2 API Parser.

This is the source code for my parser that outputs:  
https://api.datawars2.ie/gw2/v1/items/json    
https://api.datawars2.ie/gw2/v1/items/csv    
https://api.datawars2.ie/gw2/v1/recipes/json  
https://api.datawars2.ie/gw2/v1/recipes/csv    

## Usage
### Google sheets

``=importdata("https://api.datawars2.ie/gw2/v1/items/csv")``  
``=importdata("https://api.datawars2.ie/gw2/v1/items/csv?fields=id,name")``  
``=importdata("https://api.datawars2.ie/gw2/v1/recipes/csv")``

Once you paste the formula in wait 30s or so for it to be saved and tghen refresht eh page.  
From what I can tell Google sheets loads it in the background but as so many cells are edited at once it does not show the result but refreshing solves this.

### Excel

[Microsoft's documentation](https://support.office.com/en-us/article/import-or-export-text-txt-or-csv-files-5250ac4c-663c-47ce-937b-339e391393ba?ui=en-US&rs=en-US&ad=US)  


## Selfhosting it

Please refer to [Contributing Document](https://gitlab.com/Silvers_Gw2/Market_Data_Processer/blob/master/CONTRIBUTING.md)

## Contact
If you have any suggestions just ask and I will try to incorporate them in.

* Silver#5563 on Discord
* Silveress_Golden on reddit  