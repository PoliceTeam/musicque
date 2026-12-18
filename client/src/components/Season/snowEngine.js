import { createSurface, deposit, heightAt, settle } from './snowPile';

// Tuyết toàn màn hình: 3 lớp chiều sâu, bông tinh thể lấp lánh, gió theo đợt,
// né con trỏ, đọng trên mép khung + đáy màn hình, xe tuần lộc thỉnh thoảng bay ngang.

const TAU = Math.PI * 2;
const LAYERS = [
  { z: 0.25, count: 70, size: [1, 2.2], speed: [0.25, 0.5], alpha: 0.45, blur: 1.5 },
  { z: 0.6, count: 55, size: [2, 3.6], speed: [0.55, 0.95], alpha: 0.75, blur: 0 },
  { z: 1, count: 30, size: [5, 9], speed: [1, 1.6], alpha: 0.95, blur: 0, crystal: true },
];
const CAP_MAX = 9;
const GROUND_MAX = 26;
const SURFACE_SELECTOR = '.sp-panel, .sp-topbar, .season-banner, .sp-games > *';

const rand = (min, max) => min + Math.random() * (max - min);

// Bông tuyết tinh thể 6 cánh, vẽ sẵn ra canvas phụ để mỗi frame chỉ drawImage.
function crystalSprite(size, isDark) {
  const pad = 6;
  const dim = Math.ceil(size * 2 + pad * 2);
  const canvas = document.createElement('canvas');
  canvas.width = dim;
  canvas.height = dim;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;
  ctx.translate(dim / 2, dim / 2);
  ctx.strokeStyle = '#ffffff';
  ctx.lineCap = 'round';
  ctx.lineWidth = Math.max(1, size / 6);
  ctx.shadowColor = isDark ? 'rgba(190, 225, 255, 0.95)' : 'rgba(70, 120, 190, 0.85)';
  ctx.shadowBlur = isDark ? 6 : 3;
  for (let arm = 0; arm < 6; arm++) {
    ctx.save();
    ctx.rotate((arm * TAU) / 6);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -size);
    for (const at of [0.45, 0.7]) {
      const branch = size * (at === 0.45 ? 0.32 : 0.22);
      ctx.moveTo(0, -size * at);
      ctx.lineTo(-branch, -size * at - branch);
      ctx.moveTo(0, -size * at);
      ctx.lineTo(branch, -size * at - branch);
    }
    ctx.stroke();
    ctx.restore();
  }
  ctx.beginPath();
  ctx.fillStyle = '#ffffff';
  ctx.arc(0, 0, size / 5, 0, TAU);
  ctx.fill();
  return canvas;
}

export function createSnow(canvas, { isDark = false, festive = true, palette = null } = {}) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return { stop() {} };

  let width = 0;
  let height = 0;
  let frame = 0;
  let last = performance.now();
  let flakes = [];
  let sprites = [];
  let surfaces = [];
  let ground = null;
  let wind = 0;
  let windTarget = 0.3;
  let nextWindAt = 0;
  let gust = 0;
  let sleigh = null;
  let nextSleighAt = performance.now() + rand(8000, 20000);
  let sparkles = [];
  const mouse = { x: -9999, y: -9999, active: false };

  // Nền sáng: tuyết trắng sẽ chìm, nên tô hơi xanh băng + viền đậm hơn.
  const flakeColor = palette ? null : isDark ? '#ffffff' : '#b3d1f1';

  const makeFlake = (layer, spawnTop) => {
    const size = rand(...layer.size);
    return {
      layer,
      x: Math.random() * width,
      y: spawnTop ? rand(-60, -10) : Math.random() * height,
      size,
      vy: rand(...layer.speed),
      sway: rand(0.2, 0.9) * layer.z,
      swayFreq: rand(0.008, 0.02),
      phase: Math.random() * TAU,
      rot: Math.random() * TAU,
      spin: rand(-0.02, 0.02),
      twinkle: Math.random() * TAU,
      sprite: layer.crystal && festive ? sprites[Math.floor(Math.random() * sprites.length)] : null,
      color: palette ? palette[Math.floor(Math.random() * palette.length)] : flakeColor,
      pushX: 0,
      pushY: 0,
    };
  };

  const scanSurfaces = () => {
    if (!festive) {
      surfaces = [];
      return;
    }
    const next = [];
    document.querySelectorAll(SURFACE_SELECTOR).forEach((el) => {
      const rect = el.getBoundingClientRect();
      if (rect.width < 80 || rect.top < 4 || rect.top > height - 20) return;
      // Giữ lớp tuyết cũ nếu khung không đổi chỗ.
      const old = surfaces.find((s) => Math.abs(s.left - rect.left) < 1 && Math.abs(s.top - rect.top) < 1 && Math.abs(s.width - rect.width) < 1);
      next.push(old || createSurface(rect, CAP_MAX));
    });
    surfaces = next;
  };

  const resize = () => {
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = width * ratio;
    canvas.height = height * ratio;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    sprites = [5, 6.5, 8, 9.5].map((size) => crystalSprite(size, isDark));
    ground = festive ? createSurface({ left: 0, top: height, width }, GROUND_MAX) : null;
    flakes = LAYERS.flatMap((layer) => Array.from({ length: layer.count }, () => makeFlake(layer, false)));
    scanSurfaces();
  };

  const onMove = (event) => {
    mouse.x = event.clientX;
    mouse.y = event.clientY;
    mouse.active = true;
  };
  const onLeave = () => {
    mouse.active = false;
  };

  const updateWind = (now, dt) => {
    if (now > nextWindAt) {
      windTarget = rand(-0.6, 1.1);
      nextWindAt = now + rand(4000, 9000);
      // Thỉnh thoảng một đợt gió mạnh quét ngang.
      if (Math.random() < 0.25) gust = rand(2.2, 3.5) * (Math.random() < 0.7 ? 1 : -1);
    }
    gust *= 0.985 ** dt;
    wind += (windTarget + gust - wind) * 0.012 * dt;
  };

  const tryLand = (f, prevY) => {
    if (f.layer.z < 0.5 || Math.random() > 0.55) return false;
    for (const s of surfaces) {
      if (f.x < s.left || f.x > s.left + s.width) continue;
      const surfaceY = s.top - heightAt(s, f.x);
      if (prevY < surfaceY && f.y >= surfaceY) return deposit(s, f.x, f.size * 0.55);
    }
    return false;
  };

  const spawnSleigh = (now) => {
    const ltr = Math.random() < 0.6;
    sleigh = {
      ltr,
      x: ltr ? -220 : width + 220,
      baseY: rand(height * 0.08, height * 0.22),
      speed: rand(2.4, 3.2),
      t: 0,
    };
    nextSleighAt = now + rand(45000, 90000);
  };

  const drawSleigh = (dt) => {
    sleigh.t += dt;
    sleigh.x += (sleigh.ltr ? 1 : -1) * sleigh.speed * dt;
    const y = sleigh.baseY + Math.sin(sleigh.t * 0.03) * 18;
    // Vệt sao vàng phía sau xe.
    for (let i = 0; i < 2; i++) {
      sparkles.push({
        x: sleigh.x + (sleigh.ltr ? -18 : 18) + rand(-6, 6),
        y: y + 10 + rand(-6, 6),
        vx: (sleigh.ltr ? -1 : 1) * rand(0.2, 0.8),
        vy: rand(0.1, 0.6),
        life: 1,
        size: rand(1, 2.6),
      });
    }
    ctx.save();
    ctx.translate(sleigh.x, y);
    if (!sleigh.ltr) ctx.scale(-1, 1);
    ctx.font = '34px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
    ctx.textBaseline = 'middle';
    ctx.globalAlpha = 0.95;
    ctx.shadowColor = 'rgba(255, 214, 120, 0.8)';
    ctx.shadowBlur = 14;
    // Emoji hướng sang trái → lật để tuần lộc chạy về phía trước.
    ctx.scale(-1, 1);
    ctx.fillText('🦌🦌🛷🎅', -150, 0);
    ctx.restore();
    if ((sleigh.ltr && sleigh.x > width + 260) || (!sleigh.ltr && sleigh.x < -260)) sleigh = null;
  };

  const drawSparkles = (dt) => {
    sparkles = sparkles.filter((s) => s.life > 0);
    for (const s of sparkles) {
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.life -= 0.012 * dt;
      ctx.globalAlpha = Math.max(0, s.life);
      ctx.fillStyle = s.life > 0.6 ? '#fff6cf' : '#f5c13d';
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.size * s.life + 0.3, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  };

  const drawCap = (s, fromBottom) => {
    const { heights, left, top } = s;
    if (!heights.some((h) => h > 0.4)) return;
    const col = s.width / heights.length;
    ctx.beginPath();
    ctx.moveTo(left, top);
    for (let i = 0; i < heights.length; i++) ctx.lineTo(left + i * col + col / 2, top - heights[i]);
    ctx.lineTo(left + s.width, top);
    if (fromBottom) ctx.lineTo(left + s.width, height);
    ctx.closePath();
    ctx.fillStyle = isDark ? 'rgba(245, 250, 255, 0.96)' : '#ffffff';
    ctx.shadowColor = isDark ? 'rgba(160, 200, 255, 0.5)' : 'rgba(50, 90, 150, 0.45)';
    ctx.shadowBlur = isDark ? 6 : 5;
    ctx.fill();
    ctx.shadowBlur = 0;
  };

  const tick = (now) => {
    frame = requestAnimationFrame(tick);
    if (document.hidden) {
      last = now;
      return;
    }
    const dt = Math.min(3, (now - last) / 16.67);
    last = now;
    updateWind(now, dt);
    ctx.clearRect(0, 0, width, height);

    for (const f of flakes) {
      const prevY = f.y;
      f.phase += f.swayFreq * dt;
      f.rot += f.spin * dt;
      f.twinkle += 0.05 * dt;

      if (mouse.active) {
        const dx = f.x - mouse.x;
        const dy = f.y - mouse.y;
        const dist2 = dx * dx + dy * dy;
        if (dist2 < 110 * 110 && dist2 > 1) {
          const force = (1 - Math.sqrt(dist2) / 110) * 0.9 * f.layer.z;
          const dist = Math.sqrt(dist2);
          f.pushX += (dx / dist) * force;
          f.pushY += (dy / dist) * force;
        }
      }
      f.pushX *= 0.92 ** dt;
      f.pushY *= 0.92 ** dt;

      f.x += (wind * (0.35 + f.layer.z) + Math.sin(f.phase) * f.sway + f.pushX) * dt;
      f.y += (f.vy * (1 + Math.abs(gust) * 0.08) + f.pushY) * dt;

      if (f.x < -20) f.x += width + 40;
      else if (f.x > width + 20) f.x -= width + 40;

      let landed = tryLand(f, prevY);
      if (!landed && ground && f.y > height - heightAt(ground, f.x)) {
        deposit(ground, f.x, f.size * 0.45);
        landed = true;
      }
      if (landed || f.y > height + 20) Object.assign(f, makeFlake(f.layer, true));

      const alpha = f.layer.alpha * (f.layer.crystal ? 0.75 + Math.sin(f.twinkle) * 0.25 : 1);
      ctx.globalAlpha = alpha;
      if (f.sprite) {
        const dim = f.sprite.width;
        ctx.save();
        ctx.translate(f.x, f.y);
        ctx.rotate(f.rot);
        ctx.drawImage(f.sprite, -dim / 2, -dim / 2);
        ctx.restore();
      } else {
        ctx.fillStyle = f.color;
        if (!isDark && !palette) {
          ctx.shadowColor = 'rgba(50, 100, 170, 0.7)';
          ctx.shadowBlur = 3;
        }
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.size, 0, TAU);
        ctx.fill();
        ctx.shadowBlur = 0;
      }
    }
    ctx.globalAlpha = 1;

    if (festive) {
      for (const s of surfaces) {
        settle(s, 0.00012 * dt);
        drawCap(s, false);
      }
      settle(ground, 0.0003 * dt);
      drawCap(ground, true);
      if (!sleigh && now > nextSleighAt) spawnSleigh(now);
      if (sleigh) drawSleigh(dt);
      drawSparkles(dt);
    }
  };

  resize();
  const surfaceTimer = setInterval(scanSurfaces, 2000);
  window.addEventListener('resize', resize);
  window.addEventListener('pointermove', onMove, { passive: true });
  document.addEventListener('pointerleave', onLeave);
  frame = requestAnimationFrame(tick);

  return {
    stop() {
      cancelAnimationFrame(frame);
      clearInterval(surfaceTimer);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onMove);
      document.removeEventListener('pointerleave', onLeave);
    },
    // DEV: gọi xe tuần lộc ngay để kiểm tra.
    sleighNow() {
      spawnSleigh(performance.now());
    },
  };
}
