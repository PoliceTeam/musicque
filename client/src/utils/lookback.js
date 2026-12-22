// Hàm thuần cho story Lookback cuối năm (có test ở lookback.test.js).

export const DAY_LABELS = ['Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy', 'Chủ Nhật'];
export const DAY_SHORT = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];

const DEFAULT_DURATION_MS = 7000;
const CARD_DURATION_MS = {
  intro: 8000,
  top_songs: 10000,
  heatmap: 9000,
  dedication: 15000,
  economy: 9000,
  hall_of_fame: 10000,
  outro: 9000,
  me_numbers: 8000,
  me_anthem: 8000,
  me_dedication: 15000,
  me_soulmate: 8000,
  me_pc: 10000,
  me_archetype: 12000,
};

export const cardDuration = (key) => CARD_DURATION_MS[key] || DEFAULT_DURATION_MS;

// Banner Lookback chỉ hiện từ 1/12 tới hết tháng 1 năm sau.
export const isLookbackSeason = (now = new Date()) => {
  const month = now.getMonth();
  return month === 11 || month === 0;
};

export const lookbackYearOf = (now = new Date()) =>
  now.getMonth() === 0 ? now.getFullYear() - 1 : now.getFullYear();

export const SHAREABLE_KEYS = new Set([
  'me_numbers',
  'me_anthem',
  'me_dedication',
  'me_soulmate',
  'me_pc',
  'me_archetype',
]);

export const STORY_BUBBLES = {
  intro: { icon: '✨', label: 'Toàn cảnh' },
  top_songs: { icon: '💿', label: 'Bài của năm' },
  heatmap: { icon: '🔥', label: 'Giờ cao điểm' },
  dedication: { icon: '💌', label: 'Lời nhắn' },
  economy: { icon: '🪙', label: 'Polite Coin' },
  hall_of_fame: { icon: '🏆', label: 'Bảng vàng' },
  outro: { icon: '🫶', label: 'Cảm ơn' },
};

export const ARCHETYPE_VISUALS = {
  dj: { icon: '🎧', from: '#7358ff', to: '#1db954' },
  hitmaker: { icon: '🎯', from: '#ff4d6d', to: '#ffb703' },
  poet: { icon: '🪶', from: '#f72585', to: '#7209b7' },
  shark: { icon: '🦈', from: '#0d73ec', to: '#00f5d4' },
  patron: { icon: '💸', from: '#f59b23', to: '#e8115b' },
  chatter: { icon: '📢', from: '#ff6b35', to: '#f7c548' },
  angel: { icon: '😇', from: '#7dd3fc', to: '#f0abfc' },
  critic: { icon: '🧐', from: '#334155', to: '#e22134' },
  listener: { icon: '🌙', from: '#1e3a8a', to: '#7358ff' },
};

export const youtubeThumb = (youtubeId, quality = 'hqdefault') =>
  youtubeId ? `https://i.ytimg.com/vi/${youtubeId}/${quality}.jpg` : null;

export const formatNumber = (value) => Number(value || 0).toLocaleString('vi-VN');

export const formatCompact = (value) => {
  const number = Number(value || 0);
  if (Math.abs(number) >= 1e6) return `${(number / 1e6).toFixed(1).replace('.', ',')}tr`;
  if (Math.abs(number) >= 1e4) return `${Math.round(number / 1e3)}k`;
  return formatNumber(number);
};

export const formatDayMonth = (value) => {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return `${date.getDate()}/${date.getMonth() + 1}`;
};

export const hourRange = (hour) => `${hour}h–${(hour + 1) % 24}h`;

// Mức màu 0..4 cho ô heatmap; ô có dữ liệu luôn ≥ 1 để không bị lẫn với ô trống.
export const heatLevel = (count, max) => {
  if (!count || !max) return 0;
  return Math.min(4, Math.max(1, Math.ceil((count / max) * 4)));
};

export const peakMood = (hour) => {
  if (hour < 6) return 'Cú đêm thứ thiệt 🦉';
  if (hour < 11) return 'Khởi động ngày mới bằng nhạc ☕';
  if (hour < 14) return 'Giờ trưa là giờ của giai điệu 🍜';
  if (hour < 18) return 'Buổi chiều cần chút năng lượng ⚡';
  return 'Tăng ca cũng phải có nhạc 🌃';
};

/**
 * Đường SVG cho biểu đồ số dư: trả về path đường, path vùng tô và toạ độ đỉnh/đáy.
 */
export const sparkline = (points, width, height, pad = 8) => {
  const values = (points || []).map((point) => Number(point.balance) || 0);
  if (values.length === 0) return { line: '', area: '', coords: [], high: null, low: null };

  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const stepX = values.length > 1 ? (width - pad * 2) / (values.length - 1) : 0;
  const coords = values.map((value, index) => ({
    x: +(pad + index * stepX).toFixed(2),
    y: +(height - pad - ((value - min) / span) * (height - pad * 2)).toFixed(2),
    value,
  }));

  const line = coords.map((point, index) => `${index ? 'L' : 'M'}${point.x},${point.y}`).join(' ');
  const last = coords[coords.length - 1];
  const area = `${line} L${last.x},${height} L${coords[0].x},${height} Z`;
  const high = coords.reduce((best, point) => (point.value > best.value ? point : best), coords[0]);
  const low = coords.reduce((best, point) => (point.value < best.value ? point : best), coords[0]);
  return { line, area, coords, high, low };
};

// Vị trí avatar xếp theo vòng xoắn ốc (golden angle) cho thẻ kết.
// `core` là bán kính chừa trống ở giữa để avatar không chui dưới số người.
export const spiralPositions = (count, radius = 46, core = 20) => {
  const golden = Math.PI * (3 - Math.sqrt(5));
  return Array.from({ length: count }, (_, index) => {
    const r = Math.sqrt(core ** 2 + ((index + 0.5) / Math.max(count, 1)) * (radius ** 2 - core ** 2));
    const theta = index * golden;
    return { x: +(50 + r * Math.cos(theta)).toFixed(2), y: +(50 + r * Math.sin(theta)).toFixed(2) };
  });
};
