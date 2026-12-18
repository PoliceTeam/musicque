import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { presentGift } from '../../utils/christmasGift';
import { createGiftBurst } from './giftBurst';
import { playGiftChime } from './giftChime';
import './gift-reveal.css';

// Nhịp hoạt cảnh: tích tụ (hộp rung mạnh dần) → nổ → hiện quà.
const CHARGE_MS = 2200;
const BURST_MS = 650;
const COUNT_UP_MS = 1100;

const SNOW = Array.from({ length: 46 }, (_, i) => ({
  '--x': `${(i * 37 + 13) % 100}%`,
  '--size': `${2 + (i % 4)}px`,
  '--dur': `${7 + (i % 6)}s`,
  '--delay': `${-((i * 1.3) % 9)}s`,
  '--drift': `${(i % 2 ? 1 : -1) * (12 + (i % 5) * 6)}px`,
}));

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
 */
const GiftRevealOverlay = ({ gift, onClose }) => {
  const reduced = useRef(prefersReducedMotion()).current;
  const [phase, setPhase] = useState(reduced ? 'waiting' : 'charging');
  const [charged, setCharged] = useState(reduced);
  const canvasRef = useRef(null);
  const boxRef = useRef(null);
  const burstRef = useRef(null);
  const closeRef = useRef(null);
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
    burstRef.current?.burst(x, y, look.colors, big ? 260 : 150);
    if (big) burstRef.current?.rain(look.colors);
    setTimeout(() => {
      setPhase('reveal');
      playGiftChime(look.rarity);
    }, BURST_MS);
    return undefined;
  }, [gift, charged, reduced, look]);

  useEffect(() => {
    if (phase === 'reveal') closeRef.current?.focus();
    const onKey = (event) => {
      if (event.key === 'Escape' && phase === 'reveal') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase, onClose]);

  const revealed = phase === 'reveal';

  return createPortal(
    <div
      className={`gr gr--${phase} gr--${look.rarity}${gift?.noel ? ' gr--noel' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-label="Mở hộp quà Giáng sinh"
    >
      <div className="gr__backdrop" aria-hidden="true" />
      <div className="gr__snow" aria-hidden="true">
        {SNOW.map((style, i) => <i key={i} style={style} />)}
      </div>
      <canvas ref={canvasRef} className="gr__canvas" aria-hidden="true" />

      <div className="gr__stage" aria-hidden="true">
        <div className="gr__rays" />
        <div className="gr__halo" />
        <div className="gr__ring" />
        <div className="gr__box" ref={boxRef}>
          <div className="gr__lid"><span className="gr__bow" /></div>
          <div className="gr__body" />
          <div className="gr__leak" />
        </div>
        <div className="gr__prize">{look.emoji}</div>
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
              Nhận quà 🎁
            </button>
            <span className="gr__hint">Lượt mở của bạn đã lên Hoạt động trực tiếp — xem mọi người phản ứng nhé!</span>
          </>
        ) : (
          <span className="gr__teaser">{gift ? 'Quà đang bung nơ…' : 'Ông già Noel đang gói quà…'}</span>
        )}
      </div>
    </div>,
    document.body,
  );
};

export default GiftRevealOverlay;
