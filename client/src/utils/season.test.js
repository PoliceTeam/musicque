import { describe, expect, it } from 'vitest';
import {
  defaultSnowOn, getSeason, getSeasonMoment, giftSeasonDays, resolveSeason, SEASON_PREVIEW_KEY, snowPalette,
  splitDuration, tetInfo,
} from './season';

const d = (y, m, day, h = 12) => new Date(y, m - 1, day, h);

const memoryStorage = () => {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
  };
};

describe('getSeason', () => {
  it('Giáng sinh 1–26/12, Năm mới 27/12–4/1, Tết 5/1 tới hết mùng 3, còn lại tắt', () => {
    expect(getSeason(d(2026, 11, 30, 23))).toBe(null);
    expect(getSeason(new Date(2026, 11, 1, 0, 0))).toBe('christmas');
    expect(getSeason(new Date(2026, 11, 26, 23, 59))).toBe('christmas');
    expect(getSeason(new Date(2026, 11, 27, 0, 0))).toBe('newyear');
    expect(getSeason(d(2027, 1, 1))).toBe('newyear');
    expect(getSeason(new Date(2027, 0, 4, 23, 59))).toBe('newyear');
    expect(getSeason(new Date(2027, 0, 5, 0, 0))).toBe('tet');
    expect(getSeason(new Date(2027, 1, 8, 23, 59, 59))).toBe('tet');
    expect(getSeason(new Date(2027, 1, 9, 0, 0))).toBe(null);
    // Mùng 1 Tết 2033 là 31/1 nên mùng 3 rơi sang tháng 2.
    expect(getSeason(new Date(2033, 1, 2, 23, 59))).toBe('tet');
    expect(getSeason(new Date(2033, 1, 3, 0, 0))).toBe(null);
  });
});

describe('resolveSeason', () => {
  it('chỉ DEV mới cho xem trước; ?season=auto quay về theo ngày', () => {
    const storage = memoryStorage();
    const date = d(2026, 6, 1);
    expect(resolveSeason(date, { dev: false, search: '?season=newyear', storage })).toBe(null);
    expect(resolveSeason(date, { dev: true, search: '?season=newyear', storage })).toBe('newyear');
    expect(storage.getItem(SEASON_PREVIEW_KEY)).toBe('newyear');
    expect(resolveSeason(date, { dev: true, search: '', storage })).toBe('newyear');
    expect(resolveSeason(date, { dev: true, search: '?season=tet', storage })).toBe('tet');
    expect(resolveSeason(d(2026, 12, 20), { dev: true, search: '?season=off', storage })).toBe(null);
    expect(resolveSeason(d(2026, 12, 20), { dev: true, search: '?season=auto', storage })).toBe('christmas');
  });
});

describe('getSeasonMoment', () => {
  it('Giáng sinh đếm tới 19:00 ngày 24/12', () => {
    const before = getSeasonMoment('christmas', new Date(2026, 11, 24, 18, 59, 59));
    expect(before.phase).toBe('countdown');
    expect(before.target).toBe(new Date(2026, 11, 24, 19).getTime());
    expect(getSeasonMoment('christmas', new Date(2026, 11, 24, 19)).phase).toBe('celebrate');
  });

  it('Năm mới đếm tới 0h 1/1 năm sau, sang tháng 1 thì ăn mừng', () => {
    const dec = getSeasonMoment('newyear', d(2026, 12, 31, 23));
    expect(dec).toMatchObject({ phase: 'countdown', year: 2027 });
    expect(dec.target).toBe(new Date(2027, 0, 1).getTime());
    expect(getSeasonMoment('newyear', d(2027, 1, 2))).toMatchObject({ phase: 'celebrate', year: 2027 });
  });

  it('Tết đếm tới 0h mùng 1, xem trước từ tháng 12 vẫn ra Tết sắp tới', () => {
    const target = new Date(2027, 1, 6).getTime();
    expect(getSeasonMoment('tet', d(2026, 12, 25)))
      .toEqual({ target, phase: 'countdown', year: 2027, canChi: 'Đinh Mùi', animal: 'Dê' });
    expect(getSeasonMoment('tet', new Date(2027, 1, 5, 23, 59, 59)).phase).toBe('countdown');
    expect(getSeasonMoment('tet', new Date(2027, 1, 6, 0, 0))).toMatchObject({ target, phase: 'celebrate' });
    expect(getSeasonMoment('tet', new Date(2027, 1, 8, 23))).toMatchObject({ target, phase: 'celebrate' });
    expect(getSeasonMoment('tet', new Date(2027, 1, 9))).toMatchObject({ phase: 'countdown', year: 2028 });
  });
});

it('tetInfo tính can chi theo công thức, năm ngoài bảng trả null', () => {
  expect(tetInfo(2027)).toEqual({ date: new Date(2027, 1, 6), year: 2027, canChi: 'Đinh Mùi', animal: 'Dê' });
  expect([2028, 2029, 2032, 2036].map((year) => tetInfo(year).canChi)).toEqual(['Mậu Thân', 'Kỷ Dậu', 'Nhâm Tý', 'Bính Thìn']);
  expect(tetInfo(2032).animal).toBe('Chuột');
  expect(tetInfo(2050)).toBe(null);
});

it('splitDuration không âm', () => {
  expect(splitDuration(90061000)).toEqual({ days: 1, hours: 1, minutes: 1, seconds: 1 });
  expect(splitDuration(-5)).toEqual({ days: 0, hours: 0, minutes: 0, seconds: 0 });
});

it('giftSeasonDays khớp 18–26/12 của server', () => {
  expect(giftSeasonDays(2026)).toHaveLength(9);
  expect(giftSeasonDays(2026)[0]).toBe('2026-12-18');
  expect(giftSeasonDays(2026)[8]).toBe('2026-12-26');
});

it('tuyết (Giáng sinh) và hoa rơi (Tết) bật sẵn, tôn trọng lựa chọn đã lưu', () => {
  expect(defaultSnowOn('christmas', null)).toBe(true);
  expect(defaultSnowOn('christmas', 'off')).toBe(false);
  expect(defaultSnowOn('christmas', 'on')).toBe(true);
  expect(defaultSnowOn('newyear', null)).toBe(false);
  expect(defaultSnowOn('tet', null)).toBe(true);
  expect(defaultSnowOn('tet', 'off')).toBe(false);
  expect(defaultSnowOn(null, 'on')).toBe(false);
  expect(snowPalette('tet', true)).not.toEqual(snowPalette('tet', false));
});
