const Session = require('../models/session.model')
const Song = require('../models/song.model')
const SongLibrary = require('../models/songLibrary.model')

const DEFAULT_LIMIT = 8
const MAX_LIMIT = 20
const MAX_QUERY_LENGTH = 100

/** Bỏ dấu và dấu câu ở cả hai phía để "son tung mtp" khớp "SƠN TÙNG M-TP". */
const normalizeSearch = (text) =>
  String(text || '')
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/đ/g, 'd')
    .replace(/[^\p{L}\p{N}\s]/gu, '')
    .replace(/\s+/g, ' ')
    .trim()
    .normalize('NFC')

const buildSearchKey = ({ title, channel }) => normalizeSearch(`${title} ${channel || ''}`)

/** null = từ khoá không có chữ/số nào, chắc chắn không khớp gì. */
const buildFilter = (q) => {
  const text = typeof q === 'string' ? q.trim().slice(0, MAX_QUERY_LENGTH) : ''
  if (!text) return {}
  const words = normalizeSearch(text).split(' ').filter(Boolean)
  if (!words.length) return null
  // normalizeSearch chỉ để lại chữ, số và dấu cách nên không còn ký tự đặc biệt của regex.
  return { $and: words.map((word) => ({ searchKey: new RegExp(word) })) }
}

const clampLimit = (value) => {
  const limit = Math.floor(Number(value))
  return limit > 0 ? Math.min(limit, MAX_LIMIT) : DEFAULT_LIMIT
}

/** Các bài đang phát hoặc đang chờ trong phiên đang mở. */
async function getQueuedIds(youtubeIds) {
  const session = await Session.findOne({ isActive: true }).select('_id')
  if (!session) return new Set()
  return new Set(
    await Song.distinct('youtubeId', {
      sessionId: session._id,
      played: false,
      youtubeId: { $in: youtubeIds },
    }),
  )
}

async function withQueueState(items) {
  const queued = await getQueuedIds(items.map((item) => item.youtubeId))
  return items.map((item) => ({ ...item, inQueue: queued.has(item.youtubeId) }))
}

async function list({ q, limit } = {}) {
  const filter = buildFilter(q)
  if (!filter) return []
  const items = await SongLibrary.find(filter)
    .sort({ playCount: -1, lastAddedAt: -1 })
    .limit(clampLimit(limit))
    .select('-_id -__v -searchKey')
    .populate('lastAddedBy', 'username displayName avatarId color')
    .lean()
  return withQueueState(items)
}

async function record({ youtubeId, title, channel = '', duration = null, userId, at = new Date() }) {
  const upsert = () =>
    SongLibrary.updateOne(
      { youtubeId },
      {
        $set: {
          title,
          channel,
          duration,
          searchKey: buildSearchKey({ title, channel }),
          lastAddedAt: at,
          lastAddedBy: userId,
        },
        $inc: { playCount: 1 },
      },
      { upsert: true },
    )
  try {
    await upsert()
  } catch (error) {
    // Hai người cùng thêm một bài mới: bên thua unique index chỉ cần chạy lại để cộng lượt.
    if (error?.code !== 11000) throw error
    await upsert()
  }
}

/** Chạy lúc boot: đưa các Song còn trong DB vào thư viện, bỏ qua bài thư viện đã có. */
async function backfill() {
  const known = await SongLibrary.distinct('youtubeId')
  const rows = await Song.aggregate([
    { $match: { youtubeId: { $nin: known } } },
    { $sort: { addedAt: 1 } },
    {
      $group: {
        _id: '$youtubeId',
        title: { $last: '$title' },
        channel: { $last: '$channel' },
        duration: { $last: '$duration' },
        playCount: { $sum: 1 },
        lastAddedAt: { $last: '$addedAt' },
        lastAddedBy: { $last: '$addedBy' },
      },
    },
  ])
  if (!rows.length) return 0

  const result = await SongLibrary.bulkWrite(
    rows.map(({ _id, channel, duration, ...row }) => ({
      updateOne: {
        filter: { youtubeId: _id },
        update: {
          $setOnInsert: {
            ...row,
            channel: channel || '',
            duration: duration ?? null,
            searchKey: buildSearchKey({ title: row.title, channel }),
          },
        },
        upsert: true,
      },
    })),
    { ordered: false },
  )
  return result.upsertedCount || 0
}

module.exports = { normalizeSearch, buildFilter, clampLimit, withQueueState, list, record, backfill }
