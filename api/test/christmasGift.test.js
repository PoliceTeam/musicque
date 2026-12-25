const test = require('node:test')
const assert = require('node:assert/strict')
const {
  GIFT_EVENTS, TET_DATES, GIFT_TIERS, NEWYEAR_TIERS, TET_TIERS, ALL_TIERS, WISHES, NEWYEAR_WISHES, TET_WISHES,
  NOEL_MULTIPLIER, dayKeyOf, giftEventOf, eventOfDayKey, eventDayKeys, giftChainRange, isNoelDay, drawGift, tiersOf, tierOf,
} = require('../utils/christmasGift')

const day = (month, date, hour = 12) => new Date(2026, month - 1, date, hour)

test('ranh giới ba mùa quà, đúng tới từng giây ở hai đầu ngày', () => {
  const cases = [
    [2026, 12, 17, null],
    [2026, 12, 18, 'christmas'],
    [2026, 12, 26, 'christmas'],
    [2026, 12, 27, 'newyear'],
    [2026, 12, 31, 'newyear'],
    [2027, 1, 1, 'newyear'],
    [2027, 1, 4, 'newyear'],
    [2027, 1, 5, 'tet'],
    [2027, 2, 6, 'tet'], // mùng 1
    [2027, 2, 8, 'tet'], // mùng 3
    [2027, 2, 9, null], // mùng 4
    [2027, 11, 20, null],
    [2033, 2, 2, 'tet'], // mùng 1 là 31/1, mùng 3 rơi sang tháng 2
    [2033, 2, 3, null],
  ]
  for (const [year, month, date, expected] of cases) {
    assert.equal(giftEventOf(new Date(year, month - 1, date, 0, 0, 0)), expected, `đầu ngày ${date}/${month}/${year}`)
    assert.equal(giftEventOf(new Date(year, month - 1, date, 23, 59, 59, 999)), expected, `cuối ngày ${date}/${month}/${year}`)
  }
  // Tháng 1/2026 chưa có trong bảng ngày Tết nên không có mùa tet, nhưng newyear vẫn đủ.
  assert.equal(giftEventOf(new Date(2026, 0, 4)), 'newyear')
  assert.equal(giftEventOf(new Date(2026, 0, 5)), null)
})

test('danh sách ngày từng mùa: Giáng sinh giữ nguyên, Năm mới vắt năm, Tết hết mùng 3', () => {
  const christmas = [
    '2026-12-18', '2026-12-19', '2026-12-20', '2026-12-21', '2026-12-22',
    '2026-12-23', '2026-12-24', '2026-12-25', '2026-12-26',
  ]
  const newyear = [
    '2026-12-27', '2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31',
    '2027-01-01', '2027-01-02', '2027-01-03', '2027-01-04',
  ]
  // Ngày nào trong cùng chuỗi cũng cho ra cùng một danh sách, kể cả khi đã sang năm.
  for (const date of [day(12, 20), day(12, 31), new Date(2027, 0, 2), new Date(2027, 1, 8, 23)]) {
    assert.deepEqual(eventDayKeys('christmas', date), christmas)
    assert.deepEqual(eventDayKeys('newyear', date), newyear)
    const tet = eventDayKeys('tet', date)
    assert.equal(tet.length, 35)
    assert.deepEqual([tet[0], tet[27], tet[34]], ['2027-01-05', '2027-02-01', '2027-02-08'])
    assert.deepEqual(giftChainRange(date), ['2026-12-18', '2027-02-08'])
  }
  // Hết mùng 3 thì nhìn sang chuỗi kế tiếp.
  assert.equal(eventDayKeys('christmas', new Date(2027, 1, 9))[0], '2027-12-18')
  assert.deepEqual(giftChainRange(new Date(2027, 1, 9)), ['2027-12-18', '2028-01-28'])
  // Năm chưa có ngày Tết: chuỗi dừng ở 4/1.
  assert.deepEqual(eventDayKeys('tet', new Date(2036, 11, 20)), [])
  assert.deepEqual(giftChainRange(new Date(2036, 11, 20)), ['2036-12-18', '2037-01-04'])
  assert.equal(dayKeyOf(new Date(2026, 11, 5, 0, 30)), '2026-12-05')
})

test('ba mùa nối liền nhau, mỗi ngày thuộc đúng một mùa', () => {
  for (const year of Object.keys(TET_DATES).map(Number)) {
    const inChain = new Date(year, 0, 1)
    const keys = GIFT_EVENTS.flatMap((event) => eventDayKeys(event, inChain))
    assert.equal(new Set(keys).size, keys.length)
    for (let i = 1; i < keys.length; i++) {
      const [y, m, d] = keys[i - 1].split('-').map(Number)
      assert.equal(dayKeyOf(new Date(y, m - 1, d + 1)), keys[i])
    }
    for (const event of GIFT_EVENTS) {
      for (const key of eventDayKeys(event, inChain)) assert.equal(eventOfDayKey(key), event)
    }
  }
})

test('thang quà Giáng sinh không đổi; Năm mới và Tết dùng đúng thang đó với id riêng', () => {
  assert.deepEqual(GIFT_TIERS.map(({ id, amount, weight }) => [id, amount, weight]), [
    ['candy', 10, 38], ['cookie', 20, 30], ['sock', 30, 18], ['bell', 50, 11], ['star', 100, 3],
  ])
  assert.equal(NOEL_MULTIPLIER, 2)
  const ladder = GIFT_TIERS.map(({ amount, weight }) => [amount, weight])
  for (const tiers of [NEWYEAR_TIERS, TET_TIERS]) {
    assert.deepEqual(tiers.map(({ amount, weight }) => [amount, weight]), ladder)
  }
  assert.deepEqual(NEWYEAR_TIERS.map((tier) => tier.id), ['sparkler', 'cake', 'balloon', 'cheers', 'firework'])
  assert.deepEqual(TET_TIERS.map((tier) => tier.id), ['seed', 'melon', 'cracker', 'mai', 'lixi'])
  assert.equal(new Set(ALL_TIERS.map((tier) => tier.id)).size, 15)
  assert.equal(tierOf('lixi').label, 'Lì xì đại cát')
  assert.equal(tierOf('candy').label, 'Kẹo gậy')
  assert.equal(tiersOf('tet'), TET_TIERS)
})

test('quà rút theo mùa của ngày, ngoài 24–25/12 không ngày nào nhân đôi', () => {
  const pick = (date, roll) => {
    let calls = 0
    return drawGift(date, (min, max) => (++calls === 1 ? roll : max - 1))
  }
  const seasons = [
    [eventDayKeys('newyear', day(12, 27)), NEWYEAR_TIERS, NEWYEAR_WISHES],
    [eventDayKeys('tet', day(12, 27)), TET_TIERS, TET_WISHES],
  ]
  for (const [keys, tiers, wishes] of seasons) {
    assert.ok(wishes.length >= 6 && wishes.length <= 8)
    for (const key of keys) {
      const [y, m, d] = key.split('-').map(Number)
      const date = new Date(y, m - 1, d, 9)
      assert.deepEqual(pick(date, 0), { tier: tiers[0].id, amount: 10, noel: false, wish: wishes[wishes.length - 1] })
      assert.deepEqual(pick(date, 99), { tier: tiers[4].id, amount: 100, noel: false, wish: wishes[wishes.length - 1] })
    }
  }
})

test('client và server cùng bảng ngày Tết, cùng ranh giới mùa, cùng hạng quà', async () => {
  const season = await import('../../client/src/utils/season.js')
  const gifts = await import('../../client/src/utils/christmasGift.js')
  assert.deepEqual({ ...season.TET_DATES }, TET_DATES)
  for (let date = new Date(2026, 11, 18, 12); date.getFullYear() < 2037; date.setDate(date.getDate() + 1)) {
    const beforeGifts = date.getMonth() === 11 && date.getDate() < 18 // trang trí từ 1/12, quà từ 18/12
    assert.equal(giftEventOf(date), beforeGifts ? null : season.getSeason(date), dayKeyOf(date))
  }
  assert.deepEqual(
    Object.entries(gifts.GIFT_PRESENTATION).map(([id, { event, emoji, label }]) => ({ id, event, emoji, label })),
    GIFT_EVENTS.flatMap((event) => tiersOf(event).map(({ id, emoji, label }) => ({ id, event, emoji, label }))),
  )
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

test('ngày mở quà tính theo giờ Việt Nam dù máy chủ chạy TZ nào', () => {
  const { execFileSync } = require('node:child_process')
  const script = `const g = require('./utils/christmasGift'); const at = (iso) => { const d = g.vietnamNow(new Date(iso)); return g.dayKeyOf(d) + ' ' + g.giftEventOf(d) }
    console.log([at('2026-12-26T16:59:59Z'), at('2026-12-26T17:00:00Z'), at('2027-02-08T16:59:00Z'), at('2027-02-08T17:00:00Z')].join('|'))`
  for (const TZ of ['UTC', 'Asia/Ho_Chi_Minh', 'America/New_York']) {
    const output = execFileSync(process.execPath, ['-e', script], { cwd: require('node:path').join(__dirname, '..'), env: { ...process.env, TZ } })
    assert.equal(String(output).trim(), '2026-12-26 christmas|2026-12-27 newyear|2027-02-08 tet|2027-02-09 null', TZ)
  }
})
