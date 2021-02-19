let functions = require('../JS/functions')

module.exports = function (ctx) {
  const db = ctx.db
  const server = ctx.server


  let active = { beautify: true, fields: true, project: true, filter: true, ids: false, start: false, end: false }
  let catalogueFields = "uuid,blurb,categories,categoriesOld,categoryLifespansOld,dataId,description,excludedFeatures,firstAdded,giftable,hide,imageHash,itemGuid,latestEndDate,latestStartDate,name,randomchance,requiredFeatures,requirementMissing,returning,type,gemPrice,categoryLifespans,contentGuid,contents,sku,passwords,availableDate,gemStoreBannerItem,removeDate"
  let categoriesFields = "uuid,addendum,childCategories,description,displayname,featuredItemLifespan,featuredItems,firstAdded,name,parentCategories,childLifespans"
  let indexFields = "build,items"


  server.get('/gw2/v1/gemstore/catalogue/json', async (req, res, next) => {
    await functions.defaultPath(db, req, res, 'gemStoreCatalog', req.url, active, catalogueFields, undefined, undefined, { firstAdded: -1 })
    next()
  })

  server.get('/gw2/v1/gemstore/catalogue/keys', async (req, res, next) => {
    await functions.defaultPath(db, req, res, 'gemStoreCatalog', req.url, active, catalogueFields, 'key')
    next()
  })

  server.get('/gw2/v1/gemstore/catalogue/feed/:type', async (req, res, next) => {
    await functions.defaultPath(db, req, res, 'gemStoreCatalog', req.url, active, catalogueFields, "feed", undefined, {firstAdded: -1})
    next()
  })

  server.get('/gw2/v1/gemstore/categories/json', async (req, res, next) => {
    await functions.defaultPath(db, req, res, 'gemStoreCategories', req.url, active, categoriesFields, undefined, undefined, { firstAdded: -1 })
    next()
  })

  server.get('/gw2/v1/gemstore/categories/keys', async (req, res, next) => {
    await functions.defaultPath(db, req, res, 'gemStoreCategories', req.url, active, categoriesFields, 'key')
    next()
  })

  server.get('/gw2/v1/gemstore/index/json', async (req, res, next) => {
    await functions.defaultPath(db, req, res, 'gemStoreIndex', req.url, active, indexFields, undefined, undefined, { build: -1 })
    next()
  })
}
