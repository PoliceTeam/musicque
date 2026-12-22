import React, { useEffect, useRef, useState } from 'react';
import UserAvatar from '../Avatar/UserAvatar';
import { formatNumber, youtubeThumb } from '../../utils/lookback';

const prefersReducedMotion = () =>
  typeof window !== 'undefined' &&
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Số chạy từ 0 lên `value` (easeOutExpo), bắt đầu sau `delay` ms. */
export const CountUp = ({ value = 0, duration = 1600, delay = 0, format = formatNumber }) => {
  const [shown, setShown] = useState(() => (prefersReducedMotion() ? value : 0));

  useEffect(() => {
    if (prefersReducedMotion()) {
      setShown(value);
      return undefined;
    }
    let frame = 0;
    let startAt = 0;
    const timer = window.setTimeout(() => {
      const tick = (time) => {
        if (!startAt) startAt = time;
        const progress = Math.min(1, (time - startAt) / duration);
        const eased = progress === 1 ? 1 : 1 - 2 ** (-10 * progress);
        setShown(Math.round(value * eased));
        if (progress < 1) frame = window.requestAnimationFrame(tick);
      };
      frame = window.requestAnimationFrame(tick);
    }, delay);
    return () => {
      window.clearTimeout(timer);
      window.cancelAnimationFrame(frame);
    };
  }, [value, duration, delay]);

  return <span className="lb-num">{format(shown)}</span>;
};

/** Đĩa than xoay, nhãn giữa là thumbnail YouTube. */
export const Vinyl = ({ youtubeId, size = 180, className = '' }) => (
  <div className={`lb-vinyl ${className}`.trim()} style={{ width: size, height: size }} aria-hidden="true">
    <div className="lb-vinyl__grooves" />
    <div
      className="lb-vinyl__label"
      style={youtubeId ? { backgroundImage: `url(${youtubeThumb(youtubeId)})` } : undefined}
    />
    <div className="lb-vinyl__hole" />
  </div>
);

/** Bìa đĩa + đĩa than trượt ra và xoay. */
export const RecordSleeve = ({ youtubeId, title, size = 200 }) => (
  <div className="lb-sleeve" style={{ '--lb-sleeve': `${size}px` }}>
    <Vinyl youtubeId={youtubeId} size={size * 0.94} className="lb-sleeve__disc" />
    <div
      className="lb-sleeve__cover"
      style={youtubeId ? { backgroundImage: `url(${youtubeThumb(youtubeId, 'hqdefault')})` } : undefined}
      role="img"
      aria-label={title}
    />
  </div>
);

export const Person = ({ person, size = 36, className = '' }) => {
  if (!person) return null;
  return (
    <span className={`lb-person ${className}`.trim()}>
      <UserAvatar
        name={person.displayName}
        avatarId={person.avatarId}
        user={{ _id: person.userId, color: person.color }}
        size={size}
      />
      <span className="lb-person__name">{person.displayName}</span>
    </span>
  );
};

/** Chữ hiện dần từng ký tự (kiểu máy đánh chữ). */
export const Typewriter = ({ text = '', delay = 0, speed = 38 }) => {
  const [count, setCount] = useState(() => (prefersReducedMotion() ? text.length : 0));

  useEffect(() => {
    if (prefersReducedMotion()) {
      setCount(text.length);
      return undefined;
    }
    setCount(0);
    let interval = 0;
    const timer = window.setTimeout(() => {
      interval = window.setInterval(() => {
        setCount((current) => {
          if (current >= text.length) {
            window.clearInterval(interval);
            return current;
          }
          return current + 1;
        });
      }, speed);
    }, delay);
    return () => {
      window.clearTimeout(timer);
      window.clearInterval(interval);
    };
  }, [text, delay, speed]);

  return (
    <span className="lb-typewriter">
      {text.slice(0, count)}
      {count < text.length && <span className="lb-typewriter__caret" aria-hidden="true" />}
    </span>
  );
};

/** Hạt rơi (đồng xu, nốt nhạc, confetti) — vị trí sinh một lần theo seed cố định. */
export const Particles = ({ count = 18, glyphs = ['🪙'], className = '' }) => {
  const items = useRef(
    Array.from({ length: count }, (_, index) => {
      const seed = Math.sin(index * 999.13) * 10000;
      const rand = seed - Math.floor(seed);
      return {
        left: (index * 37 + rand * 30) % 100,
        delay: (rand * 4).toFixed(2),
        duration: (3.5 + ((index * 7) % 5) * 0.6).toFixed(2),
        size: 14 + ((index * 5) % 14),
        glyph: glyphs[index % glyphs.length],
        drift: ((index % 2 ? 1 : -1) * (10 + (index % 4) * 8)).toFixed(0),
      };
    }),
  ).current;

  return (
    <div className={`lb-particles ${className}`.trim()} aria-hidden="true">
      {items.map((item, index) => (
        <span
          key={index}
          className="lb-particles__item"
          style={{
            left: `${item.left}%`,
            fontSize: item.size,
            animationDelay: `${item.delay}s`,
            animationDuration: `${item.duration}s`,
            '--lb-drift': `${item.drift}px`,
          }}
        >
          {item.glyph === 'coin' ? <span className="lb-coin" /> : item.glyph}
        </span>
      ))}
    </div>
  );
};

/** Cột sóng âm nhảy khi đang đọc lời nhắn. */
export const Equalizer = ({ active }) => (
  <span className={`lb-eq${active ? ' is-active' : ''}`} aria-hidden="true">
    {Array.from({ length: 5 }, (_, index) => (
      <span key={index} style={{ animationDelay: `${index * 0.12}s` }} />
    ))}
  </span>
);
