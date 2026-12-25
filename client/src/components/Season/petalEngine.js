// Hoa mai, hoa đào rơi ngày Tết: cánh vẽ sẵn ra sprite, mỗi frame chỉ drawImage.
// Mật độ cố ý thưa để không che chữ bên dưới; gió đổi hướng từ từ, thỉnh thoảng có một đợt mạnh.

const TAU = Math.PI * 2;
const SPRITE_SIZE = 40; // cỡ sprite tính theo px CSS, vẽ ở 2x cho nét

const LAYERS = [
  { z: 0.45, share: 0.4, size: [8, 11], speed: [0.35, 0.55], alpha: 0.6 },
  { z: 0.75, share: 0.35, size: [12, 15], speed: [0.55, 0.8], alpha: 0.85 },
  { z: 1, share: 0.25, size: [16, 20], speed: [0.8, 1.1], alpha: 1 },
];

export const PETAL_COLORS = {
  mai: { face: '#f7c843', back: '#dd9f1f', edge: '#cf9116', core: '#c0562d' },
  dao: { face: '#f79bb0', back: '#de6f8b', edge: '#d8637f', core: '#a8324f' },
};

const rand = (min, max) => min + Math.random() * (max - min);

/** Số cánh theo diện tích cửa sổ: khoảng 20 cánh ở 1440×900. */
export const petalCount = (width, height) => Math.max(10, Math.min(32, Math.round((width * height) / 62000)));

/**
 * Đẩy một cánh đi `dt` khung hình (1 = 16,67ms). Cánh nằm ngang thì liệng ngang và rơi chậm,
 * nghiêng dọc thì rơi nhanh, nên đường rơi lắc lư mềm thay vì thẳng tuột.
 */
export const stepPetal = (petal, wind, dt) => {
  petal.flip += petal.flipSpeed * dt;
  petal.sway += petal.swaySpeed * dt;
  petal.rot += (petal.spin + wind * 0.004) * dt;
  const open = Math.abs(Math.cos(petal.flip));
  petal.x += (wind * petal.z + Math.sin(petal.sway) * petal.glide * (0.4 + open * 0.6)) * dt;
  petal.y += petal.fall * (1.25 - open * 0.45) * dt;
  return petal;
};

/** Gió: trôi dần về `target`, đợt mạnh `gust` tự tắt. */
export const stepWind = (state, dt) => {
  state.gust *= 0.988 ** dt;
  state.value += (state.target + state.gust - state.value) * Math.min(1, 0.012 * dt);
  return state;
};

const petalPath = (ctx, kind) => {
  ctx.beginPath();
  ctx.moveTo(0, 15);
  if (kind === 'mai') {
    // Cánh mai tròn đầu
    ctx.bezierCurveTo(-13, 9, -15, -8, -6, -14);
    ctx.bezierCurveTo(-3, -16, 3, -16, 6, -14);
    ctx.bezierCurveTo(15, -8, 13, 9, 0, 15);
  } else {
    // Cánh đào khuyết nhẹ ở đầu cánh
    ctx.bezierCurveTo(-12, 8, -14, -9, -6, -15);
    ctx.bezierCurveTo(-3, -16, -1, -14, 0, -11);
    ctx.bezierCurveTo(1, -14, 3, -16, 6, -15);
    ctx.bezierCurveTo(14, -9, 12, 8, 0, 15);
  }
  ctx.closePath();
};

const sprite = (draw) => {
  const canvas = document.createElement('canvas');
  canvas.width = SPRITE_SIZE * 2;
  canvas.height = SPRITE_SIZE * 2;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;
  ctx.scale(2, 2);
  ctx.translate(SPRITE_SIZE / 2, SPRITE_SIZE / 2);
  draw(ctx);
  return canvas;
};

const petalSprite = (kind, fill) => sprite((ctx) => {
  const color = PETAL_COLORS[kind];
  petalPath(ctx, kind);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = color.edge;
  ctx.lineWidth = 1.2;
  ctx.stroke();
  // Gân giữa cánh
  ctx.beginPath();
  ctx.moveTo(0, 12);
  ctx.quadraticCurveTo(1.5, 3, 0, -5);
  ctx.lineWidth = 1.4;
  ctx.lineCap = 'round';
  ctx.stroke();
});

const flowerSprite = (kind) => sprite((ctx) => {
  const color = PETAL_COLORS[kind];
  for (let i = 0; i < 5; i++) {
    ctx.save();
    ctx.rotate((i * TAU) / 5);
    ctx.translate(0, -10);
    ctx.scale(0.62, 0.6);
    petalPath(ctx, kind);
    ctx.fillStyle = color.face;
    ctx.fill();
    ctx.strokeStyle = color.edge;
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.restore();
  }
  ctx.fillStyle = color.core;
  ctx.beginPath();
  ctx.arc(0, 0, 3, 0, TAU);
  ctx.fill();
  for (let i = 0; i < 5; i++) {
    const a = ((i + 0.5) * TAU) / 5 - Math.PI / 2;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * 6, Math.sin(a) * 6, 1.1, 0, TAU);
    ctx.fill();
  }
});

let cache;
/** Sprite dùng chung cho hoa rơi và hiệu ứng mở lì xì: mỗi loài có mặt trên, mặt dưới và bông nguyên. */
export const petalSprites = () => {
  cache ||= Object.fromEntries(Object.entries(PETAL_COLORS).map(([kind, color]) => [kind, {
    face: petalSprite(kind, color.face),
    back: petalSprite(kind, color.back),
    flower: flowerSprite(kind),
  }]));
  return cache;
};

/** Vẽ một cánh đang lật: bề ngang co theo cos, qua cạnh thì đổi sang mặt dưới. */
export const drawPetal = (ctx, petal) => {
  const flip = Math.cos(petal.flip);
  const set = petalSprites()[petal.kind];
  ctx.save();
  ctx.translate(petal.x, petal.y);
  ctx.rotate(petal.rot);
  // Bông nguyên chỉ nghiêng nhẹ, không lật hẳn
  if (petal.flower) ctx.scale(1, 0.82 + flip * 0.18);
  else ctx.scale(Math.max(0.12, Math.abs(flip)), 1);
  const dim = petal.size * (petal.flower ? 1.9 : 1.25);
  ctx.drawImage(petal.flower ? set.flower : flip >= 0 ? set.face : set.back, -dim / 2, -dim / 2, dim, dim);
  ctx.restore();
};

export function createPetals(canvas, { isDark = false } = {}) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return { stop() {} };

  let width = 0;
  let height = 0;
  let frame = 0;
  let last = performance.now();
  let petals = [];
  let nextWindAt = 0;
  const wind = { value: 0.2, target: 0.3, gust: 0 };

  const makePetal = (layer, anywhere) => ({
    layer,
    z: layer.z,
    kind: Math.random() < 0.58 ? 'mai' : 'dao',
    flower: layer.z === 1 && Math.random() < 0.3,
    x: rand(-40, width + 40),
    y: anywhere ? rand(-20, height) : rand(-90, -24),
    size: rand(...layer.size),
    fall: rand(...layer.speed),
    glide: rand(0.35, 0.95) * layer.z,
    sway: rand(0, TAU),
    swaySpeed: rand(0.012, 0.024),
    rot: rand(0, TAU),
    spin: rand(-0.012, 0.012),
    flip: rand(0, TAU),
    flipSpeed: rand(0.018, 0.042),
  });

  const resize = () => {
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = width * ratio;
    canvas.height = height * ratio;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    const total = petalCount(width, height);
    petals = LAYERS.flatMap((layer) => Array.from({ length: Math.round(total * layer.share) }, () => makePetal(layer, true)));
  };

  const tick = (now) => {
    frame = requestAnimationFrame(tick);
    if (document.hidden) {
      last = now;
      return;
    }
    const dt = Math.min(3, (now - last) / 16.67);
    last = now;
    if (now > nextWindAt) {
      wind.target = rand(-0.35, 0.7);
      nextWindAt = now + rand(5000, 10000);
      if (Math.random() < 0.3) wind.gust = rand(1.4, 2.4) * (Math.random() < 0.7 ? 1 : -1);
    }
    stepWind(wind, dt);

    ctx.clearRect(0, 0, width, height);
    petals.forEach((petal, index) => {
      stepPetal(petal, wind.value, dt);
      if (petal.x < -50) petal.x += width + 100;
      else if (petal.x > width + 50) petal.x -= width + 100;
      if (petal.y > height + 24) petals[index] = makePetal(petal.layer, false);
      ctx.globalAlpha = petal.layer.alpha * (isDark ? 0.9 : 1);
      drawPetal(ctx, petal);
    });
    ctx.globalAlpha = 1;
  };

  resize();
  window.addEventListener('resize', resize);
  frame = requestAnimationFrame(tick);

  return {
    stop() {
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', resize);
    },
    // DEV: thổi một đợt gió ngay để kiểm tra.
    gustNow(power = 2.4) {
      wind.gust = power;
    },
  };
}
