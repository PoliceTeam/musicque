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

  await t.test('mỗi mùa mở được, mở lần hai cùng ngày không cộng thêm, activity mang theo mùa', async () => {
    const user = await User.create({ username: 'tet-user', polites: 0 })
    const events = []
    const io = { emit: (name, payload) => events.push([name, payload]) }
    const days = [new Date(2026, 11, 26, 9), new Date(2026, 11, 31, 9), new Date(2027, 0, 1, 9), new Date(2027, 1, 8, 23)]
    let total = 0
    for (const date of days) {
      const first = await service.openGift(user, io, date)
      const second = await service.openGift(user, io, date)
      assert.equal(first.alreadyOpened, false)
      assert.equal(second.alreadyOpened, true)
      assert.deepEqual(second.gift, first.gift)
      total += first.gift.amount
      assert.equal((await User.findById(user._id)).polites, total)
    }
    assert.deepEqual(events.map(([name, payload]) => [name, payload.type, payload.event]), [
      ['activity_event', 'christmas_gift', 'christmas'],
      ['activity_event', 'christmas_gift', 'newyear'],
      ['activity_event', 'christmas_gift', 'newyear'],
      ['activity_event', 'christmas_gift', 'tet'],
    ])
    const keys = (await Transaction.find({ userId: user._id }).sort({ createdAt: 1 })).map((row) => row.operationKey)
    assert.deepEqual(keys, ['2026-12-26', '2026-12-31', '2027-01-01', '2027-02-08']
      .map((dayKey) => `christmas_gift:${user._id}:${dayKey}`))

    const newyear = await service.getState(user, new Date(2027, 0, 2, 9))
    assert.equal(newyear.active, true)
    assert.equal(newyear.event, 'newyear')
    assert.equal(newyear.todayGift, null)
    assert.deepEqual(newyear.openedDays, ['2026-12-31', '2027-01-01'])
    assert.deepEqual(
      { ...newyear.season, days: newyear.season.days.length },
      { event: 'newyear', startsOn: '2026-12-27', endsOn: '2027-01-04', totalDays: 9, month: 12, days: 9 },
    )
    assert.deepEqual(newyear.tiers.map((tier) => tier.id), ['sparkler', 'cake', 'balloon', 'cheers', 'firework'])

    const tet = await service.getState(user, new Date(2027, 1, 8, 9))
    assert.equal(tet.todayGift.event, 'tet')
    assert.deepEqual(tet.openedDays, ['2027-02-08'])
    assert.equal(tet.totalReceived, tet.todayGift.amount)
    // Danh sách chung vẫn giữ lượt mở của hai mùa trước.
    const mine = tet.recent.filter((gift) => gift.userId === String(user._id))
    assert.deepEqual(mine.map((gift) => gift.event), ['tet', 'newyear', 'newyear', 'christmas'])
  })

  await t.test('hộp Giáng sinh chưa cộng PC vẫn được cộng nốt sau khi đổi mùa', async () => {
    const user = await User.create({ username: 'xmas-carry', polites: 0 })
    await ChristmasGift.create({ userId: user._id, dayKey: '2026-12-26', tier: 'bell', amount: 50 })
    const later = new Date(2026, 11, 27, 8)
    const state = await service.getState(user, later)
    await service.getState(user, later)
    assert.equal((await User.findById(user._id)).polites, 50)
    assert.deepEqual(state.openedDays, [])
    assert.equal(state.totalReceived, 0)
  })

  await t.test('ngoài mùa bị từ chối, state giới thiệu mùa Giáng sinh kế tiếp', async () => {
    const user = await User.create({ username: 'xmas-late', polites: 0 })
    for (const date of [new Date(2026, 11, 17, 23), new Date(2027, 1, 9, 0)]) {
      await assert.rejects(service.openGift(user, null, date), { code: 'SEASON_CLOSED' })
    }
    const state = await service.getState(user, new Date(2027, 1, 9, 9))
    assert.equal(state.active, false)
    assert.equal(state.event, null)
    assert.equal(state.season.event, 'christmas')
    assert.equal(state.season.startsOn, '2027-12-18')
    assert.equal(state.season.month, 12)
    assert.deepEqual(state.recent, [])
    assert.equal(state.tiers[0].id, 'candy')
  })
})
