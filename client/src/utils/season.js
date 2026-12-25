// Mùa lễ: tự bật theo ngày lịch trên máy người dùng.
// christmas: 1–26/12 · newyear: 27/12–4/1 · tet: 5/1 tới hết mùng 3 Tết · ngoài khoảng đó: null.
export const SEASONS = ['christmas', 'newyear', 'tet'];
export const SEASON_PREVIEW_KEY = 'musicque_season_preview';
export const SEASON_SNOW_KEY = 'musicque_season_snow';

// Hộp quà Giáng sinh — khớp mùa christmas trong api/utils/christmasGift.js.
export const GIFT_SEASON = { month: 12, startDay: 18, endDay: 26 };

// Mùng 1 Tết theo giờ VN (thuật toán Hồ Ngọc Đức) — khớp TET_DATES trong api/utils/christmasGift.js.
// Đừng thay bằng Intl lịch 'chinese': ICU trả sai 2027. Hết bảng thì mùa Tết tự tắt, nhớ bổ sung năm mới.
export const TET_DATES = {
  2027: '2027-02-06',
  2028: '2028-01-26',
  2029: '2029-02-13',
  2030: '2030-02-02',
  2031: '2031-01-23',
  2032: '2032-02-11',
  2033: '2033-01-31',
  2034: '2034-02-19',
  2035: '2035-02-08',
  2036: '2036-01-28',
};

const CAN = ['Giáp', 'Ất', 'Bính', 'Đinh', 'Mậu', 'Kỷ', 'Canh', 'Tân', 'Nhâm', 'Quý'];
const CHI = ['Tý', 'Sửu', 'Dần', 'Mão', 'Thìn', 'Tỵ', 'Ngọ', 'Mùi', 'Thân', 'Dậu', 'Tuất', 'Hợi'];
const ANIMALS = ['Chuột', 'Trâu', 'Hổ', 'Mèo', 'Rồng', 'Rắn', 'Ngựa', 'Dê', 'Khỉ', 'Gà', 'Chó', 'Lợn'];

/** Tết của năm dương `year`: `date` là 0h mùng 1 (Date giờ máy). Năm ngoài bảng trả null. */
export const tetInfo = (year) => {
  const key = TET_DATES[year];
  if (!key) return null;
  const [y, month, day] = key.split('-').map(Number);
  return {
    date: new Date(y, month - 1, day),
    year,
    canChi: `${CAN[(year + 6) % 10]} ${CHI[(year + 8) % 12]}`,
    animal: ANIMALS[(year + 8) % 12],
  };
};

/** 0h mùng 4 — thời điểm mùa Tết kết thúc. */
const tetEnd = ({ date }) => new Date(date.getFullYear(), date.getMonth(), date.getDate() + 3);

export const getSeason = (date = new Date()) => {
  const month = date.getMonth() + 1;
  const day = date.getDate();
  if (month === 12 && day <= 26) return 'christmas';
  if ((month === 12 && day >= 27) || (month === 1 && day <= 4)) return 'newyear';
  const tet = tetInfo(date.getFullYear());
  if (tet && date < tetEnd(tet)) return 'tet';
  return null;
};

/** DEV: `?season=christmas|newyear|tet|off` để xem trước, lưu lại tới khi đổi; `?season=auto` xoá. */
export const resolveSeason = (date = new Date(), { dev = false, search = '', storage = null } = {}) => {
  if (dev && storage) {
    const param = new URLSearchParams(search).get('season');
    if (param === 'auto') storage.removeItem(SEASON_PREVIEW_KEY);
    else if (param === 'off' || SEASONS.includes(param)) storage.setItem(SEASON_PREVIEW_KEY, param);
    const preview = storage.getItem(SEASON_PREVIEW_KEY);
    if (preview === 'off') return null;
    if (SEASONS.includes(preview)) return preview;
  }
  return getSeason(date);
};

const at = (year, monthIndex, day) => new Date(year, monthIndex, day, 0, 0, 0, 0).getTime();

/**
 * Mốc đếm ngược của mùa hiện tại; `phase` = 'countdown' | 'celebrate'.
 * 'tet' trả kèm `canChi`, `animal` và luôn lấy cái Tết chưa qua mùng 3 gần nhất, nên xem trước lúc nào cũng được.
 */
export const getSeasonMoment = (season, date = new Date()) => {
  const now = date.getTime();
  const year = date.getFullYear();
  if (season === 'christmas') {
    const target = at(year, 11, 24) + 19 * 3600 * 1000; // 19:00 đêm 24/12 — giờ đi lễ, ăn tối Noel
    return { target, phase: now < target ? 'countdown' : 'celebrate', year };
  }
  if (season === 'newyear') {
    const newYear = date.getMonth() === 11 ? year + 1 : year;
    const target = at(newYear, 0, 1);
    return { target, phase: now < target ? 'countdown' : 'celebrate', year: newYear };
  }
  if (season === 'tet') {
    const tet = [year, year + 1].map(tetInfo).find((info) => info && date < tetEnd(info));
    if (!tet) return null;
    const target = tet.date.getTime();
    return { target, phase: now < target ? 'countdown' : 'celebrate', year: tet.year, canChi: tet.canChi, animal: tet.animal };
  }
  return null;
};

export const splitDuration = (ms) => {
  const total = Math.max(0, Math.floor(ms / 1000));
  return {
    days: Math.floor(total / 86400),
    hours: Math.floor((total % 86400) / 3600),
    minutes: Math.floor((total % 3600) / 60),
    seconds: total % 60,
  };
};

export const pad2 = (value) => String(value).padStart(2, '0');

export const giftSeasonDays = (year) => {
  const days = [];
  for (let day = GIFT_SEASON.startDay; day <= GIFT_SEASON.endDay; day++) {
    days.push(`${year}-${pad2(GIFT_SEASON.month)}-${pad2(day)}`);
  }
  return days;
};

/** Màu tuyết (Tết: cánh mai vàng, đào hồng) theo mùa + giao diện — màu nhạt trên nền sáng sẽ vô hình. */
export const snowPalette = (season, isDark) => {
  if (season === 'christmas') return isDark ? ['#ffffff', '#e3f0ff', '#c7ddf7'] : ['#8fb8e6', '#a9c7e8', '#c0d6ef', '#e8443a'];
  if (season === 'newyear') return ['#f5c13d', '#ffd978', '#e8443a', isDark ? '#ffffff' : '#8fb8e6'];
  if (season === 'tet') return isDark ? ['#ffd54a', '#ffe58a', '#ff9fb8', '#ffc4d3'] : ['#f2b705', '#f7ca3e', '#ef6f93', '#f59ab5'];
  return ['#4285F4', '#EA4335', '#FBBC04', '#34A853', '#FFFFFF'];
};

// Tắt tuyết chỉ có hiệu lực trong tab hiện tại (sessionStorage): mỗi lần mở trang mới
// trong mùa Giáng sinh (tuyết) hay Tết (hoa rơi) hiệu ứng lại bật.
const safeSession = () => {
  try {
    return typeof window !== 'undefined' && window.sessionStorage?.getItem ? window.sessionStorage : null;
  } catch {
    return null;
  }
};

export const readSnowPref = () => safeSession()?.getItem(SEASON_SNOW_KEY) ?? null;
export const writeSnowPref = (on) => safeSession()?.setItem(SEASON_SNOW_KEY, on ? 'on' : 'off');

/** Giáng sinh (tuyết) và Tết (hoa mai, hoa đào): bật sẵn, trừ khi vừa tắt trong tab này. Lúc khác tắt như cũ. */
export const defaultSnowOn = (season, sessionPref) =>
  (season === 'christmas' || season === 'tet') && sessionPref !== 'off';
