const test = require('node:test')
const assert = require('node:assert/strict')

const Session = require('../models/session.model')
const Song = require('../models/song.model')
const User = require('../models/user.model')
const { nextCutoff } = require('../services/sessionScheduler.service')
const { getOverview } = require('../services/sessionOverview.service')

const lean = (value) => { const chain = { select: () => chain, lean: async () => value }; return chain }
const io = { engine: { clientsCount: 7 } }

test('overview gộp hàng chờ, phiếu, PC bid (trừ Core tặng) và người góp bài', async (t) => {
  t.mock.method(Session, 'findOne', () => lean({ _id: 'phien', playedCount: 3 }))
  t.mock.method(Song, 'find', () => lean([
    { addedBy: 'an', playing: true, duration: 200, votes: [{ type: 'up' }], bidScore: 5, coreBoost: 5 },
    { addedBy: 'an', playing: false, duration: 180, votes: [{ type: 'up' }, { type: 'down' }], bidScore: 25, coreBoost: 5 },
    { addedBy: 'binh', playing: false, duration: null, votes: [], bidScore: 0 },
  ]))
  t.mock.method(User, 'find', () => lean([
    { _id: 'binh', username: 'binh', avatarId: 'cat', color: '#fff' },
    { _id: 'an', username: 'an', displayName: 'An', avatarId: 'dog', color: '#000' },
  ]))
  const overview = await getOverview(io)
  assert.deepEqual(overview.queue, { count: 2, totalSeconds: 180, unknownDurations: 1 })
  assert.deepEqual(overview.votes, { up: 2, down: 1 })
  assert.equal(overview.bidTotal, 20)
  assert.equal(overview.playedCount, 3)
  assert.deepEqual(overview.online, { connections: 7, users: null })
  assert.deepEqual(overview.autoEndAt, nextCutoff())
  assert.deepEqual(overview.contributors, [
    { userId: 'an', displayName: 'An', username: 'an', avatarId: 'dog', color: '#000', count: 2 },
    { userId: 'binh', displayName: 'binh', username: 'binh', avatarId: 'cat', color: '#fff', count: 1 },
  ])
  assert.equal('songCountByUser' in overview, false)
})

test('overview khi chưa mở phiên', async (t) => {
  t.mock.method(Session, 'findOne', () => lean(null))
  t.mock.method(Song, 'find', () => assert.fail('Không có phiên thì không đọc bài hát'))
  t.mock.method(User, 'find', () => lean([]))
  assert.deepEqual(await getOverview(io), {
    session: null,
    autoEndAt: null,
    online: { connections: 7, users: null },
    queue: { count: 0, totalSeconds: 0, unknownDurations: 0 },
    votes: { up: 0, down: 0 },
    bidTotal: 0,
    playedCount: 0,
    contributors: [],
  })
})
