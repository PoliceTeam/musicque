// Pháo giấy + sao lấp lánh vẽ trên một canvas phủ toàn màn hình.
// burst(): nổ một lần từ tâm hộp quà; rain(): mưa vàng liên tục cho quà hiếm.

const TAU = Math.PI * 2;

const drawStar = (ctx, size) => {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? size * 0.45 : size;
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.fill();
};

export function createGiftBurst(canvas) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return { burst() {}, rain() {}, stop() {} };

  let width = 0;
  let height = 0;
  let particles = [];
  let frame = 0;
  let rainColors = null;
  let last = performance.now();

  const resize = () => {
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = width * ratio;
    canvas.height = height * ratio;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  };

  const spawn = (x, y, colors, opts = {}) => {
    const angle = opts.angle ?? Math.random() * TAU;
    const speed = opts.speed ?? 4 + Math.random() * 11;
    const kind = Math.random() < (opts.starChance ?? 0.25) ? 'star' : Math.random() < 0.5 ? 'ribbon' : 'confetti';
    particles.push({
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - (opts.lift ?? 3),
      size: kind === 'star' ? 5 + Math.random() * 6 : 4 + Math.random() * 5,
      rot: Math.random() * TAU,
      spin: (Math.random() - 0.5) * 0.35,
      wobble: Math.random() * TAU,
      color: colors[Math.floor(Math.random() * colors.length)],
      kind,
      life: 1,
      decay: opts.decay ?? 0.0045 + Math.random() * 0.004,
      drag: opts.drag ?? 0.985,
      gravity: opts.gravity ?? 0.16,
    });
  };

  const tick = (now) => {
    frame = requestAnimationFrame(tick);
    const dt = Math.min(2.5, (now - last) / 16.67);
    last = now;
    ctx.clearRect(0, 0, width, height);

    if (rainColors && particles.length < 260) {
      for (let i = 0; i < 2; i++) {
        spawn(Math.random() * width, -20, rainColors, {
          angle: Math.PI / 2, speed: 1 + Math.random() * 2, lift: 0, gravity: 0.03, drag: 0.995,
          decay: 0.0025, starChance: 0.45,
        });
      }
    }

    particles = particles.filter((p) => p.life > 0 && p.y < height + 40);
    for (const p of particles) {
      p.vx *= p.drag ** dt;
      p.vy = p.vy * p.drag ** dt + p.gravity * dt;
      p.wobble += 0.1 * dt;
      p.x += (p.vx + Math.sin(p.wobble) * 0.6) * dt;
      p.y += p.vy * dt;
      p.rot += p.spin * dt;
      p.life -= p.decay * dt;

      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, p.life * 1.4));
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      if (p.kind === 'star') {
        ctx.shadowColor = p.color;
        ctx.shadowBlur = 12;
        drawStar(ctx, p.size);
      } else if (p.kind === 'ribbon') {
        ctx.scale(1, Math.cos(p.wobble * 2));
        ctx.fillRect(-p.size * 1.4, -p.size * 0.3, p.size * 2.8, p.size * 0.6);
      } else {
        ctx.scale(Math.cos(p.wobble * 1.5), 1);
        ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size);
      }
      ctx.restore();
    }
  };

  resize();
  window.addEventListener('resize', resize);
  frame = requestAnimationFrame(tick);

  return {
    burst(x, y, colors, count = 160) {
      for (let i = 0; i < count; i++) spawn(x, y, colors);
      // Hai vòi pháo giấy hai bên mép màn hình bắn chéo vào giữa.
      for (let i = 0; i < count / 3; i++) {
        spawn(0, height, colors, { angle: -Math.PI / 3 + (Math.random() - 0.5) * 0.5, speed: 12 + Math.random() * 10, lift: 0 });
        spawn(width, height, colors, { angle: (-2 * Math.PI) / 3 + (Math.random() - 0.5) * 0.5, speed: 12 + Math.random() * 10, lift: 0 });
      }
    },
    rain(colors) {
      rainColors = colors;
    },
    stop() {
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', resize);
      particles = [];
    },
  };
}
