const test = require('node:test')
const assert = require('node:assert/strict')
const { emitActivity, recentActivity, MAX_RECENT } = require('../utils/activityEmitter')

test('phát sự kiện và nhớ lại theo thứ tự mới nhất trước, có giới hạn', () => {
  const sent = []
  const io = { emit: (name, event) => sent.push([name, event]) }
  for (let i = 0; i < MAX_RECENT + 5; i += 1) emitActivity(io, { type: 'song_added', songTitle: `Bài ${i}` })

  assert.equal(sent.length, MAX_RECENT + 5)
  assert.equal(sent[0][0], 'activity_event')
  assert.equal(recentActivity().length, MAX_RECENT)
  assert.equal(recentActivity()[0].songTitle, `Bài ${MAX_RECENT + 4}`)
  assert.ok(recentActivity()[0].id && recentActivity()[0].timestamp)
})

test('cùng id thì không lặp; gỡ bài Lookback thì biến mất khỏi danh sách', () => {
  emitActivity(null, { type: 'christmas_gift', id: 'gift-1' })
  emitActivity(null, { type: 'christmas_gift', id: 'gift-1' })
  assert.equal(recentActivity().filter((event) => event.id === 'gift-1').length, 1)

  emitActivity(null, { type: 'lookback_shared', id: 'lookback-9', share: { id: '9' } })
  assert.equal(recentActivity()[0].share.id, '9')
  emitActivity(null, { type: 'lookback_unshared', shareId: '9' })
  assert.ok(recentActivity().every((event) => event.type !== 'lookback_unshared' && event.share?.id !== '9'))
})
