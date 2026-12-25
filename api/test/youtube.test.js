const test = require('node:test')
const assert = require('node:assert/strict')

const { createYoutubeService, parseDuration, parseVideoId } = require('../services/youtube.service')

const video = (id, extra = {}) => ({
  id,
  snippet: { title: `Bài ${id} & bạn`, channelTitle: 'Ca sĩ - Topic' },
  status: { embeddable: true },
  contentDetails: { duration: 'PT3M5S' },
  ...extra,
})

// Kho trong RAM, cùng giao diện với kho Mongo.
const memoryStore = () => {
  const saved = new Map()
  return {
    find: async (query, at) => (saved.get(query)?.expiresAt > at ? saved.get(query).items : null),
    save: async (query, items, expiresAt) => { saved.set(query, { items, expiresAt }) },
  }
}

const setup = ({ search, videos, ...options } = {}) => {
  const calls = { search: 0, videos: 0 }
  let time = new Date(2026, 11, 25, 9).getTime()
  const service = createYoutubeService({
    client: {
      search: { list: async (params) => { calls.search++; calls.params = params; return search ? search(params) : { data: { items: [{ id: { videoId: 'v1' } }] } } } },
      videos: { list: async (params) => { calls.videos++; return videos ? videos(params) : { data: { items: params.id.split(',').map((id) => video(id)) } } } },
    },
    hasKey: () => true,
    now: () => time,
    store: memoryStore(),
    ...options,
  })
  return { service, calls, wait: (ms) => { time += ms } }
}

const googleError = (status, reason) =>
  Object.assign(new Error('https://youtube.googleapis.com/?key=KHOA-BI-MAT'), {
    status,
    response: { status, data: { error: { errors: [{ reason }] } } },
  })

test('đọc thời lượng ISO 8601, livestream và chuỗi lạ trả null', () => {
  assert.equal(parseDuration('PT3M45S'), 225)
  assert.equal(parseDuration('PT45S'), 45)
  assert.equal(parseDuration('PT1H'), 3600)
  assert.equal(parseDuration('PT1H2M3S'), 3723)
  assert.equal(parseDuration('P1DT2H'), 93600)
  assert.equal(parseDuration('P1W'), 604800)
  for (const value of ['P0D', 'PT0S', '', undefined, null, '3:45', 'PT3X']) assert.equal(parseDuration(value), null)
})

test('nhận id từ link YouTube, từ chối link lạ và kiểu dữ liệu lạ', () => {
  const id = 'dQw4w9WgXcQ'
  for (const url of [`https://youtu.be/${id}?t=3`, `https://music.youtube.com/watch?v=${id}&list=x`, `https://www.youtube.com/shorts/${id}`]) {
    assert.equal(parseVideoId(url), id)
  }
  for (const url of ['https://example.com/watch?v=dQw4w9WgXcQ', 'abc', '', undefined, ['a']]) assert.equal(parseVideoId(url), null)
})

test('tìm: giữ thứ tự của YouTube, bỏ video không nhúng được, tên lấy từ videos.list', async () => {
  const { service } = setup({
    search: async () => ({ data: { items: ['b', 'a', 'c', 'mat'].map((videoId) => ({ id: { videoId } })) } }),
    videos: async () => ({ data: { items: [video('a'), video('b'), video('c', { status: { embeddable: false } })] } }),
  })
  const { items, cached, remaining } = await service.search('noel', 'u1')
  assert.deepEqual(items, [
    { youtubeId: 'b', title: 'Bài b & bạn', channel: 'Ca sĩ', duration: 185 },
    { youtubeId: 'a', title: 'Bài a & bạn', channel: 'Ca sĩ', duration: 185 },
  ])
  assert.equal(cached, false)
  assert.equal(remaining, 67)
})

test('giữ kết quả 30 ngày theo từ khoá chuẩn hoá, kể cả khi server khởi động lại', async () => {
  const store = memoryStore()
  const { service, calls, wait } = setup({ store })
  const { items } = await service.search('Sơn  Tùng', 'u1')
  const again = await service.search(' sơn tùng ', 'u2')
  assert.deepEqual([again.cached, again.items, again.remaining], [true, items, 67])

  const restarted = setup({ store })
  assert.equal((await restarted.service.search('sơn tùng', 'u1')).cached, true)
  assert.equal(restarted.calls.search, 0)

  wait(30 * 24 * 60 * 60 * 1000 - 1)
  assert.equal((await service.search('sơn tùng', 'u1')).cached, true)
  wait(1)
  assert.equal((await service.search('sơn tùng', 'u1')).cached, false)
  assert.equal(calls.search, 2)
})

test('từ khoá không có kết quả chỉ được nhớ một ngày', async () => {
  const { service, calls, wait } = setup({ search: async () => ({ data: { items: [] } }) })
  await service.search('bài chưa ra', 'u1')
  assert.equal((await service.search('bài chưa ra', 'u1')).cached, true)
  wait(24 * 60 * 60 * 1000)
  assert.equal((await service.search('bài chưa ra', 'u1')).cached, false)
  assert.equal(calls.search, 2)
})

test('kho lưu hỏng thì vẫn tìm được', async (t) => {
  t.mock.method(console, 'error', () => {})
  const broken = async () => { throw new Error('mất kết nối') }
  const { service } = setup({ store: { find: broken, save: broken } })
  assert.equal((await service.search('noel', 'u1')).items.length, 1)
})

test('các lượt tìm giống nhau đang bay dùng chung một lần gọi', async () => {
  const { service, calls } = setup()
  const results = await Promise.all(['a', 'b', 'c'].map((user) => service.search('noel', user)))
  assert.equal(calls.search, 1)
  assert.ok(results.every((result) => result.remaining === 67 && result.items.length === 1))
})

test('hết trần trong ngày trả 429 nhưng vẫn dùng được cache; sang ngày mới được tìm lại', async () => {
  const { service, calls, wait } = setup({ dailyLimit: 2 })
  assert.equal((await service.search('một', 'u1')).remaining, 1)
  assert.equal((await service.search('hai', 'u1')).remaining, 0)
  await assert.rejects(service.search('ba', 'u1'), { status: 429, message: /dán link YouTube/ })
  assert.deepEqual([(await service.search('một', 'u1')).cached, calls.search], [true, 2])
  wait(24 * 60 * 60 * 1000)
  assert.equal((await service.search('ba', 'u1')).remaining, 1)
})

test('mỗi người tối đa 10 lượt mỗi phút, người khác không bị ảnh hưởng', async () => {
  const { service, wait } = setup()
  for (let i = 0; i < 10; i++) await service.search('noel', 'u1')
  await assert.rejects(service.search('noel', 'u1'), { status: 429, message: /một phút/ })
  await service.search('noel', 'u2')
  wait(60 * 1000)
  await service.search('noel', 'u1')
})

test('từ khoá phải từ 2 đến 100 ký tự và không tốn lượt', async () => {
  const { service, calls } = setup()
  for (const q of ['', ' a ', undefined, ['noel', 'tết'], 'x'.repeat(101)]) {
    await assert.rejects(service.search(q, 'u1'), { status: 400 })
  }
  assert.equal(calls.search, 0)
})

test('lỗi Google được đổi thành câu tiếng Việt, không lộ key ra client lẫn log, lượt lỗi không vào cache', async (t) => {
  const logs = []
  t.mock.method(console, 'error', (...args) => logs.push(args.join(' ')))
  let error = googleError(403, 'quotaExceeded')
  const { service, calls } = setup({ search: async () => { throw error }, videos: async () => { throw error } })
  await assert.rejects(service.search('noel', 'u1'), { status: 429, message: /dán link YouTube/ })
  await assert.rejects(service.getVideo('v1'), { status: 503, message: /tạm hết lượt/ })
  error = googleError(400, 'keyInvalid')
  await assert.rejects(service.search('noel', 'u1'), { status: 502, message: /Chưa kết nối được YouTube/ })
  assert.equal(calls.search, 2)
  assert.equal(logs.length, 3)
  assert.ok(logs.every((line) => !line.includes('KHOA-BI-MAT')))
})

test('thiếu YOUTUBE_API_KEY trả 503 và không gọi Google', async () => {
  const { service, calls } = setup({ hasKey: () => false })
  await assert.rejects(service.search('noel', 'u1'), { status: 503 })
  await assert.rejects(service.getVideo('v1'), { status: 503 })
  assert.deepEqual([calls.search, calls.videos], [0, 0])
})
