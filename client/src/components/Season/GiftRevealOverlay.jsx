import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { presentGift } from '../../utils/christmasGift';
import { createGiftBurst } from './giftBurst';
import { playGiftChime } from './giftChime';
import { MaiBranch, MaiFlower } from './TetScene';
import './gift-reveal.css';

// Nhịp hoạt cảnh: tích tụ (hộp rung mạnh dần) → nổ → hiện quà.
const CHARGE_MS = 2200;
const BURST_MS = 650;
const COUNT_UP_MS = 1100;
// Nắp bao lì xì bật được nửa đường thì cánh hoa mới phun ra.
const LIXI_OPEN_MS = 240;

const EVENTS = {
  christmas: {
    aria: 'Mở hộp quà Giáng sinh',
    waiting: 'Ông già Noel đang gói quà…',
    opening: 'Quà đang bung nơ…',
    claim: 'Nhận quà 🎁',
  },
  newyear: {
    aria: 'Mở quà năm mới',
    waiting: 'Đang chờ đồng hồ điểm…',
    opening: 'Đang chờ đồng hồ điểm…',
    claim: 'Nhận quà',
  },
  tet: {
    aria: 'Bóc lì xì',
    waiting: 'Đang bóc lì xì…',
    opening: 'Đang bóc lì xì…',
    claim: 'Nhận lì xì',
  },
};

const SNOW = Array.from({ length: 46 }, (_, i) => ({
  '--x': `${(i * 37 + 13) % 100}%`,
  '--size': `${2 + (i % 4)}px`,
  '--dur': `${7 + (i % 6)}s`,
  '--delay': `${-((i * 1.3) % 9)}s`,
  '--drift': `${(i % 2 ? 1 : -1) * (12 + (i % 5) * 6)}px`,
}));

const HOURS = Array.from({ length: 12 }, (_, i) => i + 1);
// Sao đứng yên trên trời giao thừa: [x %, y %, bán kính].
const STARS = Array.from({ length: 34 }, (_, i) => [(i * 41 + 7) % 100, (i * 23 + 5) % 62, 0.8 + (i % 3) * 0.5]);
// Dãy nhà dưới chân trời: [x, rộng, cao].
const HOUSES = [
  [0, 70, 54], [66, 48, 88], [120, 84, 40], [200, 40, 118], [246, 66, 66], [318, 92, 46], [404, 44, 96], [454, 74, 58],
  [900, 80, 50], [972, 46, 104], [1024, 72, 62], [1102, 38, 138], [1146, 88, 48], [1228, 52, 84], [1286, 70, 58], [1360, 80, 92],
];

/** Trời đêm giao thừa: sao và dãy phố còn sáng đèn, màu phẳng. */
const NewYearSky = () => (
  <div className="gr-sky" aria-hidden="true">
    <svg className="gr-sky__stars" width="100%" height="100%">
      {STARS.map(([x, y, r]) => <circle key={`${x}-${y}`} cx={`${x}%`} cy={`${y}%`} r={r} />)}
    </svg>
    <svg className="gr-sky__city" viewBox="0 0 1440 150" preserveAspectRatio="xMidYMax slice">
      <path className="gr-sky__hill" d="M0 150V104C220 70 420 126 720 118S1240 62 1440 100V150Z" />
      {HOUSES.map(([x, width, height]) => (
        <g key={x}>
          <rect x={x} y={150 - height} width={width} height={height + 4} rx="4" className="gr-sky__house" />
          {[0, 1, 2, 3, 4].map((i) => {
            const wy = 150 - height + 12 + i * 18;
            return wy < 140 && (x + i * 5) % 3 !== 0
              ? <rect key={i} x={x + 9 + ((i * 17 + x) % (width - 22))} y={wy} width="6" height="8" rx="1.5" className="gr-sky__window" />
              : null;
          })}
        </g>
      ))}
    </svg>
  </div>
);

/** Mặt đồng hồ sau hộp quà: kim chạy đủ một vòng trong lúc tích tụ, tới số 12 là pháo hoa nổ. */
const MidnightClock = () => (
  <svg className="gr-clock" viewBox="-200 -200 400 400">
    <circle r="186" className="gr-clock__face" />
    {HOURS.map((hour) => (
      <g key={hour} transform={`rotate(${hour * 30})`}>
        <path d={hour % 3 ? 'M0 -166V-160' : 'M0 -168V-150'} className="gr-clock__tick" style={{ '--at': `${(hour / 12) * 2.2}s` }} />
      </g>
    ))}
    <path d="M0 0V-104" className="gr-clock__hour" />
    <path d="M0 0V-144" className="gr-clock__minute" />
  </svg>
);

const RAYS = (count, r0, r1, turn = 0) => Array.from({ length: count }, (_, i) => {
  const a = ((i * 360) / count + turn) * (Math.PI / 180);
  return `M${(Math.cos(a) * r0).toFixed(1)} ${(Math.sin(a) * r0).toFixed(1)}L${(Math.cos(a) * r1).toFixed(1)} ${(Math.sin(a) * r1).toFixed(1)}`;
}).join('');

// Hai emoji pháo của Apple là ảnh vuông có viền trắng, đặt lên trời đêm bị thành khung ảnh nên vẽ riêng.
const PRIZE_ART = {
  sparkler: (
    <svg viewBox="-60 -60 120 120">
      <path d="M-50 54L-4 6" stroke="#9fb3da" strokeWidth="5" strokeLinecap="round" />
      <g transform="translate(6 -6)" fill="none" strokeLinecap="round">
        <path d={RAYS(12, 18, 46)} stroke="#f5c13d" strokeWidth="5" />
        <path d={RAYS(12, 19, 32, 15)} stroke="#fff" strokeWidth="4" />
        <circle r="12" fill="#fff" />
        <circle cx="38" cy="-34" r="3" fill="#ffe08a" /><circle cx="-40" cy="-30" r="3" fill="#ffe08a" /><circle cx="46" cy="22" r="3" fill="#ffe08a" />
      </g>
    </svg>
  ),
  firework: (
    <svg viewBox="-60 -60 120 120" fill="none" strokeLinecap="round">
      <path d={RAYS(16, 38, 54)} stroke="#ffd54a" strokeWidth="6" />
      <path d={RAYS(16, 24, 38, 11.25)} stroke="#ff7ba3" strokeWidth="5" />
      <path d={RAYS(8, 10, 24)} stroke="#fff" strokeWidth="5" />
      <path d={RAYS(16, 50, 50, 11.25)} stroke="#7db4ff" strokeWidth="7" />
      <circle r="5" fill="#fff" />
    </svg>
  ),
};

const COINS = [
  { '--x': '-76px', '--y': '-92px', '--r': '12deg', '--d': '420ms' },
  { '--x': '78px', '--y': '-104px', '--r': '-14deg', '--d': '460ms' },
  { '--x': '-62px', '--y': '-52px', '--r': '-24deg', '--d': '300ms' },
  { '--x': '64px', '--y': '-60px', '--r': '20deg', '--d': '360ms' },
];

/** Bao lì xì đỏ dập hoa mai vàng: thân sau, tờ quà và đồng xu nằm giữa, thân trước, nắp. */
const LixiEnvelope = ({ boxRef, emoji }) => (
  <div className="gr-lixi" ref={boxRef}>
    <svg className="gr-lixi__layer" viewBox="0 0 168 226"><rect y="2" width="168" height="224" rx="13" fill="#7d1210" /></svg>
    <svg className="gr-lixi__flap gr-lixi__flap--open" viewBox="0 0 168 74">
      <path d="M0 74V68C0 60 4 55 11 51L70 7C79 1 89 1 98 7L157 51C164 55 168 60 168 68V74Z" fill="#a51d18" />
      <path d="M10 74V70C10 65 12 62 17 59L74 16C80 12 88 12 94 16L151 59C156 62 158 65 158 70V74" fill="none" stroke="#d9971b" strokeWidth="2" />
    </svg>
    {COINS.map((style) => (
      <svg key={style['--x']} className="gr-lixi__coin" viewBox="0 0 48 48" style={style}>
        <circle cx="24" cy="24" r="23" fill="#c98a14" />
        <circle cx="24" cy="24" r="19" fill="#f5c13d" />
        <circle cx="24" cy="24" r="15.5" fill="none" stroke="#d9971b" strokeWidth="1.6" />
        <rect x="18" y="18" width="12" height="12" rx="1.5" fill="#8a4a0a" />
      </svg>
    ))}
    <div className="gr-lixi__slip"><span className="gr-lixi__prize">{emoji}</span></div>
    <svg className="gr-lixi__layer" viewBox="0 0 168 226">
      <path d="M0 13C0 4 6 2 12 4C36 22 58 28 84 28S132 22 156 4C162 2 168 4 168 13V213A13 13 0 0 1 155 226H13A13 13 0 0 1 0 213Z" fill="#d92f25" />
      <path d="M9 24V208A9 9 0 0 0 18 217H150A9 9 0 0 0 159 208V24" fill="none" stroke="#f5c13d" strokeWidth="2" />
      {/* Hoa mai dập nổi: một bông lớn giữa bao, cành nhỏ hai góc */}
      <g fill="none" stroke="#f5c13d" strokeWidth="3" strokeLinecap="round">
        <path d="M16 202C36 198 50 190 60 176 M38 194C36 184 38 176 44 170" />
        <path d="M152 202C132 198 118 190 108 176 M130 194C132 184 130 176 124 170" />
      </g>
      <circle cx="84" cy="128" r="42" fill="#b3211a" />
      <circle cx="84" cy="128" r="42" fill="none" stroke="#f5c13d" strokeWidth="2.4" />
      <MaiFlower x={84} y={129} r={33} petal="#f5c13d" line="#b3211a" core="#b3211a" />
      <MaiFlower x={44} y={168} r={10} rotate={20} line="#d92f25" core="#b3211a" />
      <MaiFlower x={26} y={200} r={12} rotate={-10} line="#d92f25" core="#b3211a" />
      <MaiFlower x={124} y={168} r={10} rotate={-20} line="#d92f25" core="#b3211a" />
      <MaiFlower x={142} y={200} r={12} rotate={10} line="#d92f25" core="#b3211a" />
    </svg>
    <svg className="gr-lixi__flap gr-lixi__flap--closed" viewBox="0 0 168 74">
      <path d="M0 11A11 11 0 0 1 11 0H157A11 11 0 0 1 168 11C166 17 162 21 157 24L98 67C89 73 79 73 70 67L11 24C6 21 2 17 0 11Z" fill="#ee4a3d" />
      <path d="M9 10C11 13 14 16 17 18L74 59C80 63 88 63 94 59L151 18C154 16 157 13 159 10" fill="none" stroke="#f5c13d" strokeWidth="2" />
      <circle cx="84" cy="52" r="15" fill="#f5c13d" />
      <MaiFlower x={84} y={52.5} r={10.5} petal="#d92f25" line="#f5c13d" core="#f5c13d" />
    </svg>
  </div>
);

const prefersReducedMotion = () =>
  typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const useCountUp = (target, running) => {
  const [value, setValue] = useState(0);
  useEffect(() => {
    if (!running) return undefined;
    let frame;
    const start = performance.now();
    const step = (now) => {
      const t = Math.min(1, (now - start) / COUNT_UP_MS);
      setValue(Math.round(target * (1 - (1 - t) ** 3)));
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [target, running]);
  return value;
};

/**
 * Hiệu ứng mở quà toàn màn hình. `gift` = null trong lúc chờ server; khi có kết quả
 * và đã tích tụ đủ CHARGE_MS thì nổ và hiện quà.
 * `event`: 'christmas' (hộp đỏ, tuyết) | 'newyear' (giao thừa, pháo hoa) | 'tet' (bao lì xì, hoa mai).
 */
const GiftRevealOverlay = ({ gift, event = 'christmas', onClose }) => {
  const reduced = useRef(prefersReducedMotion()).current;
  const [phase, setPhase] = useState(reduced ? 'waiting' : 'charging');
  const [charged, setCharged] = useState(reduced);
  const canvasRef = useRef(null);
  const boxRef = useRef(null);
  const burstRef = useRef(null);
  const closeRef = useRef(null);
  const copy = EVENTS[event] || EVENTS.christmas;
  const isNewYear = event === 'newyear';
  const isTet = event === 'tet';
  const look = presentGift(gift?.tier);
  const amount = useCountUp(gift?.amount || 0, phase === 'reveal');

  useEffect(() => {
    if (reduced) return undefined;
    const timer = setTimeout(() => {
      setCharged(true);
      setPhase((current) => (current === 'charging' ? 'waiting' : current));
    }, CHARGE_MS);
    burstRef.current = canvasRef.current ? createGiftBurst(canvasRef.current) : null;
    return () => {
      clearTimeout(timer);
      burstRef.current?.stop();
    };
  }, [reduced]);

  // Chạy đúng một lần khi đủ điều kiện; không để phase trong deps, nếu không cleanup
  // của lần render 'burst' sẽ huỷ luôn timer chuyển sang 'reveal'.
  const startedRef = useRef(false);
  useEffect(() => {
    if (!gift || !charged || startedRef.current) return undefined;
    startedRef.current = true;
    if (reduced) {
      setPhase('reveal');
      return undefined;
    }
    setPhase('burst');
    const rect = boxRef.current?.getBoundingClientRect();
    const x = rect ? rect.left + rect.width / 2 : window.innerWidth / 2;
    const y = rect ? rect.top + rect.height / 3 : window.innerHeight / 2;
    const big = look.rarity === 'epic' || look.rarity === 'legendary';
    if (isTet) {
      burstRef.current?.petals(x, rect ? rect.top + 20 : y, big, LIXI_OPEN_MS);
    } else if (isNewYear) {
      burstRef.current?.fireworks(x, y, look.colors, big);
    } else {
      burstRef.current?.burst(x, y, look.colors, big ? 260 : 150);
      if (big) burstRef.current?.rain(look.colors);
    }
    setTimeout(() => {
      setPhase('reveal');
      playGiftChime(look.rarity, event);
    }, BURST_MS);
    return undefined;
  }, [gift, charged, reduced, look, event, isTet, isNewYear]);

  useEffect(() => {
    if (phase === 'reveal') closeRef.current?.focus();
    const onKey = (keyEvent) => {
      if (keyEvent.key === 'Escape' && phase === 'reveal') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase, onClose]);

  const revealed = phase === 'reveal';

  return createPortal(
    <div
      className={`gr gr--${event} gr--${phase} gr--${look.rarity}${gift?.noel ? ' gr--noel' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-label={copy.aria}
    >
      <div className="gr__backdrop" aria-hidden="true" />
      {isNewYear && <NewYearSky />}
      {isTet && (
        <>
          <svg className="gr-bloom" viewBox="-15 -15 30 30" aria-hidden="true"><MaiFlower petal="currentColor" line="#6e0f16" core="none" /></svg>
          <div className="gr-branches" aria-hidden="true">
            <MaiBranch wood="#35080b" />
            <MaiBranch wood="#35080b" />
          </div>
        </>
      )}
      {!isNewYear && !isTet && (
        <div className="gr__snow" aria-hidden="true">
          {SNOW.map((style, i) => <i key={i} style={style} />)}
        </div>
      )}
      <canvas ref={canvasRef} className="gr__canvas" aria-hidden="true" />

      <div className="gr__stage" aria-hidden="true">
        <div className="gr__rays" />
        <div className="gr__halo" />
        <div className="gr__ring" />
        {isNewYear && <MidnightClock />}
        {isTet ? (
          <LixiEnvelope boxRef={boxRef} emoji={look.emoji} />
        ) : (
          <>
            <div className="gr__box" ref={boxRef}>
              <div className="gr__lid"><span className="gr__bow" /></div>
              <div className="gr__body" />
              <div className="gr__leak" />
            </div>
            <div className="gr__prize">{(isNewYear && PRIZE_ART[gift?.tier]) || look.emoji}</div>
          </>
        )}
      </div>
      <div className="gr__flash" aria-hidden="true" />

      <div className="gr__caption" role="status">
        {revealed ? (
          <>
            <span className="gr__rarity">{look.rarityLabel}</span>
            <h2 className="gr__title">{look.label}</h2>
            <div className="gr__amount">
              +{amount}<small>PC</small>
              {gift.noel && <span className="gr__stamp">x2 NOEL</span>}
            </div>
            <p className="gr__wish">“{gift.wish}”</p>
            <button ref={closeRef} type="button" className="gr__claim" onClick={onClose}>
              {copy.claim}
            </button>
            <span className="gr__hint">Lượt mở của bạn đã lên mục Hoạt động, xem mọi người phản ứng nhé!</span>
          </>
        ) : (
          <span className="gr__teaser">{gift ? copy.opening : copy.waiting}</span>
        )}
      </div>
    </div>,
    document.body,
  );
};

export default GiftRevealOverlay;
