const mongoose = require('mongoose')
const { ALL_TIERS } = require('../utils/christmasGift')

// Hộp quà của cả ba mùa (Giáng sinh, Năm mới, Tết). Giữ tên ChristmasGift vì operationKey và thống kê PC dựa vào nó.
const schema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  displayName: String,
  // Ngày lịch giờ server, YYYY-MM-DD — mỗi người một hộp mỗi ngày.
  dayKey: { type: String, required: true },
  tier: { type: String, enum: ALL_TIERS.map((tier) => tier.id), required: true },
  amount: { type: Number, required: true, min: 1 },
  noel: { type: Boolean, default: false },
  wish: String,
  credited: { type: Boolean, default: false },
  balanceAfter: Number,
  // Mỗi người tối đa một cảm xúc cho một hộp (bấm lại cùng emoji = gỡ).
  reactions: {
    type: [{
      _id: false,
      userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
      displayName: String,
      emoji: { type: String, required: true },
    }],
    default: [],
  },
}, { timestamps: true, versionKey: false })

schema.index({ userId: 1, dayKey: 1 }, { unique: true })
schema.index({ createdAt: -1 })
module.exports = mongoose.model('ChristmasGift', schema)
