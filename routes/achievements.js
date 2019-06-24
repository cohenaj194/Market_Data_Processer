const custom = require('silveress_custom')
const customExtra = require('silveress_custom/silveress_custom_extra')
const data = require('../config/data.json')
const key = data.key

module.exports = function (ctx) {
  const db = ctx.db
  const server = ctx.server
  const ga = ctx.ga

  server.get('/gw2/v1/achievements/json', async (req, res, next) => {
    if (req.header('auth') !== key) { customExtra.sendPageview(req, ga) }
    let sortedQuery = custom.querySorter(req.query, { beautify: true, fields: true, project: true, filter: true, ids: false, start: false, end: false }, 'achievements', 'id,icon,name,description,requirement,locked_text,type,flags,tiers,prerequisites,rewards,bits,point_cap')

    db.collection('achievements')
      .find(sortedQuery.find)
      .project(sortedQuery.project)
      .sort({ id: 1 })
      .toArray()
      .then(result => res.sendRaw(200, custom.beautifyJSON(result, sortedQuery.beautify), { 'Content-Type': 'application/json; charset=utf-8' }))
      .catch(err => res.send(500, err))
    let group = '/gw2/v1/achievements/json'
    await custom.logToDB(db, 'monitoring', 'requestsIn', group, 'success', custom.bumpRequests(group, { requests: { count: 0, times: {} } }), false, 100)
    next()
  })

  server.get('/gw2/v1/achievements/keys', async (req, res, next) => {
    if (req.header('auth') !== key) { customExtra.sendPageview(req, ga) }
    const keysOutput = await db.collection('achievements')
      .find({})
      .limit(1000)
      .sort({ id: 1 })
      .toArray()
      .catch(err => res.send(500, err))

    let keys = []
    for (let i = 0; i < keysOutput.length; i++) {
      let itemKeys = Object.keys(keysOutput[i])
      for (let ii = 0; ii < itemKeys.length; ii++) {
        if (keys.indexOf(itemKeys[ii]) === -1 && itemKeys[ii] !== '_id') {
          keys.push(itemKeys[ii])
        }
      }
    }
    res.sendRaw(200, custom.beautifyJSON(keys, 'human'), { 'Content-Type': 'application/json; charset=utf-8' })
    let group = '/gw2/v1/achievements/keys'
    await custom.logToDB(db, 'monitoring', 'requestsIn', group, 'success', custom.bumpRequests(group, { requests: { count: 0, times: {} } }), false, 100)
    next()
  })
}
