const mongoose = require('mongoose')

// Kết quả tìm trên YouTube, giữ lại qua các lần restart để không tốn thêm lượt tìm trong ngày.
const youtubeSearchSchema = new mongoose.Schema({
  // Từ khoá đã chuẩn hoá (chữ thường, gộp khoảng trắng).
  query: { type: String, required: true, unique: true },
  items: [{
    _id: false,
    youtubeId: { type: String, required: true },
    title: { type: String, default: '' },
    channel: { type: String, default: '' },
    duration: { type: Number, default: null },
  }],
  expiresAt: { type: Date, required: true },
})

youtubeSearchSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 })

module.exports = mongoose.model('YoutubeSearch', youtubeSearchSchema)
