const ytdl = require('ytdl-core')
const { google } = require('googleapis')
const YoutubeSearch = require('../models/youtubeSearch.model')

const DAY_MS = 24 * 60 * 60 * 1000
// Điều khoản YouTube API không cho giữ dữ liệu quá 30 ngày mà không làm mới.
const SEARCH_KEEP_MS = 30 * DAY_MS
const EMPTY_KEEP_MS = DAY_MS
const SEARCH_RESULTS = 8
const USER_WINDOW_MS = 60 * 1000
const USER_SEARCHES_PER_WINDOW = 10
const QUOTA_REASONS = ['quotaExceeded', 'dailyLimitExceeded', 'rateLimitExceeded', 'userRateLimitExceeded']

// Google cho 100 lượt search.list mỗi ngày (hạn mức riêng, không chung với videos.list).
const DEFAULT_DAILY_LIMIT = 68
const configuredLimit = Number(process.env.YOUTUBE_SEARCH_DAILY_LIMIT || DEFAULT_DAILY_LIMIT)
const DAILY_LIMIT = Number.isInteger(configuredLimit) && configuredLimit >= 0 ? configuredLimit : DEFAULT_DAILY_LIMIT

const NO_SEARCH_LEFT = 'Hôm nay đã hết lượt tìm trên YouTube. Bạn hãy dán link YouTube để thêm bài.'

const errorWithStatus = (status, message) => Object.assign(new Error(message), { status })

/** "PT1H2M3S" → 3723. Livestream ("P0D") hoặc chuỗi lạ → null. */
const parseDuration = (iso) => {
  const match = /^P(?:(\d+)W)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/.exec(iso || '')
  if (!match) return null
  const [weeks, days, hours, minutes, seconds] = match.slice(1).map((part) => Number(part || 0))
  return (((weeks * 7 + days) * 24 + hours) * 60 + minutes) * 60 + seconds || null
}

const parseVideoId = (url) =>
  typeof url === 'string' && ytdl.validateURL(url) ? ytdl.getVideoID(url) : null

const toVideo = (item) => ({
  youtubeId: item.id,
  title: item.snippet.title,
  // Kênh do YouTube tự tạo cho nghệ sĩ có đuôi " - Topic".
  channel: (item.snippet.channelTitle || '').trim().replace(/ - Topic$/, ''),
  duration: parseDuration(item.contentDetails?.duration),
  embeddable: item.status?.embeddable !== false,
})

const normalizeQuery = (q) =>
  (typeof q === 'string' ? q : '').normalize('NFC').toLowerCase().replace(/\s+/g, ' ').trim()

const mongoStore = {
  find: async (query, at) => (await YoutubeSearch.findOne({ query, expiresAt: { $gt: new Date(at) } }).lean())?.items || null,
  save: (query, items, expiresAt) =>
    YoutubeSearch.updateOne({ query }, { $set: { items, expiresAt: new Date(expiresAt) } }, { upsert: true }),
}

const createYoutubeService = ({
  client = google.youtube({ version: 'v3', auth: process.env.YOUTUBE_API_KEY, timeout: 10000 }),
  hasKey = () => Boolean(process.env.YOUTUBE_API_KEY),
  dailyLimit = DAILY_LIMIT,
  now = Date.now,
  store = mongoStore,
} = {}) => {
  const inflight = new Map()
  const userSearches = new Map()
  let day = null
  let used = 0

  const getRemaining = () => {
    const today = new Date(now()).toDateString()
    if (today !== day) {
      day = today
      used = 0
    }
    return Math.max(0, dailyLimit - used)
  }

  // Lỗi của Google có thể kèm URL chứa key: chỉ ghi log mã lỗi và trả câu của mình.
  const call = async (request, quotaError) => {
    if (!hasKey()) throw errorWithStatus(503, 'Máy chủ chưa cấu hình YouTube nên chưa lấy được bài hát.')
    try {
      return (await request()).data.items || []
    } catch (error) {
      const reason = error.response?.data?.error?.errors?.[0]?.reason || error.errors?.[0]?.reason
      console.error('[YouTube] Gọi API lỗi:', error.response?.status || error.code || 'không rõ', reason || '')
      if (QUOTA_REASONS.includes(reason)) throw quotaError
      throw errorWithStatus(502, 'Chưa kết nối được YouTube, vui lòng thử lại.')
    }
  }

  const getVideos = async (ids) => {
    const items = await call(
      () => client.videos.list({ part: 'snippet,status,contentDetails', id: ids.join(',') }),
      errorWithStatus(503, 'YouTube tạm hết lượt truy vấn, vui lòng thử lại sau.'),
    )
    return items.map(toVideo)
  }

  const getVideo = async (youtubeId) => (await getVideos([youtubeId]))[0] || null

  const runSearch = async (query) => {
    const found = await call(
      () =>
        client.search.list({
          part: 'id',
          q: query,
          type: 'video',
          videoEmbeddable: 'true',
          videoCategoryId: '10',
          regionCode: 'VN',
          maxResults: SEARCH_RESULTS,
        }),
      errorWithStatus(429, NO_SEARCH_LEFT),
    )
    const ids = found.map((item) => item.id?.videoId).filter(Boolean)
    if (!ids.length) return []
    // Lấy tên bài từ videos.list vì search.list trả tên đã bị HTML-escape.
    const videos = new Map((await getVideos(ids)).map((video) => [video.youtubeId, video]))
    return ids
      .map((id) => videos.get(id))
      .filter((video) => video?.embeddable)
      .map(({ embeddable, ...video }) => video)
  }

  const takeUserSlot = (userId) => {
    const at = now()
    const recent = (userSearches.get(userId) || []).filter((time) => at - time < USER_WINDOW_MS)
    if (recent.length >= USER_SEARCHES_PER_WINDOW) {
      throw errorWithStatus(429, 'Bạn tìm hơi nhanh, hãy chờ một phút rồi thử lại.')
    }
    userSearches.set(userId, [...recent, at])
  }

  // Kho lưu hỏng thì vẫn tìm được bình thường, chỉ là tốn lượt.
  const findSaved = async (query) => {
    try {
      return await store.find(query, now())
    } catch (error) {
      console.error('[YouTube] Không đọc được kết quả đã lưu:', error.message)
      return null
    }
  }

  const saveResult = async (query, items) => {
    try {
      await store.save(query, items, now() + (items.length ? SEARCH_KEEP_MS : EMPTY_KEEP_MS))
    } catch (error) {
      console.error('[YouTube] Không lưu được kết quả tìm:', error.message)
    }
  }

  const lookup = async (query) => {
    const saved = await findSaved(query)
    if (saved) return { items: saved, cached: true }
    if (hasKey()) {
      if (getRemaining() <= 0) throw errorWithStatus(429, NO_SEARCH_LEFT)
      used += 1
    }
    const items = await runSearch(query)
    await saveResult(query, items)
    return { items, cached: false }
  }

  const search = async (q, userId) => {
    const query = normalizeQuery(q)
    if (query.length < 2 || query.length > 100) {
      throw errorWithStatus(400, 'Từ khoá tìm kiếm phải từ 2 đến 100 ký tự.')
    }
    takeUserSlot(String(userId))

    let pending = inflight.get(query)
    if (!pending) {
      pending = lookup(query).finally(() => inflight.delete(query))
      inflight.set(query, pending)
    }
    const { items, cached } = await pending
    return { items, cached, remaining: getRemaining() }
  }

  return { getVideo, search }
}

module.exports = {
  ...createYoutubeService(),
  createYoutubeService,
  parseDuration,
  parseVideoId,
}
