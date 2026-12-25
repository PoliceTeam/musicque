const { recentActivity } = require('../utils/activityEmitter')

/** Hoạt động gần đây của phòng, cùng nội dung đã phát công khai qua socket `activity_event`. */
const getRecent = (req, res) => {
  res.json({ events: recentActivity() })
}

module.exports = { getRecent }
