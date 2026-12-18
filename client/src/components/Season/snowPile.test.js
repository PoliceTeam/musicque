import { describe, expect, it } from 'vitest';
import { COL, createSurface, deposit, heightAt, settle } from './snowPile';

describe('snowPile', () => {
  const surface = () => createSurface({ left: 100, top: 50, width: 200 }, 8);

  it('đổ tuyết lên đúng cột, lan sang hai bên và bỏ qua ngoài mép', () => {
    const s = surface();
    expect(deposit(s, 200, 2)).toBe(true);
    const col = Math.floor(100 / COL);
    expect(s.heights[col]).toBeCloseTo(2);
    expect(s.heights[col + 1]).toBeCloseTo(1.2);
    expect(deposit(s, 99, 2)).toBe(false);
    expect(deposit(s, 300, 2)).toBe(false);
    expect(heightAt(s, 200)).toBeCloseTo(2);
    expect(heightAt(s, 50)).toBe(0);
  });

  it('không vượt trần, mép mỏng hơn giữa', () => {
    const s = surface();
    for (let i = 0; i < 100; i++) {
      deposit(s, 200, 3);
      deposit(s, 101, 3);
    }
    expect(Math.max(...s.heights)).toBeLessThanOrEqual(8);
    expect(s.heights[0]).toBeLessThan(s.heights[25]);
  });

  it('tan dần về 0 và san phẳng chỗ dốc', () => {
    const s = surface();
    s.heights[10] = 8;
    settle(s, 0);
    expect(s.heights[10]).toBeLessThan(8);
    expect(s.heights[9]).toBeGreaterThan(0);
    for (let i = 0; i < 2000; i++) settle(s, 0.01);
    expect(Math.max(...s.heights)).toBe(0);
  });
});
