const test = require('node:test')
const assert = require('node:assert/strict')
const { buildLookback, shareText, yearRange, downsample } = require('../services/lookback/builder')

const users = [
  { _id: 'a', displayName: 'An', avatarId: 'cat' },
  { _id: 'b', displayName: 'Bình', avatarId: 'dog' },
  { _id: 'c', displayName: 'Chi', avatarId: 'fox' },
]
// 2026-03-02 là Thứ Hai; 08:00 UTC = 15:00 giờ VN
const at = (day, hour = 8) => new Date(Date.UTC(2026, 2, 2 + day, hour))
const song = (id, addedBy, youtubeId, votes, extra = {}) => ({
  _id: id, title: `Bài ${youtubeId}`, youtubeId, addedBy, addedAt: at(0), votes, voteScore: 0, ...extra,
})
const up = (userId) => ({ userId, type: 'up' })
const down = (userId) => ({ userId, type: 'down' })

const fixture = () => ({
  year: 2026,
  now: new Date(Date.UTC(2026, 11, 22)),
  users,
  songs: [
    song('s1', 'a', 'x', [up('b'), up('c')], { message: 'Tặng cả phòng', played: true }),
    song('s2', 'a', 'x', [up('b')], { played: true }),
    song('s3', 'a', 'y', [down('c')]),
    song('s4', 'b', 'z', [up('a')], { message: 'Chúc mừng năm mới' }),
  ],
  messages: [
    { userId: 'c', createdAt: at(4, 2) },
    { userId: 'c', createdAt: at(4, 2), imageUrl: '/x.png' },
  ],
  sessions: [{ startTime: at(0, 1), endTime: at(0, 4) }],
  transactions: [
    { userId: 'b', type: 'daily_bonus', amount: 20, balanceAfter: 120, createdAt: at(1) },
    { userId: 'b', type: 'chohan_bet', referenceId: 'r1', amount: -15, balanceAfter: 105, createdAt: at(2) },
    { userId: 'b', type: 'chohan_payout', referenceId: 'r1', amount: 30, balanceAfter: 135, createdAt: at(2) },
    { userId: 'c', type: 'jungle_bet', amount: -100, balanceAfter: 0, createdAt: at(3) },
  ],
})

test('khoảng năm tính theo giờ Việt Nam', () => {
  const { start, end } = yearRange(2026, 420)
  assert.equal(start.toISOString(), '2025-12-31T17:00:00.000Z')
  assert.equal(end.toISOString(), '2026-12-31T17:00:00.000Z')
})

test('thẻ hệ thống: tổng quan, top bài, heatmap, lời nhắn, kinh tế, bảng vàng', () => {
  const lookback = buildLookback(fixture())
  const cards = Object.fromEntries(lookback.system.map((card) => [card.key, card]))

  assert.deepEqual(Object.keys(cards), ['intro', 'top_songs', 'heatmap', 'dedication', 'economy', 'hall_of_fame', 'outro'])
  assert.equal(cards.intro.songs, 4)
  assert.equal(cards.intro.contributors, 2)
  assert.equal(cards.intro.sessionHours, 3)
  assert.equal(cards.intro.votes, 5)

  assert.equal(cards.top_songs.songs[0].youtubeId, 'x')
  assert.equal(cards.top_songs.songs[0].count, 2)
  assert.equal(cards.top_songs.songs[0].upvotes, 3)

  // 4 bài lúc 15h Thứ Hai, 2 tin nhắn lúc 9h Thứ Sáu
  assert.deepEqual(cards.heatmap.peak, { day: 0, hour: 15, count: 4 })
  assert.equal(cards.heatmap.grid[4][9], 2)

  assert.equal(cards.dedication.songId, 's1')
  assert.equal(cards.dedication.author.displayName, 'An')

  assert.equal(cards.economy.biggestStake.displayName, 'Chi')
  assert.equal(cards.economy.biggestStake.amount, 100)
  assert.equal(cards.economy.biggestWin.amount, 15)
  assert.equal(cards.economy.spent, 115)

  const awards = Object.fromEntries(cards.hall_of_fame.awards.map((a) => [a.award, a.winner]))
  assert.equal(awards.dj.displayName, 'An')
  // An đã nhận giải DJ nên giải được yêu thương nhường cho Bình; Chi giữ giải chat
  assert.equal(awards.loved.displayName, 'Bình')
  assert.equal(awards.loved.value, 1)
  assert.equal(awards.chatter.displayName, 'Chi')
  assert.equal(awards.shark, undefined)
  assert.equal(cards.outro.count, 3)
})

test('thẻ cá nhân: bài tủ, tri kỷ, hành trình PC', () => {
  const lookback = buildLookback(fixture())
  const a = Object.fromEntries(lookback.personalFor('a').map((card) => [card.key, card]))
  assert.equal(a.me_numbers.songsAdded, 3)
  assert.equal(a.me_numbers.topPercent, 50)
  assert.equal(a.me_anthem.youtubeId, 'x')
  assert.equal(a.me_anthem.times, 2)
  assert.equal(a.me_dedication.songId, 's1')
  // An upvote Bình, Bình upvote An nhiều nhất => tri kỷ
  assert.equal(a.me_soulmate.mutual, true)
  assert.equal(a.me_soulmate.received.count, 2)
  assert.equal(a.me_archetype.archetype, 'dj')
  assert.equal(a.me_pc, undefined)

  const b = Object.fromEntries(lookback.personalFor('b').map((card) => [card.key, card]))
  assert.equal(b.me_pc.finalBalance, 135)
  assert.equal(b.me_pc.high.balance, 135)
  assert.equal(b.me_pc.bestWin.game, 'Chẵn Lẻ')
  assert.equal(b.me_pc.points.length, 2)

  const ghost = lookback.personalFor('nobody')
  assert.deepEqual(ghost.map((card) => card.key), ['me_numbers', 'me_archetype'])
  assert.equal(ghost[1].archetype, 'listener')
})

test('câu chia sẻ cho từng thẻ', () => {
  const lookback = buildLookback(fixture())
  const cards = lookback.personalFor('a')
  for (const card of cards) assert.ok(shareText(card), card.key)
  assert.match(shareText(cards.find((c) => c.key === 'me_soulmate')), /tri kỷ/)
  assert.equal(shareText({ key: 'intro' }), null)
})

test('downsample giữ điểm đầu và cuối', () => {
  const points = Array.from({ length: 100 }, (_, i) => i)
  const sampled = downsample(points, 10)
  assert.equal(sampled.length, 10)
  assert.equal(sampled[0], 0)
  assert.equal(sampled[9], 99)
})

test('mỗi ván đếm một lượt; tính lãi thật; ván hoàn cược không tính', () => {
  const tx = (type, amount, extra = {}) => ({
    userId: 'a', type, amount, balanceAfter: 100, createdAt: at(1), operationKey: `${type}:${Math.random()}`, ...extra,
  })
  const lookback = buildLookback({
    year: 2026,
    users,
    transactions: [
      tx('billiards_bet', -10, { referenceId: 'g', metadata: { shotIndex: 1 } }),
      tx('billiards_bet', -10, { referenceId: 'g', metadata: { shotIndex: 2 } }),
      tx('billiards_payout', 25, { referenceId: 'g', metadata: { shotIndex: 2, stake: 10 } }),
      tx('lottery_bet', -20, { operationKey: 'lottery_stake:ve1', referenceType: 'LotteryDraw', referenceId: 'ky1' }),
      tx('lottery_bet', -20, { operationKey: 'lottery_stake:ve2', referenceType: 'LotteryDraw', referenceId: 'ky1' }),
      tx('lottery_payout', 80, { referenceType: 'LotteryBet', referenceId: 've2', metadata: { stake: 20 } }),
      tx('jungle_bet', -100, { referenceId: 'j' }),
      tx('jungle_refund', 100, { referenceId: 'j' }),
      tx('werewolf_payout', 30, { referenceId: 'w1' }),
      tx('song_bid', -7),
    ],
    gamePlays: [{ userId: 'a', game: 'werewolf' }, { userId: 'a', game: 'werewolf' }, { userId: 'a', game: 'werewolf' }],
  })
  const economy = lookback.system.find((card) => card.key === 'economy')
  assert.deepEqual(economy.games.map(({ game, rounds }) => [game, rounds]), [['werewolf', 3], ['billiards', 2], ['lottery', 2]])
  assert.equal(economy.spent, 67)
  assert.equal(economy.biggestStake.amount, 20)
  assert.equal(economy.biggestWin.amount, 60)

  const journey = lookback.personalFor('a').find((card) => card.key === 'me_pc')
  assert.equal(journey.bestWin.amount, 60)
  assert.equal(journey.totalIn, 15 + 60 + 30)
  assert.equal(journey.totalOut, 10 + 20 + 7)
})
