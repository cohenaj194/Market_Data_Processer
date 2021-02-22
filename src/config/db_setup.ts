import {Db} from "./db";

// this creates teh collections
export const collections = async (db: Db)=>{
    await db.createCollection("allInfo").catch(() => {});
    //await db.createCollection("allInfo").catch(() => {});
    await db.createCollection("marketTotals").catch(() => {});
    //await db.createCollection("monitoring").catch(() => {});
    await db.createCollection("misc_raidMarketable").catch(() => {});
    await db.createCollection("misc_festivals").catch(() => {});
    await db.createCollection("achievements").catch(() => {});
    await db.createCollection("currencies").catch(() => {});
    await db.createCollection("items").catch(() => {});
    await db.createCollection("skins").catch(() => {});
    await db.createCollection("recipes").catch(() => {});
    await db.createCollection("itemStats").catch(() => {});
    //await db.createCollection("listings").catch(() => {});
    await db.createCollection("marketDataArchive").catch(() => {});
    await db.createCollection("marketDataArchiveTemp").catch(() => {});
    await db.createCollection("gemStoreCatalog").catch(() => {});
    await db.createCollection("gemStoreCategories").catch(() => {});
    await db.createCollection("gemStoreIndex").catch(() => {});
};

// this creates teh indexes
export const indexes = async (db: Db)=>{
    await db.collection('allInfo').createIndex({ 'id': 1 }).catch(err => console.log(err));
    await db.collection('allInfo').createIndex({ 'lastHourlyUpdate': 1 }).catch(err => console.log(err));
    await db.collection('allInfo').createIndex({ 'lastStatsUpdate': 1 }).catch(err => console.log(err));
    await db.collection('allInfo').createIndex({ 'lastUpdate': 1 }).catch(err => console.log(err));
    await db.collection('allInfo').createIndex({ 'name': 1 }).catch(err => console.log(err));
    //await db.collection('allInfo').createIndex({ 'marketable': 1 })
    await db.collection('allInfo').createIndex({ 'firstAdded': 1 }).catch(err => console.log(err));

    await db.collection('marketTotals').createIndex({ 'date': 1 }).catch(err => console.log(err));
    await db.collection('marketTotals').createIndex({ 'id': 1 }).catch(err => console.log(err));

    await db.collection('monitoring').createIndex({ 'time': 1, 'type': 1 }).catch(err => console.log(err));

    await db.collection('misc_raidMarketable').createIndex({ 'row': 1 }).catch(err => console.log(err));
    await db.collection('misc_festivals').createIndex({ 'row': 1 }).catch(err => console.log(err));
    await db.collection('achievements').createIndex({ 'id': 1 }).catch(err => console.log(err));
    await db.collection('currencies').createIndex({ 'id': 1 }).catch(err => console.log(err));
    await db.collection('items').createIndex({ 'id': 1 }).catch(err => console.log(err));
    await db.collection('skins').createIndex({ 'id': 1 }).catch(err => console.log(err));
    await db.collection('recipes').createIndex({ 'id': 1 }).catch(err => console.log(err));
    await db.collection('itemStats').createIndex({ 'id': 1 }).catch(err => console.log(err));

/*
    await db.collection('listings').createIndex({ 'id': 1 }).catch(err => console.log(err));
    await db.collection('listings').createIndex({ 'lastUpdate': 1 }).catch(err => console.log(err));
    await db.collection('listings').createIndex({ 'iso': 1 }).catch(err => console.log(err));
    await db.collection('listings').createIndex({ 'deleteDate': 1 }).catch(err => console.log(err));
    await db.collection('listings').createIndex({ 'itemID': 1 }).catch(err => console.log(err));
    await db.collection('listings').createIndex({ 'itemID': 1, 'iso': 1 }).catch(err => console.log(err));
    await db.collection('listings').createIndex({ 'itemID': 1, 'deleteDate': 1 }).catch(err => console.log(err));
 */

    await db.collection('marketDataArchive').createIndex({ 'itemID': 1 }).catch(err => console.log(err));
    await db.collection('marketDataArchive').createIndex({ 'id': 1 }).catch(err => console.log(err));
    await db.collection('marketDataArchive').createIndex({ 'deleteDate': 1 , "type": 1}).catch(err => console.log(err));
    await db.collection('marketDataArchive').createIndex({ 'itemID': 1, "type":1 }).catch(err => console.log(err));
    await db.collection('marketDataArchive').createIndex({ 'itemID': 1, "type":1, "date":1 }).catch(err => console.log(err));
    await db.collection('marketDataArchive').createIndex({ 'type': 1 }).catch(err => console.log(err));
    await db.collection('marketDataArchive').createIndex({ 'date': 1 }).catch(err => console.log(err));

    // marketDataArchiveTemp
    await db.collection('marketDataArchiveTemp').createIndex({ 'itemID': 1 }).catch(err => console.log(err));
    await db.collection('marketDataArchiveTemp').createIndex({ 'id': 1 }).catch(err => console.log(err));
    await db.collection('marketDataArchiveTemp').createIndex({ 'deleteDate': 1 , "type": 1}).catch(err => console.log(err));
    await db.collection('marketDataArchiveTemp').createIndex({ 'itemID': 1, "type":1 }).catch(err => console.log(err));
    await db.collection('marketDataArchiveTemp').createIndex({ 'type': 1 }).catch(err => console.log(err));
    await db.collection('marketDataArchiveTemp').createIndex({ 'date': 1 }).catch(err => console.log(err));

    await db.collection('gemStoreCatalog').createIndex({ 'uuid': 1 }).catch(err => console.log(err));
    await db.collection('gemStoreCatalog').createIndex({ 'dataId': 1 }).catch(err => console.log(err));
    await db.collection('gemStoreCatalog').createIndex({ 'firstAdded': 1 }).catch(err => console.log(err));

    await db.collection('gemStoreCategories').createIndex({ 'uuid': 1 }).catch(err => console.log(err));

    await db.collection('gemStoreIndex').createIndex({ 'build': 1 }).catch(err => console.log(err));
};

