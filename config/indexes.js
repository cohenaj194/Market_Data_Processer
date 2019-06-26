module.exports = async function (db) {
  await db.collection('allInfo').createIndex({ 'id': 1 })
  await db.collection('allInfo').createIndex({ 'lastHourlyUpdate': 1 })
  await db.collection('allInfo').createIndex({ 'lastStatsUpdate': 1 })
  await db.collection('allInfo').createIndex({ 'lastUpdate': 1 })
  await db.collection('allInfo').createIndex({ 'name': 1 })
  await db.collection('allInfo').createIndex({ 'marketable': 1 })
  await db.collection('allInfo').createIndex({ 'firstAdded': 1 })
  await db.collection('recipes').createIndex({ 'id': 1 })
  await db.collection('achievements').createIndex({ 'id': 1 })

  await db.collection('marketTotals').createIndex({ 'dateSort': 1 })
  await db.collection('marketTotals').createIndex({ 'date': 1 })

  await db.collection('requestsToOfficialAPI').createIndex({ 'active': 1 })
  await db.collection('requestsIn').createIndex({ 'active': 1 })

  await db.collection('requestsToOfficialAPI').createIndex({ 'type': 1, 'date': 1, 'active': 1 })
  await db.collection('requestsIn').createIndex({ 'type': 1, 'date': 1, 'active': 1 })

  await db.collection('monitoring').createIndex({ 'time': 1, 'type': 1 })

  await db.collection('marketData').createIndex({ 'id': 1 })
  await db.collection('marketData').createIndex({ 'itemID': 1 })
  await db.collection('marketData').createIndex({ 'iso': 1 })
  await db.collection('marketDataArchive').createIndex({ 'id': 1 })
  await db.collection('marketDataArchive').createIndex({ 'itemID': 1 })
  await db.collection('marketDataArchive').createIndex({ 'itemID': 1, 'date': 1 })
  await db.collection('marketDataArchive').createIndex({ 'date': 1 })

  await db.collection('currencies').createIndex({ 'id': 1 })

  await db.collection('misc_raidMarketable').createIndex({ 'row': 1 })
}
