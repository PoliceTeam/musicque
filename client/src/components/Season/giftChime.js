// Chuông nhỏ tổng hợp bằng Web Audio — không file, không giấy phép.
// Quà càng hiếm, chuỗi nốt càng dài và cao.
const NOTES = {
  common: [659.25, 783.99, 1046.5],
  rare: [587.33, 739.99, 880, 1174.66],
  epic: [523.25, 659.25, 783.99, 1046.5, 1318.51],
  legendary: [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98, 2093],
};

let context;

export function playGiftChime(rarity = 'common') {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    if (!context || context.state === 'closed') context = new AudioCtx();
    if (context.state === 'suspended') context.resume();
    const start = context.currentTime + 0.02;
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
