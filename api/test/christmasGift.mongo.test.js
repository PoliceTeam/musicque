const test = require('node:test')
const assert = require('node:assert/strict')
const crypto = require('crypto')
const mongoose = require('mongoose')
const User = require('../models/user.model')
const ChristmasGift = require('../models/christmasGift.model')
const Transaction = require('../models/coinTransaction.model')
const service = require('../services/christmasGift.service')

// Chỉ dùng database ngẫu nhiên dành cho bài kiểm thử, không chạm database app.
test('Mongo thật: mở đồng thời chỉ cộng một lần, retry cộng nốt, ngoài mùa bị chặn', {
  skip: !process.env.CHRISTMAS_TEST_MONGO_URI,
}, async (t) => {
  await mongoose.connect(process.env.CHRISTMAS_TEST_MONGO_URI, {
    dbName: `musicque_christmas_test_${crypto.randomBytes(6).toString('hex')}`,
    serverSelectionTimeoutMS: 5000,
  })
  t.after(async () => { await mongoose.connection.dropDatabase(); await mongoose.disconnect() })
  await Promise.all([ChristmasGift.createIndexes(), Transaction.createIndexes(), User.createIndexes()])
  const now = new Date(2026, 11, 20, 10)

  await t.test('20 request cùng lúc → một hộp, một lần cộng', async () => {
    const user = await User.create({ username: 'xmas-race', polites: 100 })
    const results = await Promise.all(Array.from({ length: 20 }, () => service.openGift(user, null, now)))
    assert.equal(results.filter((result) => !result.alreadyOpened).length, 1)
    const fresh = await User.findById(user._id)
    const gift = await ChristmasGift.findOne({ userId: user._id })
    assert.equal(fresh.polites, 100 + gift.amount)
    assert.equal(await Transaction.countDocuments({ userId: user._id, type: 'christmas_gift' }), 1)
    const state = await service.getState(fresh, now)
    assert.equal(state.todayGift.amount, gift.amount)
    assert.deepEqual(state.openedDays, ['2026-12-20'])
  })

  await t.test('hộp đã tạo nhưng chưa cộng → getState cộng nốt đúng một lần', async () => {
    const user = await User.create({ username: 'xmas-crash', polites: 0 })
    await ChristmasGift.create({ userId: user._id, dayKey: '2026-12-20', tier: 'bell', amount: 50 })
    await service.getState(user, now)
    await service.getState(user, now)
    assert.equal((await User.findById(user._id)).polites, 50)
  })

  await t.test('thả cảm xúc: đổi emoji, bấm lại để gỡ, không tự thả cho mình', async () => {
    const owner = await User.create({ username: 'xmas-owner', polites: 0 })
    const fan = await User.create({ username: 'xmas-fan', displayName: 'Fan', polites: 0 })
    const { gift } = await service.openGift(owner, null, now)
    let result = await service.react(fan, gift.id, '🎉')
    assert.deepEqual(result.reactions.map((r) => [r.emoji, r.count]), [['🎉', 1]])
    result = await service.react(fan, gift.id, '🤣')
    assert.deepEqual(result.reactions.map((r) => [r.emoji, r.count, r.names[0]]), [['🤣', 1, 'Fan']])
    await Promise.all(Array.from({ length: 5 }, () => service.react(fan, gift.id, '😱')))
    const doc = await ChristmasGift.findById(gift.id)
    assert.ok(doc.reactions.length <= 1)
    await assert.rejects(service.react(owner, gift.id, '🎉'), { code: 'OWN_GIFT' })
    await assert.rejects(service.react(fan, gift.id, '💩'), { code: 'BAD_REACTION' })
  })

  await t.test('ngoài 18–26/12 bị từ chối', async () => {
    const user = await User.create({ username: 'xmas-late', polites: 0 })
    await assert.rejects(service.openGift(user, null, new Date(2026, 11, 27, 9)), { code: 'SEASON_CLOSED' })
  })
})
