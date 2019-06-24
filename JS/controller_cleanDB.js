const mongodb = require('mongodb').MongoClient
const config = require('../config/config')

let requests = { deleted: 0 }
let cleanupDate = new Date()
cleanupDate.setDate(cleanupDate.getDate() - 3)
cleanupDate.setUTCHours(0, 0, 0, 0)
cleanupDate = cleanupDate.toISOString()

controller()
async function controller () {
  const client = await mongodb.connect(config.db.uri, { useNewUrlParser: true }).catch((err) => { console.log('error', err); process.exit(1) })
  const db = client.db(config.db.database)

  let existingItemsRaw = await db.collection('allInfo').find({ marketable: true }).project({ id: 1 }).sort({ id: -1 }).toArray().catch((err) => { console.log('error', err) })

  for (let i = 0; i < existingItemsRaw.length; i++) {
    await cleanupCollection(db, 'marketData', existingItemsRaw[i].id, i, existingItemsRaw.length)
  }

  client.close()
}
// deleteDate
async function cleanupCollection (db, collection, id, current, total) {
  await db.collection(collection).deleteMany({ itemID: id, iso: { $lt: cleanupDate } }).then((result) => {
    requests.deleted += result.result.n
    console.log(current, total, id, requests.deleted)
  }).catch((err) => { console.log('error', err) })
}
