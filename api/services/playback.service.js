const Song = require('../models/song.model')
const Session = require('../models/session.model')
const songSkipService = require('./songSkip.service')
const playbackProgress = require('./playbackProgress.service')
const { emitActivity } = require('../utils/activityEmitter')

// Đủ để vẽ avatar và khung Core của người thêm bài, dùng chung cho mọi API bài hát.
const USER_PUBLIC_SELECT =
  'username displayName color avatarId coreStartedAt coreExpiresAt coreStyle coreMotionEnabled coreIntensity'

const NOT_ADVANCED = { advanced: false, currentSong: null, playlist: null }

const populateSong = (query) => query.populate('addedBy', USER_PUBLIC_SELECT)

async function getPlaylist(sessionId) {
  return Song.find({ sessionId, playing: false, played: false })
    .populate('addedBy', USER_PUBLIC_SELECT)
    .populate('votes.userId', 'username displayName')
    .sort({ rankScore: -1, addedAt: 1 })
}

const claimQueuedSong = (songId, sessionId) =>
  populateSong(
    Song.findOneAndUpdate(
      { _id: songId, sessionId, playing: false, played: false },
      { $set: { playing: true } },
      { new: true },
    ),
  )

// Trả bài đã giành về hàng chờ. Danh sách phát ra trong lúc giành bị thiếu bài này nên phải phát lại.
async function releaseClaimedSong(song, io) {
  await Song.updateOne({ _id: song._id, played: false }, { $set: { playing: false } })
  if (io) io.emit('playlist_updated', await getPlaylist(song.sessionId))
}

async function countPlayedSong(sessionId) {
  try {
    await Session.updateOne({ _id: sessionId }, { $inc: { playedCount: 1 } })
  } catch (error) {
    console.error('[Playback] Không cộng được số bài đã phát:', error.message)
  }
}

function announce(io, { previousSong, currentSong, playlist, reason }) {
  if (!io) return
  io.emit('playlist_updated', playlist)
  io.emit('song_playback_advanced', {
    // Trình phát admin so với id bài đang giữ, nên khi chưa có bài nào thì để trống chứ không gửi null.
    previousSongId: previousSong?._id.toString(),
    currentSong,
    reason,
  })

  if (reason === 'pc_threshold') {
    emitActivity(io, {
      type: 'song_skipped_by_pc',
      songTitle: previousSong.title,
      songId: previousSong._id.toString(),
    })
  }
  if (currentSong) {
    emitActivity(io, {
      type: 'now_playing',
      songTitle: currentSong.title,
      songId: currentSong._id.toString(),
      displayName: currentSong.addedBy?.displayName,
    })
  }
}

async function advanceCurrentSong({ songId, reason, io, nextSongId = null }) {
  let chosenSong = null
  if (nextSongId) {
    const playingSong = await Song.findOne({ _id: songId, playing: true, played: false }).select('sessionId')
    if (!playingSong) return NOT_ADVANCED
    // Giành bài được chọn trước khi đụng tới bài đang phát: giành hụt thì nhạc vẫn chạy tiếp.
    chosenSong = await claimQueuedSong(nextSongId, playingSong.sessionId)
    if (!chosenSong) return { ...NOT_ADVANCED, nextUnavailable: true }
  }

  let refundPool = null
  let completedSong
  try {
    if (reason !== 'pc_threshold') {
      refundPool = await songSkipService.prepareRefund(songId, reason)
    }

    completedSong = await Song.findOneAndUpdate(
      { _id: songId, playing: true, played: false },
      { $set: { playing: false, played: true } },
      { new: true },
    )
  } catch (error) {
    if (chosenSong) await releaseClaimedSong(chosenSong, io)
    throw error
  }

  if (!completedSong) {
    if (refundPool) await songSkipService.finishRefund(refundPool, io)
    if (chosenSong) await releaseClaimedSong(chosenSong, io)
    return NOT_ADVANCED
  }

  const nextSong =
    chosenSong ||
    (await populateSong(
      Song.findOneAndUpdate(
        {
          sessionId: completedSong.sessionId,
          playing: false,
          played: false,
        },
        { $set: { playing: true } },
        { new: true, sort: { rankScore: -1, addedAt: 1 } },
      ),
    ))

  await Song.deleteOne({ _id: completedSong._id })
  playbackProgress.clear()
  await countPlayedSong(completedSong.sessionId)
  if (refundPool) await songSkipService.finishRefund(refundPool, io)

  const playlist = await getPlaylist(completedSong.sessionId)
  announce(io, { previousSong: completedSong, currentSong: nextSong, playlist, reason })

  return { advanced: true, currentSong: nextSong, playlist }
}

/** Admin "Phát ngay": bỏ bài đang phát (nếu có) và phát bài được chọn. */
async function playNow({ songId, sessionId, io }) {
  const reason = 'admin_play_now'
  const playing = { sessionId, playing: true, played: false }
  const currentSong = await Song.findOne(playing).select('_id')
  if (currentSong) {
    return advanceCurrentSong({ songId: currentSong._id, nextSongId: songId, reason, io })
  }

  const chosenSong = await claimQueuedSong(songId, sessionId)
  if (!chosenSong) return { ...NOT_ADVANCED, nextUnavailable: true }

  // GET /songs/current tự chọn bài khi chưa có bài nào phát, có thể xen vào giữa hai bước trên.
  if (await Song.exists({ ...playing, _id: { $ne: chosenSong._id } })) {
    await releaseClaimedSong(chosenSong, io)
    return NOT_ADVANCED
  }

  const playlist = await getPlaylist(sessionId)
  announce(io, { previousSong: null, currentSong: chosenSong, playlist, reason })
  return { advanced: true, currentSong: chosenSong, playlist }
}

module.exports = { USER_PUBLIC_SELECT, advanceCurrentSong, playNow }
