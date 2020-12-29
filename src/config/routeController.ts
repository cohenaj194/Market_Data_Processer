import {Ctx} from "./db_entities";
import {recipes} from "../routes/recipes"


export const routes = (ctx: Ctx) => {
  require('../routes/items.js')(ctx)
  recipes(ctx)
  require('../routes/history.js')(ctx)
  require('../routes/status.js')(ctx)
  require('../routes/skins')(ctx)
  require('../routes/achievements')(ctx)
  require('../routes/currencies')(ctx)
  require('../routes/misc')(ctx)
  require('../routes/build')(ctx)
  require('../routes/gemstore')(ctx)
}
