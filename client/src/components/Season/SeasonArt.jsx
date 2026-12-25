import React from 'react';
import { MaiFlower } from './TetScene';

/** Hộp quà phẳng; nắp + nơ là một nhóm riêng để bật lên khi rê chuột hoặc đang mở. */
export const GiftBox = () => (
  <svg className="xmas-box" viewBox="0 0 96 96" aria-hidden="true">
    <rect x="13" y="44" width="70" height="46" rx="7" fill="#f5c13d" />
    <rect x="41" y="44" width="14" height="46" fill="#fff" />
    <g className="xmas-box__lid">
      <g fill="none" stroke="#fff" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M48 28 C28 28 24 8 37 8 C46 8 48 20 48 28 Z" />
        <path d="M48 28 C68 28 72 8 59 8 C50 8 48 20 48 28 Z" />
      </g>
      <rect x="6" y="28" width="84" height="20" rx="7" fill="#ffd76b" />
      <rect x="41" y="28" width="14" height="20" fill="#fff" />
    </g>
  </svg>
);

/** Bao lì xì vàng dập hoa mai đỏ; nắp là nhóm riêng, bật lên cùng nhịp với nắp hộp quà. */
export const LixiArt = () => (
  <svg className="xmas-box" viewBox="0 0 96 96" aria-hidden="true">
    <rect x="20" y="10" width="56" height="80" rx="8" fill="#f5c13d" />
    <g fill="none" stroke="#d9971b" strokeWidth="3" strokeLinecap="round">
      <path d="M29 82 H67 M29 74 A8 8 0 0 0 37 82 M67 74 A8 8 0 0 1 59 82" />
    </g>
    <MaiFlower x={48} y={58} r={15} rotate={8} petal="#d6332a" line="#a51d18" core="#ffe39a" />
    <g className="xmas-box__lid">
      <path d="M20 18 A8 8 0 0 1 28 10 H68 A8 8 0 0 1 76 18 V26 L48 42 L20 26 Z" fill="#ffd76b" />
      <circle cx="48" cy="36" r="6" fill="#d6332a" />
    </g>
  </svg>
);

/** Cây thông ghép từ ba khuỷu của dấu hiệu Politetech xoay 45°, chấm tròn làm ngôi sao. */
export const PoliteTree = () => (
  <svg className="xmas-tree" viewBox="0 0 120 150" aria-hidden="true">
    <g fill="none" stroke="currentColor" strokeWidth="17" strokeLinecap="round" strokeLinejoin="round">
      <path d="M36 62 L60 38 L84 62" />
      <path d="M24 96 L60 60 L96 96" />
      <path d="M12 130 L60 82 L108 130" />
      <path d="M60 116 V142" />
    </g>
    <circle className="xmas-tree__star" cx="60" cy="14" r="9" />
  </svg>
);

/** Pháo hoa cùng nét bút với cây thông: tám tia, đầu tia là chấm. */
export const PoliteBurst = () => (
  <svg className="newyear__burst" viewBox="0 0 160 160" aria-hidden="true">
    {Array.from({ length: 8 }, (_, i) => (
      <g key={i} transform={`rotate(${i * 45} 80 80)`}>
        <path d="M80 54 V34" stroke="currentColor" strokeWidth="13" strokeLinecap="round" />
        <circle cx="80" cy="12" r="6.5" fill="currentColor" />
      </g>
    ))}
  </svg>
);
