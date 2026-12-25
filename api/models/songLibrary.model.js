const mongoose = require('mongoose')

// Bài phát xong bị xoá khỏi Song, nên lịch sử "team từng order" phải nằm riêng ở đây.
const songLibrarySchema = new mongoose.Schema({
  youtubeId: { type: String, required: true, unique: true },
  title: { type: String, required: true },
  channel: { type: String, default: '' },
  duration: { type: Number, default: null },
  // Tên bài + kênh đã qua normalizeSearch, chỉ dùng để tìm.
  searchKey: { type: String, default: '' },
  playCount: { type: Number, default: 0 },
  lastAddedAt: { type: Date, default: Date.now },
  lastAddedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
})

songLibrarySchema.index({ playCount: -1, lastAddedAt: -1 })

module.exports = mongoose.model('SongLibrary', songLibrarySchema)
