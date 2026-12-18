import React, { useEffect, useRef } from 'react';
import { createSnow } from './snowEngine';

const prefersReducedMotion = () =>
  typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Lớp tuyết phủ toàn màn hình. `festive` = mùa Giáng sinh (tinh thể, tuyết đọng, xe tuần lộc). */
const SnowFall = ({ isDark, festive, palette }) => {
  const canvasRef = useRef(null);

  useEffect(() => {
    if (!canvasRef.current || prefersReducedMotion()) return undefined;
    const snow = createSnow(canvasRef.current, { isDark, festive, palette });
    if (import.meta.env.DEV) window.__snow = snow;
    return () => snow.stop();
  }, [isDark, festive, palette]);

  return <canvas ref={canvasRef} className="snowfall" aria-hidden="true" />;
};

export default SnowFall;
