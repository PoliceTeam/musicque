const test = require('node:test')
const assert = require('node:assert/strict')
const {
  GIFT_TIERS, WISHES, NOEL_MULTIPLIER, dayKeyOf, isGiftDay, isNoelDay, seasonDayKeys, drawGift,
} = require('../utils/christmasGift')

const day = (month, date, hour = 12) => new Date(2026, month - 1, date, hour)

test('mùa phát quà 18–26/12 theo giờ địa phương, tính cả hai biên', () => {
  assert.equal(isGiftDay(day(12, 17, 23)), false)
  assert.equal(isGiftDay(new Date(2026, 11, 18, 0, 0, 0)), true)
  assert.equal(isGiftDay(new Date(2026, 11, 26, 23, 59, 59)), true)
  assert.equal(isGiftDay(day(12, 27, 0)), false)
  assert.equal(isGiftDay(day(11, 20)), false)
  assert.deepEqual(seasonDayKeys(2026), [
    '2026-12-18', '2026-12-19', '2026-12-20', '2026-12-21', '2026-12-22',
    '2026-12-23', '2026-12-24', '2026-12-25', '2026-12-26',
  ])
  assert.equal(dayKeyOf(new Date(2026, 11, 5, 0, 30)), '2026-12-05')
})

test('trọng số cộng đủ 100 và mỗi roll rơi đúng một hạng', () => {
  assert.equal(GIFT_TIERS.reduce((sum, tier) => sum + tier.weight, 0), 100)
  const counts = Object.fromEntries(GIFT_TIERS.map((tier) => [tier.id, 0]))
  for (let roll = 0; roll < 100; roll++) {
    let calls = 0
    const gift = drawGift(day(12, 20), () => (++calls === 1 ? roll : 0))
    counts[gift.tier]++
    assert.equal(gift.amount, GIFT_TIERS.find((tier) => tier.id === gift.tier).amount)
    assert.equal(gift.noel, false)
    assert.equal(gift.wish, WISHES[0])
  }
  for (const tier of GIFT_TIERS) assert.equal(counts[tier.id], tier.weight)
})

test('đêm Noel 24 và ngày 25 nhân đôi quà', () => {
  assert.equal(isNoelDay(day(12, 23)), false)
  assert.equal(isNoelDay(day(12, 24)), true)
  assert.equal(isNoelDay(day(12, 25)), true)
  const gift = drawGift(day(12, 24), (min, max) => max - 1)
  assert.equal(gift.tier, 'star')
  assert.equal(gift.amount, 100 * NOEL_MULTIPLIER)
  assert.equal(gift.noel, true)
  assert.equal(gift.wish, WISHES[WISHES.length - 1])
})

test('gom cảm xúc theo thứ tự cố định, bỏ emoji không ai thả', () => {
  const { summarizeReactions } = require('../utils/christmasGift')
  const summary = summarizeReactions([
    { userId: 'b', displayName: 'B', emoji: '🤣' },
    { userId: 'a', displayName: 'A', emoji: '🎉' },
    { userId: 'c', displayName: 'C', emoji: '🤣' },
  ])
  assert.deepEqual(summary, [
    { emoji: '🎉', count: 1, userIds: ['a'], names: ['A'] },
    { emoji: '🤣', count: 2, userIds: ['b', 'c'], names: ['B', 'C'] },
  ])
})
