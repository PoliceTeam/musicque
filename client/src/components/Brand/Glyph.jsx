import React from 'react'

/*
 * Bộ biểu tượng dựng từ đúng "cây bút" của logo Politetech: nét tròn đầu dày 14–16 trên khung 100
 * và chấm tròn cùng bề dày. Dùng thay emoji ở điều hướng và khu trò chơi để cả trang nói cùng một giọng.
 */
const S = (d, extra) => <path d={d} {...extra} />
const dot = (cx, cy, r = 7) => <circle cx={cx} cy={cy} r={r} fill='currentColor' stroke='none' key={`${cx}-${cy}`} />

const GLYPHS = {
  home: <>{S('M16 46 L50 16 L84 46')}{S('M26 44 V84 H74 V44')}{dot(50, 64)}</>,
  workspace: <>{S('M50 88 C28 62 22 52 22 40 A28 28 0 0 1 78 40 C78 52 72 62 50 88 Z')}{dot(50, 40, 9)}</>,
  news: <>{S('M16 20 H70 V84 H28 A12 12 0 0 1 16 72 Z')}{S('M70 42 H84 V72 A12 12 0 0 1 72 84')}{S('M32 40 H54 M32 60 H54')}</>,
  trophy: <>{S('M30 16 H70 V40 A20 20 0 0 1 30 40 Z')}{S('M30 24 H14 V30 A16 16 0 0 0 30 44 M70 24 H86 V30 A16 16 0 0 1 70 44')}{S('M50 60 V84 M32 84 H68')}</>,
  admin: <>{S('M16 28 H84 M16 72 H84')}<circle cx='36' cy='28' r='11' fill='var(--glyph-bg, var(--sp-surface))' /><circle cx='66' cy='72' r='11' fill='var(--glyph-bg, var(--sp-surface))' /></>,
  music: <>{S('M34 74 V22 L80 14 V64')}<circle cx='23' cy='74' r='11' /><circle cx='69' cy='65' r='11' /></>,
  search: <><circle cx='44' cy='44' r='28' />{S('M66 66 L86 86')}</>,
  link: <>{S('M42 58 L58 42')}{S('M50 26 L58 18 A17 17 0 0 1 82 42 L74 50')}{S('M50 74 L42 82 A17 17 0 0 1 18 58 L26 50')}</>,
  plus: S('M50 18 V82 M18 50 H82'),
  check: S('M18 52 L42 76 L84 26'),
  up: S('M20 62 L50 32 L80 62'),
  down: S('M20 38 L50 68 L80 38'),
  boost: <>{S('M24 52 L50 26 L76 52')}{S('M24 80 L50 54 L76 80')}</>,
  play: S('M32 18 L78 50 L32 82 Z', { fill: 'currentColor' }),
  pause: S('M34 20 V80 M66 20 V80'),
  next: <>{S('M22 20 L62 50 L22 80 Z', { fill: 'currentColor' })}{S('M80 20 V80')}</>,
  volume: <>{S('M16 40 V60 H30 L50 78 V22 L30 40 Z')}{S('M66 36 A20 20 0 0 1 66 64')}{S('M78 22 A40 40 0 0 1 78 78')}</>,
  mute: <>{S('M16 40 V60 H30 L50 78 V22 L30 40 Z')}{S('M68 38 L88 62 M88 38 L68 62')}</>,
  voice: <>{S('M50 14 V54')}{S('M22 48 A28 28 0 0 0 78 48')}{S('M50 76 V90')}</>,
  chat: <>{S('M16 20 H84 V68 H46 L26 86 V68 H16 Z')}{dot(36, 44)}{dot(64, 44)}</>,
  activity: S('M12 52 H30 L42 20 L58 82 L70 52 H88'),
  clock: <><circle cx='50' cy='50' r='36' />{S('M50 28 V52 L66 62')}</>,
  users: <><circle cx='38' cy='34' r='16' />{S('M12 84 A26 26 0 0 1 64 84')}{S('M66 20 A15 15 0 0 1 66 48 M76 84 A26 26 0 0 0 72 62')}</>,
  trash: <>{S('M16 28 H84 M38 28 V14 H62 V28')}{S('M26 28 L32 86 H68 L74 28')}</>,
  close: S('M24 24 L76 76 M76 24 L24 76'),
  sun: <><circle cx='50' cy='50' r='16' />{S('M50 10 V16 M50 84 V90 M10 50 H16 M84 50 H90 M22 22 L26 26 M74 74 L78 78 M78 22 L74 26 M26 74 L22 78')}</>,
  moon: S('M82 58 A34 34 0 1 1 42 18 A28 28 0 0 0 82 58 Z'),
  snow: <>{S('M50 10 V90 M15 30 L85 70 M85 30 L15 70')}{S('M38 16 L50 27 L62 16 M38 84 L50 73 L62 84')}</>,
  blossom: <>{[0, 72, 144, 216, 288].map((deg) => <circle key={deg} cx='50' cy='26' r='15' fill='none' stroke='currentColor' strokeWidth='11' transform={`rotate(${deg} 50 50)`} />)}{dot(50, 50, 6)}</>,
  quote: <>{S('M18 62 V46 A22 22 0 0 1 40 26')}{dot(27, 66, 11)}{S('M58 62 V46 A22 22 0 0 1 80 26')}{dot(67, 66, 11)}</>,
  // Trò chơi
  lottery: <>{S('M14 26 H86 V40 A10 10 0 0 0 86 60 V74 H14 V60 A10 10 0 0 0 14 40 Z')}{dot(38, 50)}{dot(62, 50)}</>,
  dice: <>{S('M20 20 H80 V80 H20 Z')}{dot(38, 38)}{dot(62, 62)}{dot(62, 38)}{dot(38, 62)}</>,
  billiards: <><circle cx='50' cy='50' r='38' /><circle cx='50' cy='44' r='13' /></>,
  meditate: <><circle cx='50' cy='22' r='11' />{S('M50 42 V60 M50 46 L22 62 M50 46 L78 62')}{S('M18 84 C34 66 66 66 82 84')}</>,
  arrows: <>{S('M50 88 V22 M24 48 L50 20 L76 48')}</>,
  chain: <>{S('M58 20 H20 V66 H46')}{S('M42 80 H80 V34 H54')}</>,
  traffic: <>{S('M30 10 H70 V90 H30 Z')}{dot(50, 28, 8)}{dot(50, 50, 8)}{dot(50, 72, 8)}</>,
  gamepad: <>{S('M22 30 H78 A14 14 0 0 1 92 46 L86 74 L68 62 H32 L14 74 L8 46 A14 14 0 0 1 22 30 Z')}{dot(34, 46)}{dot(66, 46)}</>,
  mushroom: <>{S('M12 54 A38 38 0 0 1 88 54 Z')}{S('M36 54 V84 H64 V54')}{dot(50, 34)}</>,
  city: <>{S('M12 86 V48 H38 V86 M38 86 V16 H66 V86 M66 86 V36 H88 V86 M12 86 H88')}</>,
  gift: <>{S('M14 38 H86 V54 H14 Z M22 54 V86 H78 V54 M50 38 V86')}{S('M50 38 C24 38 26 12 40 14 C50 16 50 38 50 38 C50 38 50 16 60 14 C74 12 76 38 50 38')}</>,
}

const Glyph = ({ name, size = 18, weight = 13, className = '', title }) => (
  <svg
    className={`mq-glyph ${className}`.trim()}
    width={size}
    height={size}
    viewBox='0 0 100 100'
    fill='none'
    stroke='currentColor'
    strokeWidth={weight}
    strokeLinecap='round'
    strokeLinejoin='round'
    role={title ? 'img' : undefined}
    aria-label={title}
    aria-hidden={title ? undefined : 'true'}
  >
    {GLYPHS[name] || null}
  </svg>
)

export default Glyph
