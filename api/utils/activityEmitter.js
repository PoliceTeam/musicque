// Giữ các sự kiện gần nhất trong RAM để người vừa mở trang vẫn thấy phòng đang làm gì (GET /api/activity/recent).
// Khởi động lại server là mất, chấp nhận được: đây là dòng thời sự, không phải lịch sử.
const MAX_RECENT = 50;
let recent = [];

const remember = (event) => {
  if (event.type === 'lookback_unshared') {
    recent = recent.filter((item) => String(item.share?.id) !== String(event.shareId));
    return;
  }
  recent = [event, ...recent.filter((item) => item.id !== event.id)].slice(0, MAX_RECENT);
};

const emitActivity = (io, payload) => {
  const event = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
    timestamp: new Date().toISOString(),
    ...payload,
  };
  remember(event);
  if (io) io.emit('activity_event', event);
};

/** Mới nhất đứng đầu. */
const recentActivity = () => recent;

module.exports = { emitActivity, recentActivity, MAX_RECENT };
