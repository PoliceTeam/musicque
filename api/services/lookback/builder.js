// Lookback cuối năm: hàm thuần, nhận dữ liệu thô của cả năm và trả về các thẻ story.
// Không đụng Mongo ở đây để test được bằng dữ liệu giả (api/test/lookback.test.js).

const HOUR_MS = 60 * 60 * 1000

const GAME_LABELS = {
  chohan: 'Chẵn Lẻ',
  billiards: 'Bida',
  xiangqi: 'Cờ tướng',
  wordchain: 'Nối từ',
  redlight: 'Đèn xanh đèn đỏ',
  werewolf: 'Ma Sói',
  audition: 'Au đi sần',
  jungle: 'Cờ Thú',
  lottery: 'Lô đề',
  thirteen: 'Tiến Lên',
  song: 'Bid & skip bài',
}

// Giao dịch "đặt cược / bỏ tiền vào" và "nhận thưởng" của từng trò.
const STAKE_TYPES = new Set([
  'chohan_bet', 'billiards_bet', 'xiangqi_bet', 'wordchain_answer', 'jungle_bet',
  'lottery_bet', 'thirteen_stake', 'song_bid', 'song_skip_contribution',
])
const PAYOUT_TYPES = new Set([
  'chohan_payout', 'billiards_payout', 'xiangqi_payout', 'wordchain_payout', 'redlight_payout',
  'werewolf_payout', 'audition_reward', 'jungle_payout', 'lottery_payout', 'thirteen_payout',
])

const gameOfType = (type) => {
  if (!type) return null
  if (type.startsWith('song_')) return 'song'
  const prefix = type.split('_')[0]
  return GAME_LABELS[prefix] ? prefix : null
}

// Gom giao dịch của cùng một ván để tính lãi/lỗ thật (thưởng trừ cược) và đếm mỗi ván đúng một lần.
const playKeyOf = (tx, game) => {
  const fallback = tx.operationKey || tx._id || `${tx.createdAt}`
  if (game === 'lottery') {
    // Tiền cược trỏ tới kỳ quay, tiền thưởng trỏ tới vé; mã vé nằm cuối operationKey của tiền cược.
    const ticket = tx.referenceType === 'LotteryBet' ? tx.referenceId : String(fallback).split(':').pop()
    return `${game}|${ticket}`
  }
  const shot = game === 'billiards' ? `|${tx.metadata?.shotIndex ?? ''}` : ''
  return `${game}|${tx.referenceId || fallback}${shot}`
}

const collectPlays = (transactions) => {
  const plays = new Map()
  for (const tx of transactions) {
    const game = gameOfType(tx.type)
    if (!game || game === 'song') continue
    const userId = idOf(tx.userId)
    const key = `${userId}|${playKeyOf(tx, game)}`
    const play = plays.get(key) || { userId, game, staked: 0, paid: 0, declaredStake: 0, at: tx.createdAt }
    const amount = Number(tx.amount) || 0
    if (STAKE_TYPES.has(tx.type)) play.staked -= amount
    else if (PAYOUT_TYPES.has(tx.type)) {
      play.paid += amount
      play.declaredStake = Number(tx.metadata?.stake) || 0
    } else if (tx.type.endsWith('_refund')) play.staked -= amount
    plays.set(key, play)
  }
  return [...plays.values()]
    .map(({ declaredStake, ...play }) => {
      // Không thấy giao dịch cược (vd cược từ năm trước) thì dùng mức cược ghi kèm tiền thưởng.
      const staked = Math.max(0, play.staked) || (play.paid ? declaredStake : 0)
      return { ...play, staked, net: play.paid - staked }
    })
    .filter((play) => play.staked > 0 || play.paid > 0)
}

// Trò chỉ có thưởng, không có cược: số lượt lấy từ lịch sử ván, không suy từ giao dịch.
const REWARD_ONLY_GAMES = new Set(['werewolf', 'redlight', 'audition'])

const idOf = (value) => (value == null ? null : String(value._id || value))
const upCount = (song) => (song.votes || []).filter((vote) => vote.type === 'up').length

const yearRange = (year, tzOffsetMin = 420) => {
  const offset = tzOffsetMin * 60 * 1000
  return {
    start: new Date(Date.UTC(year, 0, 1) - offset),
    end: new Date(Date.UTC(year + 1, 0, 1) - offset),
  }
}

// Giờ địa phương (VN không có DST nên dùng offset cố định là đủ).
const localParts = (date, tzOffsetMin) => {
  const shifted = new Date(new Date(date).getTime() + tzOffsetMin * 60 * 1000)
  return {
    day: (shifted.getUTCDay() + 6) % 7, // 0 = Thứ Hai
    hour: shifted.getUTCHours(),
    dateKey: shifted.toISOString().slice(0, 10),
  }
}

const topBy = (map, pick = (value) => value) => {
  let best = null
  for (const [key, value] of map) {
    if (!best || pick(value) > pick(best.value)) best = { key, value }
  }
  return best
}

const increment = (map, key, by = 1) => {
  if (key == null) return
  map.set(key, (map.get(key) || 0) + by)
}

const trimMessage = (text, max = 220) => {
  const clean = String(text || '').replace(/\s+/g, ' ').trim()
  return clean.length > max ? `${clean.slice(0, max - 1)}…` : clean
}

const createPeople = (users) => {
  const byId = new Map()
  for (const user of users || []) {
    byId.set(idOf(user), user)
  }
  return (userId) => {
    const user = byId.get(userId)
    if (!user) return { userId, displayName: 'Ẩn danh', avatarId: null, color: null }
    return {
      userId,
      displayName: user.displayName || user.username || 'Ẩn danh',
      avatarId: user.avatarId || null,
      color: user.color || null,
    }
  }
}

// Thứ hạng chuẩn hoá 0..1 (1 = cao nhất) của `value` trong quần thể; dùng để chọn "tính cách".
// Hai chỉ số cùng đứng đầu thì hoà 1 = 1, khi đó tính cách khai báo trước (DJ) thắng.
const percentileOf = (values, value) => {
  if (!values.length || value <= 0) return 0
  if (values.length === 1) return 1
  const below = values.filter((other) => other < value).length
  return below / (values.length - 1)
}

const ARCHETYPES = {
  dj: { title: 'DJ Văn Phòng', tagline: 'Playlist của cả phòng mang đậm dấu vân tay riêng.' },
  hitmaker: { title: 'Thợ Săn Hit', tagline: 'Chọn bài nào, cả phòng gật gù bài đó.' },
  poet: { title: 'Thi Sĩ Lời Nhắn', tagline: 'Mỗi bài hát là một bức thư tay.' },
  shark: { title: 'Thần Bài', tagline: 'Sòng nào cũng thấy bóng, về nhà ví vẫn dày.' },
  patron: { title: 'Mạnh Thường Quân', tagline: 'Chơi hết mình, nuôi cả nhà cái.' },
  chatter: { title: 'Loa Phường', tagline: 'Phòng chat yên tĩnh chưa bao giờ là lựa chọn.' },
  angel: { title: 'Thiên Thần Upvote', tagline: 'Ngón cái của bạn luôn hướng lên trời.' },
  critic: { title: 'Nhà Phê Bình', tagline: 'Gu khó tính, nút downvote là bút đỏ.' },
  listener: { title: 'Thính Giả Thầm Lặng', tagline: 'Không ồn ào, nhưng chưa từng bỏ lỡ bài nào.' },
}

const buildLookback = ({
  year,
  songs = [],
  messages = [],
  sessions = [],
  transactions = [],
  gamePlays = [], // [{ userId, game }] của các trò chỉ có thưởng
  users = [],
  now = new Date(),
  tzOffsetMin = 420,
}) => {
  const person = createPeople(users)
  const range = yearRange(year, tzOffsetMin)
  const nowMs = new Date(now).getTime()

  // ── Tổng hợp theo người ───────────────────────────────────────────────
  const stats = new Map()
  const statOf = (userId) => {
    if (!stats.has(userId)) {
      stats.set(userId, {
        songs: [],
        played: 0,
        upvotesReceived: 0,
        downvotesReceived: 0,
        upvotesCast: 0,
        downvotesCast: 0,
        upGivenTo: new Map(),
        upReceivedFrom: new Map(),
        messages: 0,
        images: 0,
        dedications: 0,
        transactions: [],
        plays: [],
        gamePlays: 0,
        gameNet: 0,
      })
    }
    return stats.get(userId)
  }

  const heat = Array.from({ length: 7 }, () => Array(24).fill(0))
  const songGroups = new Map()
  let totalVotes = 0

  for (const song of songs) {
    const authorId = idOf(song.addedBy)
    const author = authorId ? statOf(authorId) : null
    const ups = upCount(song)
    if (author) {
      author.songs.push(song)
      if (song.played) author.played += 1
      author.upvotesReceived += ups
      author.downvotesReceived += (song.votes || []).length - ups
      if (song.message && song.message.trim()) author.dedications += 1
    }

    for (const vote of song.votes || []) {
      const voterId = idOf(vote.userId)
      if (!voterId) continue
      totalVotes += 1
      const voter = statOf(voterId)
      if (vote.type === 'up') {
        voter.upvotesCast += 1
        if (authorId && voterId !== authorId) {
          increment(voter.upGivenTo, authorId)
          increment(author.upReceivedFrom, voterId)
        }
      } else {
        voter.downvotesCast += 1
      }
    }

    if (song.addedAt) {
      const { day, hour } = localParts(song.addedAt, tzOffsetMin)
      heat[day][hour] += 1
    }

    const groupKey = song.youtubeId || song.title
    const group = songGroups.get(groupKey) || {
      youtubeId: song.youtubeId || null,
      title: song.title,
      count: 0,
      upvotes: 0,
      adders: new Set(),
    }
    group.count += 1
    group.upvotes += ups
    if (authorId) group.adders.add(authorId)
    group.title = song.title || group.title
    songGroups.set(groupKey, group)
  }

  for (const message of messages) {
    const userId = idOf(message.userId)
    if (userId) {
      const stat = statOf(userId)
      stat.messages += 1
      if (message.imageUrl) stat.images += 1
    }
    if (message.createdAt) {
      const { day, hour } = localParts(message.createdAt, tzOffsetMin)
      heat[day][hour] += 1
    }
  }

  // ── Kinh tế PC ────────────────────────────────────────────────────────
  const sortedTx = [...transactions].sort(
    (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
  )
  const plays = collectPlays(sortedTx)
  const gameActivity = new Map()
  let spent = 0
  let biggestStake = null
  let biggestWin = null

  for (const tx of sortedTx) {
    const amount = Number(tx.amount) || 0
    const isRefund = String(tx.type).endsWith('_refund')
    if (tx.type !== 'admin_adjustment' && (amount < 0 || isRefund)) spent -= amount
    if (tx.userId) statOf(idOf(tx.userId)).transactions.push(tx)
  }

  const countPlay = (userId, game) => {
    increment(gameActivity, game)
    if (userId) statOf(userId).gamePlays += 1
  }

  for (const play of plays) {
    const stat = statOf(play.userId)
    stat.plays.push(play)
    stat.gameNet += play.net
    if (!REWARD_ONLY_GAMES.has(play.game)) countPlay(play.userId, play.game)

    if (play.staked > (biggestStake?.amount || 0)) {
      biggestStake = { ...person(play.userId), amount: play.staked, game: GAME_LABELS[play.game], at: play.at }
    }
    if (play.net > (biggestWin?.amount || 0)) {
      biggestWin = { ...person(play.userId), amount: play.net, game: GAME_LABELS[play.game], at: play.at }
    }
  }
  for (const play of gamePlays) countPlay(idOf(play.userId), play.game)

  // ── Thẻ hệ thống ──────────────────────────────────────────────────────
  const contributors = [...stats.entries()].filter(([, stat]) => stat.songs.length > 0)
  const participants = [...stats.entries()].filter(
    ([, stat]) => stat.songs.length || stat.messages || stat.upvotesCast || stat.downvotesCast || stat.transactions.length || stat.gamePlays,
  )

  let listeningMs = 0
  for (const session of sessions) {
    const start = Math.max(new Date(session.startTime).getTime(), range.start.getTime())
    const rawEnd = session.endTime ? new Date(session.endTime).getTime() : session.isActive ? nowMs : start
    const end = Math.min(rawEnd, range.end.getTime(), nowMs)
    if (end > start) listeningMs += end - start
  }

  let peak = { day: 0, hour: 0, count: 0 }
  heat.forEach((row, day) => row.forEach((count, hour) => {
    if (count > peak.count) peak = { day, hour, count }
  }))

  const topSongs = [...songGroups.values()]
    .sort((a, b) => b.count - a.count || b.upvotes - a.upvotes)
    .slice(0, 5)
    .map(({ adders, ...song }) => ({ ...song, adders: adders.size }))

  const pickDedication = (list) => {
    let best = null
    for (const song of list) {
      if (!song.message || !song.message.trim()) continue
      const ups = upCount(song)
      if (!best || ups > best.ups || (ups === best.ups && (song.voteScore || 0) > (best.song.voteScore || 0))) {
        best = { song, ups }
      }
    }
    if (!best) return null
    return {
      songId: idOf(best.song._id),
      title: best.song.title,
      youtubeId: best.song.youtubeId || null,
      message: trimMessage(best.song.message),
      upvotes: best.ups,
      author: person(idOf(best.song.addedBy)),
    }
  }

  // Mỗi người chỉ nhận một danh hiệu: người đã có giải thì nhường cho người kế tiếp.
  const awarded = new Set()
  const giveAward = ({ metric, ...award }) => {
    let winner = null
    for (const [userId, stat] of stats) {
      const value = metric(stat)
      if (value > 0 && !awarded.has(userId) && (!winner || value > winner.value)) winner = { ...person(userId), value }
    }
    if (winner) awarded.add(winner.userId)
    return { ...award, winner }
  }

  const economyDataSince = sortedTx.length ? sortedTx[0].createdAt : null

  const systemCards = [
    {
      key: 'intro',
      songs: songs.length,
      contributors: contributors.length,
      participants: participants.length,
      sessions: sessions.length,
      sessionHours: Math.round(listeningMs / HOUR_MS),
      votes: totalVotes,
      messages: messages.length,
    },
    topSongs.length ? { key: 'top_songs', songs: topSongs } : null,
    peak.count ? { key: 'heatmap', grid: heat, peak, total: songs.length + messages.length } : null,
    (() => {
      const dedication = pickDedication(songs)
      return dedication ? { key: 'dedication', ...dedication } : null
    })(),
    sortedTx.length
      ? {
          key: 'economy',
          dataSince: economyDataSince,
          spent: Math.max(0, spent),
          games: [...gameActivity]
            .map(([game, rounds]) => ({ game, label: GAME_LABELS[game], rounds }))
            .sort((a, b) => b.rounds - a.rounds)
            .slice(0, 3),
          biggestStake,
          biggestWin,
        }
      : null,
    {
      key: 'hall_of_fame',
      awards: [
        { award: 'dj', label: 'DJ của năm', unit: 'bài', metric: (stat) => stat.songs.length },
        { award: 'loved', label: 'Được yêu thương', unit: 'upvote', metric: (stat) => stat.upvotesReceived },
        { award: 'chatter', label: 'Loa phát thanh', unit: 'tin nhắn', metric: (stat) => stat.messages },
        { award: 'shark', label: 'Cá mập sòng bài', unit: 'PC lãi', metric: (stat) => stat.gameNet },
      ].map(giveAward).filter((award) => award.winner),
    },
    {
      key: 'outro',
      count: participants.length,
      people: participants
        .sort((a, b) => b[1].songs.length + b[1].messages - (a[1].songs.length + a[1].messages))
        .slice(0, 48)
        .map(([userId]) => person(userId)),
    },
  ].filter((card) => card && !(card.key === 'hall_of_fame' && !card.awards.length))

  // ── Thẻ cá nhân ───────────────────────────────────────────────────────
  const metricValues = (metric) => [...stats.values()].map(metric).filter((value) => value > 0)
  const metrics = {
    dj: (stat) => stat.songs.length,
    hitmaker: (stat) => (stat.songs.length >= 3 ? stat.upvotesReceived / stat.songs.length : 0),
    poet: (stat) => stat.dedications,
    shark: (stat) => (stat.gamePlays >= 10 && stat.gameNet > 0 ? stat.gamePlays : 0),
    patron: (stat) => (stat.gamePlays >= 10 && stat.gameNet <= 0 ? stat.gamePlays : 0),
    chatter: (stat) => stat.messages,
    angel: (stat) => (stat.upvotesCast >= 10 && stat.downvotesCast <= stat.upvotesCast * 0.1 ? stat.upvotesCast : 0),
    critic: (stat) => (stat.downvotesCast >= 5 ? stat.downvotesCast : 0),
  }
  const population = Object.fromEntries(
    Object.entries(metrics).map(([key, metric]) => [key, metricValues(metric)]),
  )
  const songCounts = contributors.map(([, stat]) => stat.songs.length)

  const personalFor = (userId) => {
    const stat = stats.get(userId) || statOf(userId)
    const me = person(userId)
    const cards = []

    const moreThanMe = songCounts.filter((count) => count > stat.songs.length).length
    cards.push({
      key: 'me_numbers',
      songsAdded: stat.songs.length,
      songsPlayed: stat.played,
      upvotesReceived: stat.upvotesReceived,
      votesCast: stat.upvotesCast + stat.downvotesCast,
      messages: stat.messages,
      topPercent: stat.songs.length && songCounts.length
        ? Math.max(1, Math.ceil(((moreThanMe + 1) / songCounts.length) * 100))
        : null,
    })

    if (stat.songs.length) {
      const mine = new Map()
      for (const song of stat.songs) {
        const groupKey = song.youtubeId || song.title
        const group = mine.get(groupKey) || { youtubeId: song.youtubeId || null, title: song.title, times: 0, upvotes: 0 }
        group.times += 1
        group.upvotes += upCount(song)
        mine.set(groupKey, group)
      }
      const anthem = [...mine.values()].sort((a, b) => b.times - a.times || b.upvotes - a.upvotes)[0]
      cards.push({ key: 'me_anthem', ...anthem, distinctSongs: mine.size })
    }

    const dedication = pickDedication(stat.songs)
    if (dedication) cards.push({ key: 'me_dedication', ...dedication, totalDedications: stat.dedications })

    const given = topBy(stat.upGivenTo)
    const received = topBy(stat.upReceivedFrom)
    if (given || received) {
      cards.push({
        key: 'me_soulmate',
        me,
        given: given ? { ...person(given.key), count: given.value } : null,
        received: received ? { ...person(received.key), count: received.value } : null,
        mutual: Boolean(given && received && given.key === received.key),
      })
    }

    if (stat.transactions.length >= 2) {
      const daily = new Map()
      let totalIn = 0
      let totalOut = 0
      let bestWin = null
      // Trong game tính lãi/lỗ theo ván; ngoài game thì tiền hoàn trừ vào phần đã chi.
      for (const play of stat.plays) {
        if (play.net > 0) totalIn += play.net
        else totalOut -= play.net
        if (play.net > (bestWin?.amount || 0)) {
          bestWin = { amount: play.net, game: GAME_LABELS[play.game], at: play.at }
        }
      }
      let high = null
      let low = null
      for (const tx of stat.transactions) {
        const amount = Number(tx.amount) || 0
        const game = gameOfType(tx.type)
        if (!game || game === 'song') {
          if (amount > 0 && !tx.type.endsWith('_refund')) totalIn += amount
          else totalOut -= amount
        }
        const balance = Number(tx.balanceAfter)
        if (Number.isFinite(balance)) {
          daily.set(localParts(tx.createdAt, tzOffsetMin).dateKey, balance)
          if (!high || balance > high.balance) high = { balance, at: tx.createdAt }
          if (!low || balance < low.balance) low = { balance, at: tx.createdAt }
        }
      }
      const points = [...daily.entries()].map(([date, balance]) => ({ date, balance }))
      cards.push({
        key: 'me_pc',
        dataSince: stat.transactions[0].createdAt,
        points: downsample(points, 48),
        high,
        low,
        finalBalance: points.length ? points[points.length - 1].balance : null,
        totalIn,
        totalOut: Math.max(0, totalOut),
        bestWin,
      })
    }

    let archetype = 'listener'
    let best = 0
    for (const [key, metric] of Object.entries(metrics)) {
      const score = percentileOf(population[key], metric(stat))
      if (score > best) {
        best = score
        archetype = key
      }
    }
    cards.push({
      key: 'me_archetype',
      archetype,
      ...ARCHETYPES[archetype],
      me,
      traits: [
        stat.songs.length ? `${stat.songs.length} bài đã gửi` : null,
        stat.upvotesReceived ? `${stat.upvotesReceived} upvote nhận được` : null,
        stat.messages ? `${stat.messages} tin nhắn` : null,
        stat.gamePlays ? `${stat.gamePlays} lượt chơi game` : null,
      ].filter(Boolean).slice(0, 3),
    })

    return cards
  }

  return {
    year,
    generatedAt: new Date(nowMs).toISOString(),
    system: systemCards,
    personalFor,
  }
}

// Lấy đều tối đa `max` điểm, luôn giữ điểm đầu và điểm cuối.
const downsample = (points, max) => {
  if (points.length <= max) return points
  const step = (points.length - 1) / (max - 1)
  return Array.from({ length: max }, (_, index) => points[Math.round(index * step)])
}

const pc = (value) => `${Number(value || 0).toLocaleString('vi-VN')} PC`

// Câu hiển thị trên feed khi user chia sẻ một thẻ cá nhân.
const shareText = (card) => {
  switch (card?.key) {
    case 'me_numbers':
      return `đã gửi ${card.songsAdded} bài và nhận ${card.upvotesReceived} upvote trong năm${card.topPercent ? ` — top ${card.topPercent}% DJ` : ''}`
    case 'me_anthem':
      return `có bài tủ của năm: "${card.title}" (gửi ${card.times} lần)`
    case 'me_dedication':
      return `khoe lời nhắn được yêu thích nhất: "${trimMessage(card.message, 80)}"`
    case 'me_soulmate':
      if (card.mutual) return `và ${card.given.displayName} là tri kỷ âm nhạc của nhau 💞`
      if (card.received) return `có fan cứng nhất năm là ${card.received.displayName} (${card.received.count} upvote)`
      return `là fan cứng nhất của ${card.given.displayName} (${card.given.count} upvote)`
    case 'me_pc':
      return `khép lại hành trình Polite Coin với ${pc(card.finalBalance)}${card.bestWin ? `, ván lãi đậm nhất ${pc(card.bestWin.amount)}` : ''}`
    case 'me_archetype':
      return `là "${card.title}" của năm — ${card.tagline}`
    default:
      return null
  }
}

module.exports = {
  buildLookback,
  shareText,
  yearRange,
  downsample,
}
