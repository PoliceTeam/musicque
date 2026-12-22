const mongoose = require('mongoose')

// Một thẻ Lookback cá nhân mà user đã chia sẻ lên feed hoạt động.
// Lưu nguyên `card` tại thời điểm chia sẻ để bài đăng không đổi khi số liệu được tính lại.
const lookbackShareSchema = new mongoose.Schema(
  {
    year: { type: Number, required: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    displayName: { type: String, required: true },
    avatarId: String,
    color: String,
    cardKey: { type: String, required: true },
    text: { type: String, required: true },
    card: { type: mongoose.Schema.Types.Mixed, required: true },
  },
  { timestamps: true },
)

// Mỗi thẻ chỉ chia sẻ một lần, tránh spam feed.
lookbackShareSchema.index({ year: 1, userId: 1, cardKey: 1 }, { unique: true })
lookbackShareSchema.index({ createdAt: -1 })

module.exports = mongoose.model('LookbackShare', lookbackShareSchema)
