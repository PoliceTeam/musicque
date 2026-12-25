const test = require('node:test')
const assert = require('node:assert/strict')
const crypto = require('crypto')
const mongoose = require('mongoose')
const Session = require('../models/session.model')
const Song = require('../models/song.model')
const SongLibrary = require('../models/songLibrary.model')
const library = require('../services/songLibrary.service')
const { advanceCurrentSong, playNow } = require('../services/playback.service')

// Chỉ dùng database ngẫu nhiên dành cho bài kiểm thử, không chạm database app.
test('Mongo thật: tranh chấp chuyển bài và ghi thư viện đồng thời', {
  skip: !process.env.PLAYBACK_TEST_MONGO_URI,
}, async (t) => {
  await mongoose.connect(process.env.PLAYBACK_TEST_MONGO_URI, {
    dbName: `musicque_playback_test_${crypto.randomBytes(6).toString('hex')}`,
    serverSelectionTimeoutMS: 5000,
  })
  t.after(async () => { await mongoose.connection.dropDatabase(); await mongoose.disconnect() })
  await SongLibrary.createIndexes()
  const addedBy = new mongoose.Types.ObjectId()
  const addSongs = (sessionId, count) => Song.create(Array.from({ length: count }, (_, i) => ({
    title: `Đường ${i}`, youtubeUrl: 'x', youtubeId: `id${i}`, addedBy, sessionId,
    playing: i === 0, rankScore: count - i, addedAt: new Date(2026, 0, 1, 0, i),
  })))

  await t.test('nhiều lượt phát ngay và next cùng lúc: luôn còn đúng một bài đang phát, không mất bài', async () => {
    for (let round = 0; round < 10; round++) {
      const { _id: sessionId } = await Session.create({ createdBy: 'test' })
      const songs = await addSongs(sessionId, 8)
      const results = await Promise.all([
        ...songs.slice(3, 7).map((song) => playNow({ songId: song._id, sessionId })),
        advanceCurrentSong({ songId: songs[0]._id, reason: 'admin_next' }),
        advanceCurrentSong({ songId: songs[0]._id, reason: 'pc_threshold' }),
      ])
      const advanced = results.filter((result) => result.advanced).length
      const left = await Song.find({ sessionId }).lean()
      assert.ok(advanced >= 1)
      assert.equal(left.filter((song) => song.playing).length, 1)
      assert.equal(left.length, songs.length - advanced)
      assert.equal((await Session.findById(sessionId)).playedCount, advanced)
    }
  })

  await t.test('backfill chỉ thêm bài chưa có, chạy lại không đổi gì', async () => {
    await Song.deleteMany({})
    await addSongs(new mongoose.Types.ObjectId(), 3)
    await addSongs(new mongoose.Types.ObjectId(), 2)
    await library.record({ youtubeId: 'id0', title: 'Tên mới', userId: addedBy })
    assert.equal(await library.backfill(), 2)
    assert.equal(await library.backfill(), 0)
    const items = await library.list({ q: 'duong' })
    assert.deepEqual(items.map((item) => [item.youtubeId, item.playCount]), [['id1', 2], ['id2', 1]])
    assert.deepEqual((await library.list({ q: 'tên' })).map((item) => item.playCount), [1])
  })

  await t.test('30 người cùng thêm một bài mới: một dòng, đủ 30 lượt', async () => {
    await Promise.all(Array.from({ length: 30 }, () => library.record({ youtubeId: 'moi', title: 'Mới', userId: addedBy })))
    assert.equal((await SongLibrary.find({ youtubeId: 'moi' })).length, 1)
    assert.equal((await SongLibrary.findOne({ youtubeId: 'moi' })).playCount, 30)
  })
})
