// Mùa lễ cuối năm: tự bật theo ngày lịch trên máy người dùng.
// christmas: 1–26/12 · newyear: 27/12–4/1 · ngoài khoảng đó: null.
export const SEASONS = ['christmas', 'newyear'];
export const SEASON_PREVIEW_KEY = 'musicque_season_preview';
export const SEASON_SNOW_KEY = 'musicque_season_snow';

// Hộp quà Giáng sinh — khớp SEASON trong api/utils/christmasGift.js.
export const GIFT_SEASON = { month: 12, startDay: 18, endDay: 26 };

export const getSeason = (date = new Date()) => {
  const month = date.getMonth() + 1;
  const day = date.getDate();
  if (month === 12 && day <= 26) return 'christmas';
  if ((month === 12 && day >= 27) || (month === 1 && day <= 4)) return 'newyear';
  return null;
};

/** DEV: `?season=christmas|newyear|off` để xem trước, lưu lại tới khi đổi; `?season=auto` xoá. */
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

/** Mốc đếm ngược của mùa hiện tại; `phase` = 'countdown' | 'celebrate'. */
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

/** Màu tuyết theo mùa + giao diện — tuyết trắng trên nền sáng sẽ vô hình. */
export const snowPalette = (season, isDark) => {
  if (season === 'christmas') return isDark ? ['#ffffff', '#e3f0ff', '#c7ddf7'] : ['#8fb8e6', '#a9c7e8', '#c0d6ef', '#e8443a'];
  if (season === 'newyear') return ['#f5c13d', '#ffd978', '#e8443a', isDark ? '#ffffff' : '#8fb8e6'];
  return ['#4285F4', '#EA4335', '#FBBC04', '#34A853', '#FFFFFF'];
};

// Tắt tuyết chỉ có hiệu lực trong tab hiện tại (sessionStorage): mỗi lần mở trang mới
// trong mùa Giáng sinh tuyết lại bật, tới hết 26/12.
const safeSession = () => {
  try {
    return typeof window !== 'undefined' && window.sessionStorage?.getItem ? window.sessionStorage : null;
  } catch {
    return null;
  }
};

export const readSnowPref = () => safeSession()?.getItem(SEASON_SNOW_KEY) ?? null;
export const writeSnowPref = (on) => safeSession()?.setItem(SEASON_SNOW_KEY, on ? 'on' : 'off');

/** Mùa Giáng sinh (tới hết 26/12): tuyết bật sẵn, trừ khi vừa tắt trong tab này. Ngoài mùa tắt như cũ. */
export const defaultSnowOn = (season, sessionPref) => season === 'christmas' && sessionPref !== 'off';
