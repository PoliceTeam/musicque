const mongoose = require('mongoose')
const Song = require('../models/song.model')
const Message = require('../models/message.model')
const Session = require('../models/session.model')
const CoinTransaction = require('../models/coinTransaction.model')
const WerewolfGame = require('../models/werewolfGame.model')
const RedLightRound = require('../models/redLightRound.model')
const User = require('../models/user.model')
const LookbackShare = require('../models/lookbackShare.model')
const { emitActivity } = require('../utils/activityEmitter')
const { buildLookback, shareText, yearRange } = require('./lookback/builder')

const TZ_OFFSET_MIN = Number(process.env.LOOKBACK_TZ_OFFSET_MIN) || 420
const CACHE_MS = Number(process.env.LOOKBACK_CACHE_MS) || 10 * 60 * 1000

let cache = null // { year, builtAt, result }
let pending = null

// Năm đang được "nhìn lại": tháng 1 vẫn xem năm cũ, còn lại là năm hiện tại.
const currentYear = (now = new Date()) => {
  const fromEnv = Number(process.env.LOOKBACK_YEAR)
  if (fromEnv) return fromEnv
  const local = new Date(now.getTime() + TZ_OFFSET_MIN * 60 * 1000)
  return local.getUTCMonth() === 0 ? local.getUTCFullYear() - 1 : local.getUTCFullYear()
}

const loadYear = async (year) => {
  const { start, end } = yearRange(year, TZ_OFFSET_MIN)
  const [songs, messages, sessions, transactions, werewolfGames, redLightRounds] = await Promise.all([
    Song.find({ addedAt: { $gte: start, $lt: end } })
      .select('title youtubeId message addedBy votes voteScore played addedAt')
      .lean(),
    Message.find({ createdAt: { $gte: start, $lt: end } }).select('userId imageUrl createdAt').lean(),
    Session.find({
      startTime: { $lt: end },
      $or: [{ endTime: { $gte: start } }, { endTime: null }],
    }).select('startTime endTime isActive').lean(),
    CoinTransaction.find({ createdAt: { $gte: start, $lt: end } })
      .select('userId type amount balanceAfter createdAt operationKey referenceType referenceId metadata.stake metadata.shotIndex')
      .sort({ createdAt: 1 })
      .lean(),
    WerewolfGame.find({ endedAt: { $gte: start, $lt: end } }).select('players.userId players.isBot').lean(),
    RedLightRound.find({ status: 'settled', settledAt: { $gte: start, $lt: end } }).select('participantIds').lean(),
  ])

  // Các trò chỉ có thưởng: lượt chơi lấy từ lịch sử ván vì người thua không có giao dịch.
  const gamePlays = [
    ...werewolfGames.flatMap((game) => game.players
      .filter((player) => !player.isBot)
      .map((player) => ({ userId: player.userId, game: 'werewolf' }))),
    ...redLightRounds.flatMap((round) => round.participantIds
      .map((userId) => ({ userId, game: 'redlight' }))),
  ]

  const ids = new Set()
  for (const song of songs) {
    if (song.addedBy) ids.add(String(song.addedBy))
    for (const vote of song.votes || []) if (vote.userId) ids.add(String(vote.userId))
  }
  for (const message of messages) if (message.userId) ids.add(String(message.userId))
  for (const tx of transactions) ids.add(String(tx.userId))
  for (const play of gamePlays) ids.add(String(play.userId))

  const users = await User.find({ _id: { $in: [...ids].filter((id) => mongoose.isValidObjectId(id)) } })
    .select('username displayName avatarId color')
    .lean()

  return { songs, messages, sessions, transactions, gamePlays, users }
}

const getLookback = async (year = currentYear()) => {
  if (cache && cache.year === year && Date.now() - cache.builtAt < CACHE_MS) return cache.result
  if (pending && pending.year === year) return pending.promise

  const promise = (async () => {
    const startedAt = Date.now()
    const data = await loadYear(year)
    const result = buildLookback({ year, ...data, now: new Date(), tzOffsetMin: TZ_OFFSET_MIN })
    cache = { year, builtAt: Date.now(), result }
    console.log(`[Lookback] Đã tính lookback ${year} trong ${Date.now() - startedAt}ms (${data.songs.length} bài)`)
    return result
  })()

  pending = { year, promise }
  try {
    return await promise
  } finally {
    if (pending?.promise === promise) pending = null
  }
}

const getSystem = async () => {
  const lookback = await getLookback()
  return { year: lookback.year, generatedAt: lookback.generatedAt, cards: lookback.system }
}

const getMine = async (userId) => {
  const lookback = await getLookback()
  const cards = lookback.personalFor(String(userId))
  const shared = await LookbackShare.find({ year: lookback.year, userId }).select('cardKey').lean()
  return {
    year: lookback.year,
    generatedAt: lookback.generatedAt,
    cards,
    sharedKeys: shared.map((share) => share.cardKey),
  }
}

const serializeShare = (share) => ({
  id: String(share._id),
  year: share.year,
  userId: String(share.userId),
  displayName: share.displayName,
  avatarId: share.avatarId || null,
  color: share.color || null,
  cardKey: share.cardKey,
  text: share.text,
  card: share.card,
  createdAt: share.createdAt,
})

const httpError = (status, message) => Object.assign(new Error(message), { status })

const shareCard = async (user, cardKey, io) => {
  const lookback = await getLookback()
  const card = lookback.personalFor(String(user._id)).find((item) => item.key === cardKey)
  if (!card) throw httpError(404, 'Không tìm thấy thẻ Lookback này')

  const text = shareText(card)
  if (!text) throw httpError(400, 'Thẻ này không chia sẻ được')

  let share
  try {
    share = await LookbackShare.create({
      year: lookback.year,
      userId: user._id,
      displayName: user.displayName || user.username,
      avatarId: user.avatarId,
      color: user.color,
      cardKey,
      text,
      card,
    })
  } catch (error) {
    if (error.code === 11000) throw httpError(409, 'Bạn đã chia sẻ thẻ này rồi')
    throw error
  }

  const payload = serializeShare(share)
  emitActivity(io, {
    type: 'lookback_shared',
    displayName: payload.displayName,
    share: payload,
    id: `lookback-${payload.id}`,
    timestamp: new Date(payload.createdAt).toISOString(),
  })
  return payload
}

const unshareCard = async (user, cardKey, io) => {
  const share = await LookbackShare.findOneAndDelete({ year: currentYear(), userId: user._id, cardKey })
  if (!share) throw httpError(404, 'Thẻ này chưa được chia sẻ')
  emitActivity(io, { type: 'lookback_unshared', shareId: String(share._id) })
}

const listShares = async (limit = 20) => {
  const safeLimit = Math.min(Math.max(Number(limit) || 20, 1), 50)
  const shares = await LookbackShare.find({ year: currentYear() })
    .sort({ createdAt: -1 })
    .limit(safeLimit)
    .lean()
  return shares.map(serializeShare)
}

module.exports = { getSystem, getMine, shareCard, unshareCard, listShares, currentYear }
