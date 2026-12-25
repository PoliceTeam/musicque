import React from 'react';
import './tet.css';

const PETAL = 'M0 -1.5 C-1.6 -3.6 -6.2 -6.2 -6.8 -10.6 C-6.9 -15.9 6.9 -15.9 6.8 -10.6 C6.2 -6.2 1.6 -3.6 0 -1.5Z';
const FIFTHS = [0, 72, 144, 216, 288];

/** Bông mai năm cánh, `r` là bán kính. `petal`, `line`, `core` đổi được để dập nổi trên giấy lì xì. */
export const MaiFlower = ({ x = 0, y = 0, r = 15, rotate = 0, petal = '#f5c13d', line = '#d99a1c', core = '#b9431f' }) => (
  <g transform={`translate(${x} ${y}) rotate(${rotate}) scale(${r / 15})`}>
    {FIFTHS.map((turn) => (
      <path key={turn} d={PETAL} transform={`rotate(${turn})`} fill={petal} stroke={line} strokeWidth="0.9" />
    ))}
    <g stroke={core} strokeWidth="0.9" strokeLinecap="round" fill={core}>
      {FIFTHS.map((turn) => (
        <g key={turn} transform={`rotate(${turn + 36})`}>
          <path d="M0 0V-6" />
          <circle cy="-6.4" r="0.9" />
        </g>
      ))}
      <circle r="2.3" stroke="none" />
    </g>
  </g>
);

const BRANCH_FLOWERS = [
  [66, 30, 17, 10], [104, 62, 14, 40], [40, 74, 15, -12], [150, 52, 16, 22], [128, 98, 13, 0],
  [184, 84, 12, 30], [76, 118, 13, 50], [22, 112, 11, 8],
];
const BRANCH_BUDS = [[206, 62], [216, 98], [160, 122], [96, 146], [30, 144], [172, 30], [112, 24]];

/**
 * Cành mai mọc từ góc trên trái; lật ngang bằng CSS cho góc phải.
 * `bloom` = false: còn nụ là chính, chỉ vài bông nở sớm.
 */
export const MaiBranch = ({ className = '', bloom = true, wood = '#4a1a12' }) => (
  <svg className={className} viewBox="0 0 230 160" aria-hidden="true">
    <g fill="none" stroke={wood} strokeLinecap="round" strokeLinejoin="round">
      <path d="M-12 -8 C24 14 52 34 86 48 S150 62 184 82" strokeWidth="9" />
      <path d="M150 68 C176 66 192 64 206 62 M184 82 C196 88 206 92 216 98" strokeWidth="4.5" />
      <path d="M52 32 C50 62 58 92 76 118 S88 134 96 146" strokeWidth="6" />
      <path d="M52 56 C42 76 32 96 22 112 S26 132 30 144" strokeWidth="4" />
      <path d="M104 54 C116 72 122 84 128 98 S148 114 160 122" strokeWidth="4.5" />
      <path d="M76 42 C88 34 100 28 112 24 M136 62 C148 50 160 40 172 30" strokeWidth="4" />
    </g>
    {(bloom ? BRANCH_BUDS : [...BRANCH_BUDS, ...BRANCH_FLOWERS.filter((_, i) => i % 3 !== 0)]).map(([x, y]) => (
      <circle key={`${x}-${y}`} cx={x} cy={y} r="4.6" fill="#f5c13d" stroke="#8a9a35" strokeWidth="1.8" />
    ))}
    {BRANCH_FLOWERS.filter((_, i) => bloom || i % 3 === 0).map(([x, y, r, rotate]) => (
      <MaiFlower key={`${x}-${y}`} x={x} y={y} r={r} rotate={rotate} />
    ))}
  </svg>
);

const Lantern = ({ className }) => (
  <svg className={`tet-lantern ${className}`} viewBox="0 0 48 108" aria-hidden="true">
    <path d="M24 0V26" stroke="#ffd76b" strokeWidth="1.6" />
    <rect x="15" y="24" width="18" height="6" rx="2.5" fill="#ffd76b" />
    <rect x="3" y="29" width="42" height="38" rx="17" fill="#f5c13d" />
    <path d="M24 29V67 M15 30C9 38 9 58 15 66 M33 30C39 38 39 58 33 66" fill="none" stroke="#d9971b" strokeWidth="1.8" />
    <rect x="15" y="66" width="18" height="6" rx="2.5" fill="#ffd76b" />
    <path d="M24 72V80 M19 80V98 M24 80V104 M29 80V98" stroke="#ffd76b" strokeWidth="2.4" strokeLinecap="round" />
    <circle cx="24" cy="79" r="3.4" fill="#e8443a" />
  </svg>
);

/** Dê con đeo khăn, tai cụp, sừng mới nhú. */
const Goat = () => (
  <svg className="tet-goat" viewBox="0 0 128 116" aria-hidden="true">
    <g strokeLinecap="round" strokeLinejoin="round">
      {/* Chân sau rồi tới thân */}
      <path d="M62 84V106 M100 84V106" stroke="#dccbb0" strokeWidth="10" />
      <path d="M62 106V109 M100 106V109" stroke="#5a2a1c" strokeWidth="10" />
      <path d="M108 56C117 53 119 46 116 41" fill="none" stroke="#fff4e0" strokeWidth="9" />
      <rect x="42" y="47" width="70" height="45" rx="21" fill="#fff4e0" />
      <path d="M50 84V106 M88 84V106" stroke="#fff4e0" strokeWidth="11" />
      <path d="M50 106V109 M88 106V109" stroke="#6b3423" strokeWidth="11" />
      <path d="M78 60C82 64 87 64 91 60 M88 73C92 77 97 77 101 73" fill="none" stroke="#e7d5b8" strokeWidth="3.4" />
    </g>
    {/* Đầu */}
    <g strokeLinecap="round" strokeLinejoin="round">
      <path d="M34 20C32 11 25 7 19 9 M54 20C56 11 63 7 69 9" fill="none" stroke="#c98b2b" strokeWidth="7" />
      <path d="M25 31C14 27 5 32 3 41C12 46 22 43 27 38Z" fill="#fff4e0" />
      <path d="M22 34C15 32 10 35 8 39C13 41 19 40 23 37Z" fill="#f3a9a0" />
      <path d="M63 31C74 27 83 32 85 41C76 46 66 43 61 38Z" fill="#fff4e0" />
      <path d="M66 34C73 32 78 35 80 39C75 41 69 40 65 37Z" fill="#f3a9a0" />
      <path d="M38 70C38 78 41 83 44 85C47 83 50 78 50 70Z" fill="#dccbb0" />
      <path d="M44 14C58 14 65 23 64 36C63 46 60 53 57 60C54 68 50 72 44 72S34 68 31 60C28 53 25 46 24 36C23 23 30 14 44 14Z" fill="#fff4e0" />
      <path d="M36 14C38 8 42 6 45 7C49 6 53 9 53 14C52 20 48 23 44 23S37 20 36 14Z" fill="#e7d5b8" />
      <ellipse cx="44" cy="61" rx="10.5" ry="8" fill="#ffe1cf" />
      <path d="M40.5 57.5H47.5L44 61.5Z" fill="#6b3423" stroke="#6b3423" strokeWidth="1.6" />
      <path d="M44 61.5C44 65 40 66 38.5 64 M44 61.5C44 65 48 66 49.5 64" fill="none" stroke="#6b3423" strokeWidth="1.8" />
      <circle cx="33.5" cy="42" r="3.6" fill="#3a1a12" />
      <circle cx="54.5" cy="42" r="3.6" fill="#3a1a12" />
      <circle cx="34.8" cy="40.7" r="1.2" fill="#fff" />
      <circle cx="55.8" cy="40.7" r="1.2" fill="#fff" />
      <circle cx="29.5" cy="50" r="3.4" fill="#f8b9a8" />
      <circle cx="58.5" cy="50" r="3.4" fill="#f8b9a8" />
    </g>
  </svg>
);

/**
 * Hình trang trí cho thẻ Tết (cao khoảng 120px): cành mai, đèn lồng, giấy đỏ ghi năm và dê con.
 * Phủ kín khung cha có `position: relative`, nằm sau chữ; phần hình dồn về bên phải.
 * phase: 'countdown' (mai còn nụ) | 'celebrate' (mai nở rộ). Dê chỉ hiện trong năm Mùi.
 */
const TetScene = ({ phase = 'countdown', year, canChi = '' }) => {
  const [can, chi] = canChi.split(' ');
  return (
    <div className={`tet-scene tet-scene--${phase}`} aria-hidden="true">
      <MaiBranch className="tet-scene__branch" bloom={phase === 'celebrate'} />
      <Lantern className="tet-lantern--a" />
      <Lantern className="tet-lantern--b" />
      {(!canChi || chi === 'Mùi') && <Goat />}
      {(canChi || year) && (
        <div className="tet-sign">
          <span>
            {canChi && <b>{can}<br />{chi}</b>}
            {year && <small>{year}</small>}
          </span>
        </div>
      )}
    </div>
  );
};

export default TetScene;
