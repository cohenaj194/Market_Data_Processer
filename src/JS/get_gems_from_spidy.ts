// ye pretty shameless but theya re the only ones with teh data going right back to the beginning

import Proxy from "../classes/Proxy"
import { DB_Manager } from "../config/db"
import { Gem_Price_Gold, Gem_Price_Gem } from "../config/db_entities"
import { db } from "../config/config"

const proxy = new Proxy()

controller().then(() => console.log("Complete")).catch((err) => console.log(err))
async function controller () {
    let dbManager = new DB_Manager();
    await dbManager.lift(db.uri, db.database)

    await get_spidy_gem_data(dbManager)

    await dbManager.down();
}



interface Spidy_Result {
    data: Array<[number,number]>;
    name: string;
}
async function get_spidy_gem_data(dbManager: DB_Manager){
    let result: Spidy_Result[] = await proxy.get(`https://www.gw2spidy.com/gem_chart`)
        .then((result)=> result.data )
        .catch((err) => {console.log(err); return []});

    if(result.length === 0){return}

    let gold_to_gems = result.filter(item => item.name === "Gold To Gems Raw Data")
    if(gold_to_gems.length === 1){
        let raw_data = gold_to_gems[0];

        let to_insert:Gem_Price_Gold[] = [];

        for(let i=0;i< raw_data.data.length;i++){
            let [date,value] =  raw_data.data[i]

            let tmp: Gem_Price_Gold = {
                iso: new Date(date).toISOString(),
                price: value/100
            }
            to_insert.push(tmp);
        }
        await dbManager.update_bulk(Gem_Price_Gold, to_insert, undefined, "iso");
    }


    let gems_to_gold = result.filter(item => item.name === "Gems to Gold Raw Data")
    if(gems_to_gold.length === 1){
        let raw_data = gems_to_gold[0];

        let to_insert:Gem_Price_Gem[] = [];

        for(let i=0;i< raw_data.data.length;i++){
            let [date,value] =  raw_data.data[i]

            let tmp: Gem_Price_Gem = {
                iso: new Date(date).toISOString(),
                price: value/100
            }
            to_insert.push(tmp);
        }
        await dbManager.update_bulk(Gem_Price_Gem, to_insert, undefined, "iso");
    }
}