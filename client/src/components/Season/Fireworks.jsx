import React, { useEffect, useRef } from 'react';

const COLORS = ['#f5c13d', '#ffd978', '#e8443a', '#3d7dee', '#4caf50', '#ffffff'];

const prefersReducedMotion = () =>
  typeof window !== 'undefined'
  && typeof window.matchMedia === 'function'
  && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Pháo hoa canvas nhỏ, chỉ trong khung banner; tạm dừng khi tab ẩn. */
const Fireworks = () => {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || prefersReducedMotion()) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    let frame = 0;
    let width = 0;
    let height = 0;
    let particles = [];
    let nextBurst = 0;

    const resize = () => {
      const ratio = window.devicePixelRatio || 1;
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      canvas.width = width * ratio;
      canvas.height = height * ratio;
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    };

    const burst = () => {
      // Chừa nửa trái cho chữ.
      const x = width * (0.62 + Math.random() * 0.32);
      const y = height * (0.2 + Math.random() * 0.45);
      const color = COLORS[Math.floor(Math.random() * COLORS.length)];
      const count = 34;
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count;
        const speed = 1.2 + Math.random() * 1.6;
        particles.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, life: 1, color });
      }
    };

    const tick = (time) => {
      frame = requestAnimationFrame(tick);
      if (document.hidden) return;
      if (time > nextBurst) {
        burst();
        nextBurst = time + 600 + Math.random() * 900;
      }
      ctx.clearRect(0, 0, width, height);
      particles = particles.filter((p) => p.life > 0);
      for (const p of particles) {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.035;
        p.vx *= 0.985;
        p.life -= 0.014;
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    };

    resize();
    window.addEventListener('resize', resize);
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return <canvas ref={canvasRef} className="season-banner__fireworks" aria-hidden="true" />;
};

export default Fireworks;
