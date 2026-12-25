const test = require('node:test')
const assert = require('node:assert/strict')
const crypto = require('crypto')
const mongoose = require('mongoose')
const YoutubeSearch = require('../models/youtubeSearch.model')
const { createYoutubeService } = require('../services/youtube.service')

// Chỉ dùng database ngẫu nhiên dành cho bài kiểm thử, không chạm database app.
test('Mongo thật: kết quả tìm còn nguyên sau khi khởi động lại và tự dọn khi hết hạn', {
  skip: !process.env.YOUTUBE_TEST_MONGO_URI,
}, async (t) => {
  await mongoose.connect(process.env.YOUTUBE_TEST_MONGO_URI, {
    dbName: `musicque_youtube_test_${crypto.randomBytes(6).toString('hex')}`,
    serverSelectionTimeoutMS: 5000,
  })
  t.after(async () => { await mongoose.connection.dropDatabase(); await mongoose.disconnect() })
  await YoutubeSearch.createIndexes()

  let calls = 0
  let time = Date.now()
  const start = () => createYoutubeService({
    client: {
      search: { list: async () => { calls++; return { data: { items: [{ id: { videoId: 'v1' } }] } } } },
      videos: { list: async () => ({ data: { items: [{ id: 'v1', snippet: { title: 'Lạc trôi', channelTitle: 'Sơn Tùng' }, contentDetails: { duration: 'PT4M' } }] } }) },
    },
    hasKey: () => true,
    now: () => time,
  })

  const first = await start().search('Lạc  Trôi', 'u1')
  const second = await start().search('lạc trôi', 'u2')
  assert.deepEqual(first.items, [{ youtubeId: 'v1', title: 'Lạc trôi', channel: 'Sơn Tùng', duration: 240 }])
  assert.deepEqual([second.items, second.cached, calls], [first.items, true, 1])

  time += 31 * 24 * 60 * 60 * 1000
  assert.equal((await start().search('lạc trôi', 'u1')).cached, false)
  assert.equal(await YoutubeSearch.countDocuments(), 1)
  const ttl = (await YoutubeSearch.collection.indexes()).find((index) => index.expireAfterSeconds === 0)
  assert.deepEqual(ttl.key, { expiresAt: 1 })
})
