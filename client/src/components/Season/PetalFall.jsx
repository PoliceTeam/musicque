import React, { useEffect, useRef } from 'react';
import { createPetals } from './petalEngine';
import './tet.css';

const prefersReducedMotion = () =>
  typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Lớp hoa mai, hoa đào rơi phủ toàn màn hình, dùng thay SnowFall trong mùa Tết. */
const PetalFall = ({ isDark }) => {
  const canvasRef = useRef(null);

  useEffect(() => {
    if (!canvasRef.current || prefersReducedMotion()) return undefined;
    const petals = createPetals(canvasRef.current, { isDark });
    if (import.meta.env.DEV) window.__petals = petals;
    return () => petals.stop();
  }, [isDark]);

  return <canvas ref={canvasRef} className="petalfall" aria-hidden="true" />;
};

export default PetalFall;
