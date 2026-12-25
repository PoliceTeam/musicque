const crypto = require('crypto')
const mongoose = require('mongoose')
const Song = require('../models/song.model')
const Session = require('../models/session.model')
const { emitActivity } = require('../utils/activityEmitter')
const ttsService = require('../services/tts.service')
const coinsService = require('../services/coins.service')
const playbackService = require('../services/playback.service')
const coreService = require('../services/coreMembership.service')
const youtubeService = require('../services/youtube.service')
const songLibrary = require('../services/songLibrary.service')
const { USER_PUBLIC_SELECT } = playbackService

const populatePlaylistQuery = (query) =>
  query
    .populate('addedBy', USER_PUBLIC_SELECT)
    .populate('votes.userId', 'username displayName')

// Thêm bài hát mới
exports.addSong = async (req, res) => {
  try {
    const { youtubeUrl, message } = req.body

    // Người thêm bài lấy từ token, không còn nhận username tự khai từ body
    const user = req.user

    // Kiểm tra message nếu có
    if (message && message.trim() !== '') {
      // Kiểm tra độ dài tối thiểu và tối đa
      if (message.length < 2 || message.length > 200) {
        return res.status(400).json({
          message: 'Lời nhắn phải từ 2 đến 200 ký tự',
        })
      }

      // Kiểm tra ký tự lặp lại
      if (/(.)\1{4,}/.test(message)) {
        return res.status(400).json({
          message: 'Lời nhắn không được chứa ký tự lặp lại quá nhiều lần',
        })
      }

      // Kiểm tra chuỗi ngẫu nhiên
      if (/[a-zA-Z]{10,}/.test(message) && !/\s/.test(message)) {
        return res.status(400).json({
          message: 'Lời nhắn không hợp lệ',
        })
      }

      // Kiểm tra ký tự đặc biệt lặp lại
      if (/[!@#$%^&*()_+=\-[\]{};:'",.<>/?\\|]{4,}/.test(message)) {
        return res.status(400).json({
          message: 'Lời nhắn không được chứa quá nhiều ký tự đặc biệt',
        })
      }

      // Kiểm tra tỷ lệ chữ cái/số
      const letterCount = (message.match(/[a-zA-Z]/g) || []).length
      const numberCount = (message.match(/[0-9]/g) || []).length
      if (numberCount > letterCount * 2) {
        return res.status(400).json({
          message: 'Lời nhắn không được chứa quá nhiều số',
        })
      }
    }

    // Kiểm tra phiên hiện tại
    const activeSession = await Session.findOne({ isActive: true })

    if (!activeSession) {
      return res.status(404).json({ message: 'Không có phiên nào đang hoạt động' })
    }

    // Xác thực URL YouTube và lấy thông tin
    const videoId = youtubeService.parseVideoId(youtubeUrl)
    if (!videoId) {
      return res.status(400).json({ message: 'URL YouTube không hợp lệ' })
    }

    try {
      const video = await youtubeService.getVideo(videoId)
      if (!video) {
        return res.status(400).json({
          message: 'Không tìm thấy video hoặc video không ở trạng thái công khai',
        })
      }
      if (!video.embeddable) {
        return res.status(400).json({
          message: 'Video này không cho phép phát nhúng, vui lòng chọn video khác',
        })
      }

      const videoTitle = video.title

      // Kiểm tra bài hát đã tồn tại trong session hiện tại
      const existingSong = await Song.findOne({
        title: videoTitle,
        sessionId: activeSession._id,
        played: false, // Chỉ check các bài chưa phát
      })

      if (existingSong) {
        return res.status(400).json({
          message: 'Bài hát này đã có trong playlist, vui lòng chọn bài khác',
        })
      }

      let coreBoost = 0
      if (coreService.isActive(user)) {
        const boostedSongCount = await Song.countDocuments({
          sessionId: activeSession._id,
          addedBy: user._id,
          coreBoost: { $gt: 0 },
        })
        if (boostedSongCount < coreService.CORE_SONG_BOOST_LIMIT) {
          coreBoost = coreService.CORE_SONG_BOOST
        }
      }

      // Tạo bài hát mới; Core boost nằm trong bidScore để mọi phép sort hiện tại giữ nguyên.
      const newSong = await Song.create({
        title: videoTitle,
        youtubeUrl,
        youtubeId: videoId,
        channel: video.channel,
        duration: video.duration,
        message: message || '',
        addedBy: user._id,
        sessionId: activeSession._id,
        coreBoost,
        bidScore: coreBoost,
        rankScore: coreBoost,
      })

      try {
        await songLibrary.record({ ...video, userId: user._id, at: newSong.addedAt })
      } catch (error) {
        console.error('[Thư viện nhạc] Không ghi được bài vừa thêm:', error.message)
      }

      // Populate thông tin người thêm
      await newSong.populate('addedBy', USER_PUBLIC_SELECT)

      // Lấy danh sách bài hát đã sắp xếp
      const updatedPlaylist = await populatePlaylistQuery(
        Song.find({
          sessionId: activeSession._id,
          playing: false,
          played: false,
        }),
      ).sort({ rankScore: -1, addedAt: 1 })

      const io = req.app.get('io')
      io.emit('playlist_updated', updatedPlaylist)
      emitActivity(io, {
        type: 'song_added',
        displayName: user.displayName,
        songTitle: videoTitle,
        songId: newSong._id.toString(),
      })

      if (newSong.message && newSong.message.trim() !== '') {
        // Cùng cách lấy tên với tts.controller để warm cache và lúc phát
        // sinh ra cùng một content-hash
        const speechText = ttsService.buildSpeechText(
          newSong.message,
          newSong.addedBy.displayName || newSong.addedBy.username,
        )
        if (!speechText) {
          return res.status(201).json({
            message: coreBoost ? `Đã thêm bài hát với Core Boost +${coreBoost}` : 'Đã thêm bài hát',
            song: newSong,
          })
        }

        setImmediate(() => {
          ttsService.enqueueWarmTTSCache(speechText).catch((error) => {
            console.error('[TTS] Warm cache failed:', error.message)
          })
        })
      }

      res.status(201).json({
        message: coreBoost ? `Đã thêm bài hát với Core Boost +${coreBoost}` : 'Đã thêm bài hát',
        song: newSong,
      })
    } catch (error) {
      if (!error.status) console.error('[Playlist] Thêm bài lỗi:', error)
      return res
        .status(error.status || 500)
        .json({ message: error.status ? error.message : 'Chưa thêm được bài hát, vui lòng thử lại' })
    }
  } catch (error) {
    res.status(500).json({ message: 'Lỗi server', error: error.message })
  }
}

// Vote cho bài hát
exports.voteSong = async (req, res) => {
  try {
    const { songId } = req.params
    const { voteType } = req.body

    // Người vote lấy từ token — mỗi tài khoản chỉ có đúng một phiếu
    const user = req.user

    if (!['up', 'down'].includes(voteType)) {
      return res.status(400).json({ message: 'Loại vote không hợp lệ' })
    }

    // Kiểm tra phiên hiện tại
    const activeSession = await Session.findOne({ isActive: true })
    if (!activeSession) {
      return res.status(404).json({ message: 'Không có phiên nào đang hoạt động' })
    }

    // Tìm bài hát
    const song = await Song.findById(songId)
    if (!song) {
      return res.status(404).json({ message: 'Không tìm thấy bài hát' })
    }

    // Kiểm tra bài hát có đang phát không
    if (song.playing) {
      return res.status(400).json({ message: 'Không thể vote bài hát đang phát' })
    }

    // Kiểm tra vote hiện tại
    const existingVoteIndex = song.votes.findIndex(
      (vote) => vote.userId.toString() === user._id.toString(),
    )

    let voteAction = 'added'
    if (existingVoteIndex !== -1) {
      if (song.votes[existingVoteIndex].type === voteType) {
        voteAction = 'removed'
        song.votes.splice(existingVoteIndex, 1)
      } else {
        voteAction = 'changed'
        song.votes[existingVoteIndex].type = voteType
      }
    } else {
      song.votes.push({
        userId: user._id,
        type: voteType,
      })
    }

    // Tính lại điểm vote
    song.calculateVoteScore()
    await song.save()

    // Lấy playlist đã sắp xếp (không bao gồm bài đang phát)
    const updatedPlaylist = await populatePlaylistQuery(
      Song.find({
        sessionId: activeSession._id,
        playing: false,
        played: false,
      }),
    ).sort({ rankScore: -1, addedAt: 1 })

    const io = req.app.get('io')
    if (io) {
      io.emit('playlist_updated', updatedPlaylist)
      emitActivity(io, {
        type: 'vote_cast',
        displayName: user.displayName,
        voteType,
        voteAction,
        songTitle: song.title,
        songId: song._id.toString(),
        voteScore: song.voteScore,
        rankScore: song.rankScore,
      })
    }

    await song.populate('votes.userId', 'username displayName')

    const currentUserVote = voteAction === 'removed' ? null : voteType

    res.status(200).json({
      message: 'Đã cập nhật vote',
      song,
      voteAction,
      currentUserVote,
      voterUserId: user._id.toString(),
    })
  } catch (error) {
    res.status(500).json({ message: 'Lỗi server', error: error.message })
  }
}

// Bid Polite Coins để đẩy điểm bài hát (1 PC = +1 điểm rankScore)
exports.bidSong = async (req, res) => {
  try {
    const { songId } = req.params
    const amount = Math.floor(Number(req.body.amount))
    const user = req.user

    if (!Number.isInteger(amount) || amount <= 0) {
      return res.status(400).json({ message: 'Số PC bid không hợp lệ' })
    }

    const activeSession = await Session.findOne({ isActive: true })
    if (!activeSession) {
      return res.status(404).json({ message: 'Không có phiên nào đang hoạt động' })
    }

    const song = await Song.findById(songId)
    if (!song) {
      return res.status(404).json({ message: 'Không tìm thấy bài hát' })
    }
    if (song.played || song.playing) {
      return res.status(400).json({ message: 'Chỉ bid được bài đang trong hàng chờ' })
    }

    // Trừ PC nguyên tử trước — thất bại nghĩa là không đủ số dư
    const bidOperationId = crypto.randomUUID()
    const debited = await coinsService.debit(user._id, amount, {
      type: 'song_bid',
      operationKey: `song_bid:${bidOperationId}`,
      referenceType: 'Song',
      referenceId: song._id,
      metadata: {
        sessionId: activeSession._id,
        songTitle: song.title,
      },
    })
    if (!debited) {
      return res.status(400).json({ message: 'Số dư Polite Coins không đủ' })
    }

    // Cộng điểm nguyên tử. Nếu bài rời hàng chờ giữa chừng thì hoàn PC lại.
    const updatedSong = await Song.findOneAndUpdate(
      { _id: songId, played: false, playing: false },
      { $inc: { bidScore: amount, rankScore: amount } },
      { new: true },
    )
    if (!updatedSong) {
      await coinsService.credit(user._id, amount, {
        type: 'song_bid_refund',
        operationKey: `song_bid_refund:${bidOperationId}`,
        referenceType: 'Song',
        referenceId: song._id,
        metadata: { reason: 'song_left_queue' },
        restoreSeedFromOperationKey: `song_bid:${bidOperationId}`,
      })
      return res.status(409).json({ message: 'Bài hát không còn trong hàng chờ, đã hoàn PC' })
    }

    const updatedPlaylist = await populatePlaylistQuery(
      Song.find({
        sessionId: activeSession._id,
        playing: false,
        played: false,
      }),
    ).sort({ rankScore: -1, addedAt: 1 })

    const io = req.app.get('io')
    if (io) {
      io.emit('playlist_updated', updatedPlaylist)
      emitActivity(io, {
        type: 'song_boosted',
        displayName: user.displayName,
        amount,
        songTitle: updatedSong.title,
        songId: updatedSong._id.toString(),
        rankScore: updatedSong.rankScore,
      })
    }

    res.status(200).json({
      message: `Đã bid ${amount} PC cho bài hát`,
      balance: debited.polites,
      song: {
        _id: updatedSong._id,
        bidScore: updatedSong.bidScore,
        rankScore: updatedSong.rankScore,
      },
    })
  } catch (error) {
    res.status(500).json({ message: 'Lỗi server', error: error.message })
  }
}

// Đánh dấu bài hát đã phát
exports.markSongAsPlayed = async (req, res) => {
  try {
    const { songId } = req.params
    // Tìm bài hát
    const song = await Song.findById(songId)
    if (!song) {
      return res.status(404).json({ message: 'Không tìm thấy bài hát' })
    }

    // Client cũ vẫn có thể gọi endpoint này trước khi xóa bài. Đóng pool và hoàn
    // contribution trước để không làm mất PCs của user.
    const songSkipService = require('../services/songSkip.service')
    await songSkipService.refundPool(song._id, 'marked_played', req.app.get('io'))

    // Cập nhật trạng thái
    song.played = true
    await song.save()

    res.status(200).json({
      message: 'Đã đánh dấu bài hát đã phát',
      song,
    })
  } catch (error) {
    res.status(500).json({ message: 'Lỗi server', error: error.message })
  }
}

// Chuyển bài theo một luồng server-side duy nhất để admin next và auto-next không đụng nhau.
exports.advanceSong = async (req, res) => {
  try {
    const result = await playbackService.advanceCurrentSong({
      songId: req.params.songId,
      reason: 'admin_next',
      io: req.app.get('io'),
    })
    if (!result.advanced) {
      return res.status(409).json({ message: 'Bài hát đã được chuyển trước đó' })
    }

    res.status(200).json({
      message: 'Đã chuyển sang bài tiếp theo',
      currentSong: result.currentSong,
      playlist: result.playlist,
    })
  } catch (error) {
    res.status(500).json({ message: 'Lỗi server', error: error.message })
  }
}

// Bỏ bài đang phát và phát ngay một bài admin chọn trong hàng chờ.
exports.playSongNow = async (req, res) => {
  try {
    const { songId } = req.params
    if (!mongoose.isValidObjectId(songId)) {
      return res.status(404).json({ message: 'Không tìm thấy bài hát' })
    }
    const activeSession = await Session.findOne({ isActive: true })
    if (!activeSession) {
      return res.status(404).json({ message: 'Không có phiên nào đang hoạt động' })
    }

    const result = await playbackService.playNow({
      songId,
      sessionId: activeSession._id,
      io: req.app.get('io'),
    })
    if (!result.advanced) {
      return res.status(409).json({
        message: result.nextUnavailable
          ? 'Bài này không còn trong hàng chờ. Bài đang phát vẫn giữ nguyên.'
          : 'Bài đang phát vừa được chuyển, hãy thử lại',
      })
    }

    res.status(200).json({
      message: 'Đang phát bài bạn chọn',
      currentSong: result.currentSong,
      playlist: result.playlist,
    })
  } catch (error) {
    res.status(500).json({ message: 'Lỗi server', error: error.message })
  }
}

exports.deleteSong = async (req, res) => {
  try {
    const song = await Song.findById(req.params.songId)
    if (!song) return res.status(404).json({ message: 'Không tìm thấy bài hát' })

    if (song.playing && !song.played) {
      const result = await playbackService.advanceCurrentSong({
        songId: song._id,
        reason: 'admin_delete',
        io: req.app.get('io'),
      })
      if (!result.advanced) {
        return res.status(409).json({ message: 'Bài hát đã được chuyển trước đó' })
      }
      return res.status(200).json({
        message: 'Đã xóa bài hát khỏi playlist',
        playlist: result.playlist,
      })
    }

    await Song.findByIdAndDelete(song._id)
    const updatedPlaylist = await populatePlaylistQuery(
      Song.find({ sessionId: song.sessionId, playing: false, played: false }),
    ).sort({ rankScore: -1, addedAt: 1 })

    const io = req.app.get('io')
    if (io) io.emit('playlist_updated', updatedPlaylist)
    res.status(200).json({
      message: 'Đã xóa bài hát khỏi playlist',
      playlist: updatedPlaylist,
    })
  } catch (error) {
    res.status(500).json({ message: 'Lỗi server', error: error.message })
  }
}

// Lấy bài hát đang phát
exports.getCurrentSong = async (req, res) => {
  try {
    const activeSession = await Session.findOne({ isActive: true })
    if (!activeSession) {
      return res.status(404).json({ message: 'Không có phiên nào đang hoạt động' })
    }

    // Tìm bài hát đang phát
    let currentSong = await Song.findOne({
      sessionId: activeSession._id,
      playing: true,
    }).populate('addedBy', USER_PUBLIC_SELECT)
    let updatedPlaylist

    // Nếu không có bài nào đang phát, lấy bài có điểm vote cao nhất và chưa phát
    if (!currentSong) {
      currentSong = await Song.findOne({
        sessionId: activeSession._id,
        played: false,
      })
        .populate('addedBy', USER_PUBLIC_SELECT)
        .sort({ rankScore: -1, addedAt: 1 })

      if (currentSong) {
        // Đánh dấu là đang phát
        currentSong.playing = true
        await currentSong.save()

        // Lấy playlist đã sắp xếp (không bao gồm bài đang phát)
        updatedPlaylist = await Song.find({
          sessionId: activeSession._id,
          playing: false,
          played: false,
        })
          .populate('addedBy', USER_PUBLIC_SELECT)
          .sort({ rankScore: -1, addedAt: 1 })

        // // Thông báo qua socket.io
        // const io = req.app.get('io')
        // if (io) {
        //   io.emit('playlist_updated', updatedPlaylist)
        // }
      }
    } else {
      currentSong.playing = true
      await currentSong.save()
      // Lấy playlist đã sắp xếp (không bao gồm bài đang phát)
      updatedPlaylist = await Song.find({
        sessionId: activeSession._id,
        playing: false,
        played: false,
      })
        .populate('addedBy', USER_PUBLIC_SELECT)
        .sort({ rankScore: -1, addedAt: 1 })

      // // Thông báo qua socket.io
      // const io = req.app.get('io')
      // if (io) {
      //   io.emit('playlist_updated', updatedPlaylist)
      // }
    }

    res.status(200).json({ currentSong, updatedPlaylist })
  } catch (error) {
    res.status(500).json({ message: 'Lỗi server', error: error.message })
  }
}

// Lấy playlist (không bao gồm bài đang phát)
exports.getPlaylist = async (req, res) => {
  try {
    const activeSession = await Session.findOne({ isActive: true })
    if (!activeSession) {
      return res.status(404).json({ message: 'Không có phiên nào đang hoạt động' })
    }

    const songs = await Song.find({
      sessionId: activeSession._id,
      playing: false,
      played: false,
    })
      .populate('addedBy', USER_PUBLIC_SELECT)
      .sort({ rankScore: -1, addedAt: 1 })

    res.status(200).json({ playlist: songs })
  } catch (error) {
    res.status(500).json({ message: 'Lỗi server', error: error.message })
  }
}

// Đánh dấu bài hát đang phát
exports.markSongAsPlaying = async (req, res) => {
  try {
    const { songId } = req.params

    // Tìm bài hát
    const song = await Song.findById(songId)
    if (!song) {
      return res.status(404).json({ message: 'Không tìm thấy bài hát' })
    }

    // Tìm active session
    const activeSession = await Session.findOne({ isActive: true })
    if (!activeSession) {
      return res.status(400).json({ message: 'Không có phiên hoạt động nào' })
    }

    // Cập nhật bài hát được chọn
    song.playing = true
    await song.save()

    // Populate thông tin người thêm
    await song.populate('addedBy', USER_PUBLIC_SELECT)

    // Lấy playlist đã sắp xếp (không bao gồm bài đang phát)
    const updatedPlaylist = await populatePlaylistQuery(
      Song.find({
        sessionId: activeSession._id,
        playing: false,
        played: false,
      }),
    ).sort({ rankScore: -1, addedAt: 1 })

    const io = req.app.get('io')
    if (io) {
      io.emit('playlist_updated', updatedPlaylist)
      emitActivity(io, {
        type: 'now_playing',
        songTitle: song.title,
        songId: song._id.toString(),
        displayName: song.addedBy?.displayName,
      })
    }

    res.status(200).json({
      message: 'Đã đánh dấu bài hát đang phát',
      song,
    })
  } catch (error) {
    res.status(500).json({ message: 'Lỗi server', error: error.message })
  }
}
