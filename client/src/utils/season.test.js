import { describe, expect, it } from 'vitest';
import {
  defaultSnowOn, getSeason, getSeasonMoment, giftSeasonDays, resolveSeason, SEASON_PREVIEW_KEY, splitDuration,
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
  it('Giáng sinh 1–26/12, Năm mới 27/12–4/1, còn lại tắt', () => {
    expect(getSeason(d(2026, 11, 30, 23))).toBe(null);
    expect(getSeason(new Date(2026, 11, 1, 0, 0))).toBe('christmas');
    expect(getSeason(new Date(2026, 11, 26, 23, 59))).toBe('christmas');
    expect(getSeason(new Date(2026, 11, 27, 0, 0))).toBe('newyear');
    expect(getSeason(d(2027, 1, 1))).toBe('newyear');
    expect(getSeason(new Date(2027, 0, 4, 23, 59))).toBe('newyear');
    expect(getSeason(d(2027, 1, 5))).toBe(null);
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

it('tuyết bật sẵn mùa Giáng sinh, tôn trọng lựa chọn đã lưu', () => {
  expect(defaultSnowOn('christmas', null)).toBe(true);
  expect(defaultSnowOn('christmas', 'off')).toBe(false);
  expect(defaultSnowOn('christmas', 'on')).toBe(true);
  expect(defaultSnowOn('newyear', null)).toBe(false);
  expect(defaultSnowOn(null, 'on')).toBe(false);
});
