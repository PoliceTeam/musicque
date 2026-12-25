import React from 'react';
import './lookback.css';

// Chữ số vẽ bằng nét của logo Politetech: đầu tròn, dày đều.
const DIGITS = {
  0: 'M30 12 A20 20 0 0 1 50 32 V68 A20 20 0 0 1 10 68 V32 A20 20 0 0 1 30 12 Z',
  1: 'M14 28 L34 12 V88',
  2: 'M10 32 A20 20 0 0 1 50 32 C50 54 10 62 10 88 H50',
  3: 'M12 22 A19 18 0 1 1 28 47 A20 20 0 1 1 10 72',
  4: 'M40 88 V12 L8 64 H52',
  5: 'M48 12 H15 V44 C26 36 50 40 50 64 C50 92 18 94 10 76',
  6: 'M44 14 C22 20 10 42 10 66 A20 20 0 1 0 50 66 A20 20 0 1 0 10 66',
  7: 'M10 12 H50 L26 88',
  8: 'M30 48 A18 18 0 1 1 30.1 48 A20 20 0 1 1 29.9 48',
  9: 'M16 86 C38 80 50 58 50 34 A20 20 0 1 0 10 34 A20 20 0 1 0 50 34',
};
const COLORS = ['var(--pt-blue)', 'var(--pt-red)', 'var(--pt-yellow)', 'var(--pt-green)'];

/** Mỗi số một màu Politetech; truyền color khi nền trùng một trong bốn màu đó. */
const YearMark = ({ year, color }) => (
  <svg className="year-mark" viewBox={`0 0 ${String(year).length * 70 - 10} 100`} aria-hidden="true">
    {[...String(year)].map((digit, index) => (
      <g key={index} transform={`translate(${index * 70} 0)`} style={{ color: color || COLORS[index % 4] }}>
        <path d={DIGITS[digit]} fill="none" stroke="currentColor" strokeWidth="18" strokeLinecap="round" strokeLinejoin="round" />
      </g>
    ))}
  </svg>
);

export default YearMark;
