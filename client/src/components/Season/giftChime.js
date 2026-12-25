// Chuông nhỏ tổng hợp bằng Web Audio — không file, không giấy phép.
// Quà càng hiếm, chuỗi nốt càng dài và cao.
const NOTES = {
  common: [659.25, 783.99, 1046.5],
  rare: [587.33, 739.99, 880, 1174.66],
  epic: [523.25, 659.25, 783.99, 1046.5, 1318.51],
  legendary: [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98, 2093],
};

// Ngũ cung (Đô Rê Fa Son La) cho lì xì Tết: [tần số, nhịp vào tính bằng giây].
const [DO, RE, FA, SON, LA, DO2, RE2, FA2] = [523.25, 587.33, 698.46, 783.99, 880, 1046.5, 1174.66, 1396.91];
const TET_TUNES = {
  common: [[DO, 0], [FA, 0.14], [SON, 0.28], [DO2, 0.42]],
  rare: [[RE, 0], [FA, 0.13], [SON, 0.26], [LA, 0.39], [RE2, 0.58]],
  epic: [[DO, 0], [RE, 0.05], [FA, 0.1], [SON, 0.15], [LA, 0.34], [DO2, 0.48], [LA, 0.62], [RE2, 0.78]],
  legendary: [[DO, 0], [RE, 0.05], [FA, 0.1], [SON, 0.15], [LA, 0.2], [DO2, 0.4], [LA, 0.54], [SON, 0.68], [DO2, 0.82], [RE2, 0.98], [FA2, 1.16]],
};

// Năm mới: chuông đồng hồ điểm rồi tới chuỗi nốt đi lên.
const NEWYEAR_TUNES = {
  common: { strikes: 1, notes: [783.99, 987.77, 1174.66] },
  rare: { strikes: 1, notes: [783.99, 987.77, 1174.66, 1567.98] },
  epic: { strikes: 2, notes: [587.33, 783.99, 987.77, 1174.66, 1567.98] },
  legendary: { strikes: 3, notes: [587.33, 783.99, 987.77, 1174.66, 1567.98, 1975.53, 2349.32] },
};

let context;

const tone = (at, { type = 'sine', from, to = from, glide = 0, level, attack = 0.005, decay }) => {
  const osc = context.createOscillator();
  const gain = context.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(from, at);
  if (to !== from) osc.frequency.exponentialRampToValueAtTime(to, at + glide);
  gain.gain.setValueAtTime(0, at);
  gain.gain.linearRampToValueAtTime(level, at + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + decay);
  osc.connect(gain).connect(context.destination);
  osc.start(at);
  osc.stop(at + decay + 0.1);
};

// Dây đàn tranh: gảy hơi cao rồi nhả về đúng nốt, kèm một bồi âm quãng tám.
const playTet = (rarity, start) => {
  const tune = TET_TUNES[rarity] || TET_TUNES.common;
  tone(start, { from: 150, to: 62, glide: 0.16, level: 0.18, decay: 0.4 });
  tune.forEach(([freq, beat], index) => {
    const at = start + 0.06 + beat;
    const last = index === tune.length - 1;
    tone(at, { type: 'triangle', from: freq * 1.025, to: freq, glide: 0.05, level: 0.13, decay: last ? 1.7 : 0.8 });
    tone(at, { from: freq * 2, level: 0.04, attack: 0.003, decay: last ? 1.1 : 0.4 });
  });
};

const playNewYear = (rarity, start) => {
  const { strikes, notes } = NEWYEAR_TUNES[rarity] || NEWYEAR_TUNES.common;
  for (let i = 0; i < strikes; i++) {
    // Bồi âm lệch của chuông đồng: tiếng ngân dài ở nốt thấp, tiếng gõ tắt nhanh ở nốt cao.
    for (const [mult, level, decay] of [[1, 0.13, 2], [2.01, 0.05, 1.3], [2.76, 0.035, 0.8], [5.4, 0.015, 0.25]]) {
      tone(start + i * 0.36, { from: 392 * mult, level: level / (1 + i * 0.3), attack: 0.003, decay });
    }
  }
  notes.forEach((freq, index) => {
    const at = start + 0.16 + (strikes - 1) * 0.36 + index * 0.085;
    tone(at, { from: freq, level: 0.1, attack: 0.01, decay: 1.1 });
    tone(at, { type: 'triangle', from: freq * 2, level: 0.025, attack: 0.01, decay: 0.7 });
  });
};

export function playGiftChime(rarity = 'common', event = 'christmas') {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    if (!context || context.state === 'closed') context = new AudioCtx();
    if (context.state === 'suspended') context.resume();
    const start = context.currentTime + 0.02;
    if (event === 'tet' || event === 'newyear') {
      (event === 'tet' ? playTet : playNewYear)(rarity, start);
      return;
    }
    const notes = NOTES[rarity] || NOTES.common;
    notes.forEach((freq, index) => {
      const at = start + index * 0.085;
      for (const [type, mult, level] of [['sine', 1, 0.16], ['triangle', 2, 0.04]]) {
        const osc = context.createOscillator();
        const gain = context.createGain();
        osc.type = type;
        osc.frequency.value = freq * mult;
        gain.gain.setValueAtTime(0, at);
        gain.gain.linearRampToValueAtTime(level, at + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.0001, at + 1.1);
        osc.connect(gain).connect(context.destination);
        osc.start(at);
        osc.stop(at + 1.2);
      }
    });
  } catch {
    /* không có âm thanh cũng không sao */
  }
}
