import { describe, expect, it } from 'vitest';
import { petalCount, stepPetal, stepWind } from './petalEngine';

const petal = (over = {}) => ({
  x: 100, y: 0, z: 1, fall: 1, glide: 0.8, sway: 0, swaySpeed: 0.02, rot: 0, spin: 0.01, flip: 0, flipSpeed: 0.03, ...over,
});

describe('petalEngine', () => {
  it('giữ mật độ thưa ở mọi cỡ màn hình', () => {
    expect(petalCount(1440, 900)).toBeLessThanOrEqual(24);
    expect(petalCount(400, 300)).toBe(10);
    expect(petalCount(3840, 2160)).toBe(32);
  });

  it('cánh luôn rơi xuống, nằm ngang rơi chậm hơn nghiêng dọc', () => {
    const flat = stepPetal(petal({ flipSpeed: 0 }), 0, 1);
    const edge = stepPetal(petal({ flip: Math.PI / 2, flipSpeed: 0 }), 0, 1);
    expect(flat.y).toBeGreaterThan(0);
    expect(edge.y).toBeGreaterThan(flat.y);
  });

  it('không có gió thì cánh lắc quanh chỗ cũ, có gió thì trôi theo gió', () => {
    const calm = petal();
    const windy = petal();
    for (let i = 0; i < 1200; i++) {
      stepPetal(calm, 0, 1);
      stepPetal(windy, 1, 1);
    }
    expect(Math.abs(calm.x - 100)).toBeLessThan(120);
    expect(windy.x - calm.x).toBeGreaterThan(1000);
  });

  it('đợt gió mạnh lên từ từ rồi tắt về mức nền', () => {
    const wind = { value: 0, target: 0.3, gust: 2.4 };
    stepWind(wind, 1);
    expect(wind.value).toBeLessThan(0.1);
    let peak = 0;
    for (let i = 0; i < 1500; i++) peak = Math.max(peak, stepWind(wind, 1).value);
    expect(peak).toBeGreaterThan(0.8);
    expect(wind.value).toBeCloseTo(0.3, 1);
  });
});
