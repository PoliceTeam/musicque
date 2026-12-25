const Session = require('../models/session.model')
const Song = require('../models/song.model')
const User = require('../models/user.model')
const { nextCutoff } = require('./sessionScheduler.service')

/** Tổng hợp từ các bài còn trong phiên (đang phát + đang chờ); bài phát xong đã bị xoá khỏi DB. */
const summarizeSongs = (songs) => {
  const summary = {
    queue: { count: 0, totalSeconds: 0, unknownDurations: 0 },
    votes: { up: 0, down: 0 },
    bidTotal: 0,
    songCountByUser: new Map(),
  }
  for (const song of songs) {
    if (!song.playing) {
      summary.queue.count += 1
      if (song.duration) summary.queue.totalSeconds += song.duration
      else summary.queue.unknownDurations += 1
    }
    for (const vote of song.votes || []) summary.votes[vote.type] += 1
    // bidScore gồm cả điểm Core tặng, phần đó không phải PC người dùng bỏ ra.
    summary.bidTotal += (song.bidScore || 0) - (song.coreBoost || 0)
    const userId = String(song.addedBy)
    summary.songCountByUser.set(userId, (summary.songCountByUser.get(userId) || 0) + 1)
  }
  return summary
}

async function getOverview(io) {
  const session = await Session.findOne({ isActive: true }).lean()
  const songs = session
    ? await Song.find({ sessionId: session._id, played: false })
        .select('addedBy playing duration votes bidScore coreBoost')
        .lean()
    : []
  const { songCountByUser, ...totals } = summarizeSongs(songs)
  const users = await User.find({ _id: { $in: [...songCountByUser.keys()] } })
    .select('username displayName avatarId color')
    .lean()

  return {
    session,
    autoEndAt: session ? nextCutoff() : null,
    // Socket nhạc không bắt đăng nhập nên không đếm được số người thật, chỉ có số kết nối.
    online: { connections: io?.engine?.clientsCount ?? 0, users: null },
    ...totals,
    playedCount: session?.playedCount ?? 0,
    contributors: users
      .map(({ _id, username, displayName, avatarId, color }) => ({
        userId: _id,
        displayName: displayName || username,
        username,
        avatarId,
        color,
        count: songCountByUser.get(String(_id)),
      }))
      .sort((a, b) => b.count - a.count || a.displayName.localeCompare(b.displayName, 'vi')),
  }
}

module.exports = { getOverview, summarizeSongs }
