import { describe, expect, it } from 'vitest';
import {
  cardDuration,
  formatCompact,
  heatLevel,
  isLookbackSeason,
  lookbackYearOf,
  sparkline,
  spiralPositions,
} from './lookback';

describe('lookback utils', () => {
  it('chỉ hiện trong tháng 12 và tháng 1', () => {
    expect(isLookbackSeason(new Date(2026, 11, 22))).toBe(true);
    expect(isLookbackSeason(new Date(2027, 0, 15))).toBe(true);
    expect(isLookbackSeason(new Date(2026, 10, 30))).toBe(false);
    expect(lookbackYearOf(new Date(2027, 0, 15))).toBe(2026);
  });

  it('thời lượng thẻ có mặc định', () => {
    expect(cardDuration('dedication')).toBe(15000);
    expect(cardDuration('unknown')).toBe(7000);
  });

  it('heatLevel: ô có dữ liệu luôn ≥ 1, ô đỉnh = 4', () => {
    expect(heatLevel(0, 10)).toBe(0);
    expect(heatLevel(1, 100)).toBe(1);
    expect(heatLevel(100, 100)).toBe(4);
  });

  it('sparkline đặt đỉnh trên cùng và đáy dưới cùng', () => {
    const result = sparkline([{ balance: 10 }, { balance: 50 }, { balance: 0 }], 100, 50, 0);
    expect(result.line).toBe('M0,40 L50,0 L100,50');
    expect(result.high).toMatchObject({ x: 50, y: 0, value: 50 });
    expect(result.low).toMatchObject({ x: 100, y: 50, value: 0 });
    expect(sparkline([], 100, 50).line).toBe('');
  });

  it('formatCompact rút gọn số lớn', () => {
    expect(formatCompact(12345)).toBe('12k');
    expect(formatCompact(2500000)).toBe('2,5tr');
  });

  it('spiralPositions nằm trong khung', () => {
    const positions = spiralPositions(40);
    expect(positions).toHaveLength(40);
    positions.forEach(({ x, y }) => {
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThanOrEqual(100);
      expect(y).toBeGreaterThanOrEqual(0);
      expect(y).toBeLessThanOrEqual(100);
    });
  });
});
