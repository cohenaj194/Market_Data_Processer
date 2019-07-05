let functions = require('../JS/functions')

controller()
async function controller () {
  let [db, client] = await functions.connectToDB ();

  let items = await db.collection('allInfo').find({ marketable: true }).project({ id: 1 }).sort({ id: -1 }).toArray().catch((err) => { console.log('error', err) })

  await cleanupManager(db, items)

  await functions.disconnectFromDB (client);
}

async function cleanupManager(db, items){
  let requests = { deleted: 0 }
  let cleanupDate = new Date()
  cleanupDate.setDate(cleanupDate.getDate() - 3)
  cleanupDate.setUTCHours(0, 0, 0, 0)
  cleanupDate = cleanupDate.toISOString()

  for (let i = 0; i < items.length; i++) {
    requests = await cleanupCollection(db, 'listings', items[i].id, cleanupDate , requests)
    console.log(i, items.length, items[i].id, requests.deleted)
  }
}

// deleteDate
async function cleanupCollection (db, collection, id, cleanupDate , requests) {
  await db.collection(collection)
    .deleteMany({ itemID: id, iso: { $lt: cleanupDate } })
    .then((result) => {requests.deleted += result.result.n})
    .catch((err) => { console.log('error', err) })
  return requests
}
