const test = require('node:test')
const assert = require('node:assert/strict')

const Song = require('../models/song.model')
const Session = require('../models/session.model')
const songSkip = require('../services/songSkip.service')
const progress = require('../services/playbackProgress.service')
const playback = require('../services/playback.service')

// Bảng Song giả trong RAM: đủ cho điều kiện lọc và sắp xếp mà playback.service dùng.
const setup = (t, songs, { playedCount = true } = {}) => {
  const steps = []
  const matches = (song, filter) =>
    Object.entries(filter).every(([key, value]) => (value?.$ne !== undefined ? song[key] !== value.$ne : song[key] === value))
  const byRank = (a, b) => b.rankScore - a.rankScore || a.addedAt - b.addedAt
  const query = (value) => {
    const promise = Promise.resolve(value)
    const chain = { populate: () => chain, sort: () => chain, select: () => chain, then: promise.then.bind(promise) }
    return chain
  }
  const update = (filter, change) => {
    const found = songs.filter((song) => matches(song, filter)).sort(byRank)[0]
    if (found) Object.assign(found, change.$set)
    return found && { ...found }
  }
  t.mock.method(Song, 'findOne', (filter) => query(songs.find((song) => matches(song, filter)) || null))
  t.mock.method(Song, 'exists', async (filter) => songs.find((song) => matches(song, filter)) || null)
  t.mock.method(Song, 'find', (filter) => query(songs.filter((song) => matches(song, filter)).sort(byRank)))
  t.mock.method(Song, 'findOneAndUpdate', (filter, change) => {
    steps.push(change.$set.played ? 'xong-bai' : 'gianh-bai')
    return query(update(filter, change) || null)
  })
  t.mock.method(Song, 'updateOne', async (filter, change) => update(filter, change))
  t.mock.method(Song, 'deleteOne', async ({ _id }) => { songs.splice(songs.findIndex((song) => song._id === _id), 1) })
  t.mock.method(Session, 'updateOne', async (filter, change) => {
    if (!playedCount) throw new Error('Mongo bận')
    steps.push(`dem:${filter._id}:${change.$inc.playedCount}`)
  })
  t.mock.method(songSkip, 'prepareRefund', async (_songId, reason) => { steps.push(`khoa-pool:${reason}`); return { status: 'refunding' } })
  t.mock.method(songSkip, 'finishRefund', async () => { steps.push('hoan-pc') })
  const events = []
  const io = { emit: (name, data) => events.push([name, data]) }
  return { io, events, steps, songs, playing: () => songs.filter((song) => song.playing).map((song) => song._id) }
}

const song = (_id, rankScore, extra = {}) => ({
  _id, title: `Bài ${_id}`, sessionId: 'phien', rankScore, addedAt: 0, playing: false, played: false, ...extra,
})
const queue = () => [song('dang-phat', 0, { playing: true }), song('nhat', 9), song('nhi', 5), song('phien-khac', 99, { sessionId: 'cu' })]

test('next thường vẫn lấy bài điểm cao nhất của phiên và cộng số bài đã phát', async (t) => {
  const { io, events, steps, songs, playing } = setup(t, queue())
  progress.report('may-admin', { songId: 'dang-phat', playing: true, position: 1, duration: 2 })
  const result = await playback.advanceCurrentSong({ songId: 'dang-phat', reason: 'admin_next', io })
  assert.equal(result.currentSong._id, 'nhat')
  assert.deepEqual(result.playlist.map((item) => item._id), ['nhi'])
  assert.deepEqual(playing(), ['nhat'])
  assert.equal(songs.some((item) => item._id === 'dang-phat'), false)
  assert.deepEqual(steps, ['khoa-pool:admin_next', 'xong-bai', 'gianh-bai', 'dem:phien:1', 'hoan-pc'])
  assert.deepEqual(events.map(([name]) => name), ['playlist_updated', 'song_playback_advanced', 'activity_event'])
  assert.equal(progress.snapshot(), null)
})

test('phát ngay bỏ bài đang phát và nhảy tới bài được chọn, giữ thứ tự hoàn PC và event', async (t) => {
  const { io, events, steps, playing } = setup(t, queue())
  const result = await playback.playNow({ songId: 'nhi', sessionId: 'phien', io })
  assert.equal(result.currentSong._id, 'nhi')
  assert.deepEqual(result.playlist.map((item) => item._id), ['nhat'])
  assert.deepEqual(playing(), ['nhi'])
  assert.deepEqual(steps, ['gianh-bai', 'khoa-pool:admin_play_now', 'xong-bai', 'dem:phien:1', 'hoan-pc'])
  assert.equal(events[1][1].previousSongId, 'dang-phat')
  assert.equal(events[1][1].reason, 'admin_play_now')
})

test('bài được chọn đã rời hàng chờ hoặc thuộc phiên khác thì bài đang phát không bị đụng tới', async (t) => {
  const { io, events, steps, playing } = setup(t, queue())
  for (const songId of ['da-xoa', 'phien-khac', 'dang-phat']) {
    const result = await playback.playNow({ songId, sessionId: 'phien', io })
    assert.deepEqual([result.advanced, result.nextUnavailable], [false, true])
  }
  assert.deepEqual(playing(), ['dang-phat'])
  assert.deepEqual(events, [])
  assert.equal(steps.some((step) => step !== 'gianh-bai'), false)
})

test('bài đang phát bị luồng khác chuyển trước: trả bài được chọn về hàng chờ và phát lại danh sách', async (t) => {
  const { io, events, songs, playing } = setup(t, queue())
  songSkip.prepareRefund.mock.mockImplementation(async () => {
    Object.assign(songs[0], { playing: false, played: true })
    songs[1].playing = true
    return null
  })
  const result = await playback.playNow({ songId: 'nhi', sessionId: 'phien', io })
  assert.equal(result.advanced, false)
  assert.equal(result.nextUnavailable, undefined)
  assert.deepEqual(playing(), ['nhat'])
  assert.deepEqual(events.map(([name, data]) => [name, data.map((item) => item._id)]), [['playlist_updated', ['nhi']]])
})

test('lỗi giữa chừng cũng trả bài được chọn về hàng chờ', async (t) => {
  const { io, playing } = setup(t, queue())
  songSkip.prepareRefund.mock.mockImplementation(async () => { throw new Error('Mongo bận') })
  await assert.rejects(playback.playNow({ songId: 'nhi', sessionId: 'phien', io }), /Mongo bận/)
  assert.deepEqual(playing(), ['dang-phat'])
})

test('chưa có bài nào phát: chỉ phát bài được chọn, không đếm bài và không có id bài trước', async (t) => {
  const { io, events, steps, playing } = setup(t, queue().slice(1))
  const result = await playback.playNow({ songId: 'nhi', sessionId: 'phien', io })
  assert.equal(result.currentSong._id, 'nhi')
  assert.deepEqual(playing(), ['nhi'])
  assert.deepEqual(steps, ['gianh-bai'])
  assert.deepEqual(events.map(([name]) => name), ['playlist_updated', 'song_playback_advanced', 'activity_event'])
  assert.equal(events[1][1].previousSongId, undefined)
})

test('không đếm được số bài đã phát thì vẫn chuyển bài', async (t) => {
  t.mock.method(console, 'error', () => {})
  const { io, playing } = setup(t, queue(), { playedCount: false })
  assert.equal((await playback.advanceCurrentSong({ songId: 'dang-phat', reason: 'admin_next', io })).advanced, true)
  assert.deepEqual(playing(), ['nhat'])
})
