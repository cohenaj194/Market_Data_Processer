import {Db} from "./db";

// this creates teh collections
export const collections = async (db: Db)=>{
    await db.createCollection("allInfo")
    await db.createCollection("allInfo")
    await db.createCollection("marketTotals")
    await db.createCollection("monitoring")
    await db.createCollection("misc_raidMarketable")
    await db.createCollection("misc_festivals")
    await db.createCollection("achievements")
    await db.createCollection("currencies")
    await db.createCollection("items")
    await db.createCollection("skins")
    await db.createCollection("recipes")
    await db.createCollection("itemStats")
    await db.createCollection("listings")
    await db.createCollection("marketDataArchive")
    await db.createCollection("marketDataArchiveTemp")
    await db.createCollection("gemStoreCatalog")
    await db.createCollection("gemStoreCategories")
    await db.createCollection("gemStoreIndex")
};

// this creates teh indexes
export const indexes = async (db: Db)=>{
    await db.collection('allInfo').createIndex({ 'id': 1 })
    await db.collection('allInfo').createIndex({ 'lastHourlyUpdate': 1 })
    await db.collection('allInfo').createIndex({ 'lastStatsUpdate': 1 })
    await db.collection('allInfo').createIndex({ 'lastUpdate': 1 })
    await db.collection('allInfo').createIndex({ 'name': 1 })
    //await db.collection('allInfo').createIndex({ 'marketable': 1 })
    await db.collection('allInfo').createIndex({ 'firstAdded': 1 })

    await db.collection('marketTotals').createIndex({ 'date': 1 })
    await db.collection('marketTotals').createIndex({ 'id': 1 })

    await db.collection('monitoring').createIndex({ 'time': 1, 'type': 1 })

    await db.collection('misc_raidMarketable').createIndex({ 'row': 1 })
    await db.collection('misc_festivals').createIndex({ 'row': 1 })
    await db.collection('achievements').createIndex({ 'id': 1 })
    await db.collection('currencies').createIndex({ 'id': 1 })
    await db.collection('items').createIndex({ 'id': 1 })
    await db.collection('skins').createIndex({ 'id': 1 })
    await db.collection('recipes').createIndex({ 'id': 1 })
    await db.collection('itemStats').createIndex({ 'id': 1 })


    await db.collection('listings').createIndex({ 'id': 1 })
    await db.collection('listings').createIndex({ 'lastUpdate': 1 })
    await db.collection('listings').createIndex({ 'iso': 1 })
    await db.collection('listings').createIndex({ 'deleteDate': 1 })
    await db.collection('listings').createIndex({ 'itemID': 1 })
    await db.collection('listings').createIndex({ 'itemID': 1, 'iso': 1 })
    await db.collection('listings').createIndex({ 'itemID': 1, 'deleteDate': 1 })

    await db.collection('marketDataArchive').createIndex({ 'itemID': 1 })
    await db.collection('marketDataArchive').createIndex({ 'id': 1 })
    await db.collection('marketDataArchive').createIndex({ 'deleteDate': 1 , "type": 1})
    await db.collection('marketDataArchive').createIndex({ 'itemID': 1, "type":1 })
    await db.collection('marketDataArchive').createIndex({ 'itemID': 1, "type":1, "date":1 })
    await db.collection('marketDataArchive').createIndex({ 'type': 1 })
    await db.collection('marketDataArchive').createIndex({ 'date': 1 })

    // marketDataArchiveTemp
    await db.collection('marketDataArchiveTemp').createIndex({ 'itemID': 1 })
    await db.collection('marketDataArchiveTemp').createIndex({ 'id': 1 })
    await db.collection('marketDataArchiveTemp').createIndex({ 'deleteDate': 1 , "type": 1})
    await db.collection('marketDataArchiveTemp').createIndex({ 'itemID': 1, "type":1 })
    await db.collection('marketDataArchiveTemp').createIndex({ 'type': 1 })
    await db.collection('marketDataArchiveTemp').createIndex({ 'date': 1 })

    await db.collection('gemStoreCatalog').createIndex({ 'uuid': 1 })
    await db.collection('gemStoreCatalog').createIndex({ 'dataId': 1 })
    await db.collection('gemStoreCatalog').createIndex({ 'firstAdded': 1 })

    await db.collection('gemStoreCategories').createIndex({ 'uuid': 1 })

    await db.collection('gemStoreIndex').createIndex({ 'build': 1 })
};

