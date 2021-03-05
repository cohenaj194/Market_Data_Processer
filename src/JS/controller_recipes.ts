import Proxy from "../classes/Proxy"
import { PG_Manager } from "../config/db"
import { recipes } from "../config/db_entities"
const proxy = new Proxy()

main().then(() => console.log("Complete")).catch((err) => console.log(err))
async function main(){
  // pulling from teh gw2e repo for it
  let forge_url =  "https://raw.githubusercontent.com/gw2efficiency/custom-recipes/master/recipes.json"
  let forge_result = await proxy.get(forge_url).catch(err => {console.log(err);return {status:500}})
  // filter out errors
  if (typeof forge_result === 'undefined' || forge_result.status !== 200 || typeof forge_result.data === 'undefined') { return }

  let forge_data: recipes[] = forge_result.data

  // do a small bit of tidy up
  for(let i=0;i<forge_data.length;i++){
    // give ID as an inverse of its position
    forge_data[i].id = (i+1) * -1
    // set type
    forge_data[i].type = "MysticForge"
  }

  let pg =  new PG_Manager();
  await pg.lift()

  await pg.update_bulk<recipes>(recipes, forge_data, 100000)

  await pg.down();
}