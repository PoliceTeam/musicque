import { drawPetal } from './petalEngine';

// Pháo giấy + sao lấp lánh vẽ trên một canvas phủ toàn màn hình.
// burst(): nổ một lần từ tâm hộp quà; rain(): mưa vàng liên tục cho quà hiếm.
// fireworks(): pháo hoa nhiều đợt cho Năm mới; petals(): cánh mai, cánh đào và đồng xu cho lì xì Tết.

const TAU = Math.PI * 2;

const rand = (min, max) => min + Math.random() * (max - min);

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

/** Pháo hoa: quả pháo bay lên, nổ thành chùm tia để lại vệt. `big` thì bắn mãi tới khi đóng. */
function createFireworks(getSize) {
  let queue = [];
  let shells = [];
  let sparks = [];
  let endless = null;

  const explode = (x, y, colors, power = 1) => {
    const main = colors[Math.floor(Math.random() * colors.length)];
    const accent = colors[Math.floor(Math.random() * colors.length)];
    const ring = Math.random() < 0.28;
    const count = Math.round((ring ? 52 : 104) * power);
    const reach = rand(8, 11) * power;
    for (let i = 0; i < count; i++) {
      const angle = ring ? (i / count) * TAU : Math.random() * TAU;
      // Rải đều trên mặt cầu rồi chiếu xuống phẳng, nên chùm pháo tròn và có chiều sâu.
      const depth = ring ? 1 : Math.sqrt(1 - rand(-1, 1) ** 2);
      const speed = reach * depth * rand(0.92, 1.05);
      sparks.push({
        x, y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed * (ring ? 0.55 : 1),
        life: 1,
        decay: rand(0.009, 0.015) / Math.sqrt(power),
        color: i % 4 === 0 ? accent : main,
        width: rand(1.8, 3.2),
      });
    }
    sparks.push({ x, y, vx: 0, vy: 0, life: 1, decay: 0.09, color: '#ffffff', glow: 26 * power });
  };

  const launch = (colors, now) => {
    const { width, height } = getSize();
    // Nổ hai bên và phía trên, chừa giữa màn hình cho món quà và chữ.
    const side = Math.random() < 0.5 ? rand(0.08, 0.34) : rand(0.66, 0.92);
    const y = height * rand(0.12, 0.46);
    shells.push({ x: width * side + rand(-60, 60), x1: width * side, y0: height, y1: y, start: now, ms: rand(420, 620), colors });
  };

  return {
    start(x, y, colors, { big, now }) {
      explode(x, y, colors, big ? 1.7 : 1.35);
      const total = big ? 14 : 8;
      for (let i = 0; i < total; i++) queue.push({ at: now + 120 + i * 190 + rand(0, 110), colors });
      if (big) endless = { colors, at: now + 120 + total * 190 + 300 };
    },
    draw(ctx, now, dt) {
      if (!queue.length && !shells.length && !sparks.length && !endless) return;
      queue = queue.filter((item) => {
        if (now < item.at) return true;
        launch(item.colors, now);
        return false;
      });
      if (endless && now >= endless.at) {
        launch(endless.colors, now);
        endless.at = now + rand(380, 900);
      }
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      shells = shells.filter((shell) => {
        const t = Math.min(1, (now - shell.start) / shell.ms);
        const at = (k) => {
          const eased = 1 - (1 - k) ** 2;
          return [shell.x + (shell.x1 - shell.x) * eased, shell.y0 + (shell.y1 - shell.y0) * eased];
        };
        if (t >= 1) {
          explode(shell.x1, shell.y1, shell.colors, rand(0.8, 1.15));
          return false;
        }
        ctx.globalAlpha = 0.85;
        ctx.strokeStyle = '#ffe9b0';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(...at(Math.max(0, t - 0.07)));
        ctx.lineTo(...at(t));
        ctx.stroke();
        return true;
      });
      sparks = sparks.filter((spark) => spark.life > 0);
      for (const spark of sparks) {
        const drag = 0.955 ** dt;
        spark.vx *= drag;
        spark.vy = spark.vy * drag + 0.045 * dt;
        spark.x += spark.vx * dt;
        spark.y += spark.vy * dt;
        spark.life -= spark.decay * dt;
        const life = Math.max(0, spark.life);
        if (spark.glow) {
          ctx.globalAlpha = life * 0.5;
          ctx.fillStyle = spark.color;
          ctx.beginPath();
          ctx.arc(spark.x, spark.y, spark.glow * (1.6 - life * 0.6), 0, TAU);
          ctx.fill();
          continue;
        }
        // Gần tắt thì nhấp nháy như tàn pháo.
        ctx.globalAlpha = life < 0.4 && Math.random() < 0.35 ? life * 0.4 : Math.min(1, life * 1.5);
        ctx.strokeStyle = spark.color;
        ctx.lineWidth = spark.width * (0.4 + life * 0.6);
        ctx.beginPath();
        ctx.moveTo(spark.x - spark.vx * 4.2, spark.y - spark.vy * 4.2);
        ctx.lineTo(spark.x, spark.y);
        ctx.stroke();
      }
      ctx.restore();
    },
  };
}

/** Cánh mai, cánh đào và đồng xu phun từ miệng bao lì xì rồi liệng xuống. `big` thì rơi thêm từ trên cao. */
function createPetalBurst(getSize) {
  let pending = null;
  let items = [];
  let raining = false;

  const petal = (x, y, vx, vy) => ({
    x, y, vx, vy,
    kind: Math.random() < 0.6 ? 'mai' : 'dao',
    flower: Math.random() < 0.14,
    size: rand(13, 23),
    rot: rand(0, TAU),
    spin: rand(-0.05, 0.05),
    flip: rand(0, TAU),
    flipSpeed: rand(0.05, 0.13),
    sway: rand(0, TAU),
    fall: rand(1, 1.9),
  });

  const fire = ({ x, y, big }) => {
    const fan = (spread, min, max) => {
      const angle = -Math.PI / 2 + rand(-spread, spread) * rand(0.35, 1);
      const speed = rand(min, max);
      return [Math.cos(angle) * speed, Math.sin(angle) * speed];
    };
    for (let i = 0; i < (big ? 130 : 78); i++) {
      const [vx, vy] = fan(1.25, 5, 19);
      items.push(petal(x + rand(-50, 50), y, vx * 1.6, vy));
    }
    for (let i = 0; i < (big ? 26 : 10); i++) {
      const [vx, vy] = fan(0.95, 9, 17);
      items.push({ coin: true, x: x + rand(-40, 40), y, vx, vy, size: rand(9, 13), rot: rand(-0.5, 0.5), spin: rand(-0.04, 0.04), flip: rand(0, TAU), flipSpeed: rand(0.14, 0.26) });
    }
    raining = big;
  };

  const drawCoin = (ctx, coin) => {
    const turn = Math.cos(coin.flip);
    ctx.save();
    ctx.translate(coin.x, coin.y);
    ctx.rotate(coin.rot);
    ctx.scale(Math.max(0.14, Math.abs(turn)), 1);
    ctx.fillStyle = '#c98a14';
    ctx.beginPath();
    ctx.arc(0, 0, coin.size, 0, TAU);
    ctx.fill();
    ctx.fillStyle = turn > 0 ? '#f5c13d' : '#e3a92a';
    ctx.beginPath();
    ctx.arc(0, 0, coin.size * 0.8, 0, TAU);
    ctx.fill();
    // Lỗ vuông của đồng xu xưa
    ctx.fillStyle = '#9b5a0c';
    ctx.fillRect(-coin.size * 0.24, -coin.size * 0.24, coin.size * 0.48, coin.size * 0.48);
    ctx.restore();
  };

  return {
    start(x, y, { big, now, delay }) {
      pending = { x, y, big, at: now + delay };
    },
    draw(ctx, now, dt) {
      if (pending && now >= pending.at) {
        fire(pending);
        pending = null;
      }
      if (!items.length && !raining) return;
      const { width, height } = getSize();
      // Hoa rơi thêm chỉ ở hai bên, giữa màn hình là chữ.
      if (raining && items.length < 70 && Math.random() < 0.22 * dt) {
        const x = Math.random() < 0.5 ? rand(0, 0.3) : rand(0.7, 1);
        items.push(petal(width * x, -24, 0, rand(0.5, 1.5)));
      }
      items = items.filter((item) => item.y < height + 40);
      ctx.save();
      for (const item of items) {
        item.rot += item.spin * dt;
        item.flip += item.flipSpeed * dt;
        if (item.coin) {
          item.vx *= 0.99 ** dt;
          item.vy += 0.42 * dt;
          item.x += item.vx * dt;
          item.y += item.vy * dt;
          drawCoin(ctx, item);
          continue;
        }
        // Lực cản lớn nên cánh hoa bật ra nhanh rồi hãm lại, sau đó liệng xuống đều.
        item.vx *= 0.955 ** dt;
        item.vy += (item.fall - item.vy) * (1 - 0.955 ** dt);
        item.sway += 0.03 * dt;
        item.x += (item.vx + Math.sin(item.sway) * 0.9) * dt;
        item.y += item.vy * dt;
        // Bung xong thì cánh xoay chậm lại, không quay tít suốt đường rơi.
        item.flipSpeed += (0.035 - item.flipSpeed) * 0.012 * dt;
        drawPetal(ctx, item);
      }
      ctx.restore();
    },
  };
}

export function createGiftBurst(canvas) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return { burst() {}, rain() {}, fireworks() {}, petals() {}, stop() {} };

  let width = 0;
  let height = 0;
  let particles = [];
  let frame = 0;
  let rainColors = null;
  let last = performance.now();
  const size = () => ({ width, height });
  const fireworks = createFireworks(size);
  const petals = createPetalBurst(size);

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
    fireworks.draw(ctx, now, dt);
    petals.draw(ctx, now, dt);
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
    fireworks(x, y, colors, big) {
      fireworks.start(x, y, colors, { big, now: performance.now() });
    },
    petals(x, y, big, delay = 0) {
      petals.start(x, y, { big, delay, now: performance.now() });
    },
    stop() {
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', resize);
      particles = [];
    },
  };
}
