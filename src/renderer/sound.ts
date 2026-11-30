/** Small sound effects made on the fly with Web Audio, so there are no audio files to license. */
let ctx: AudioContext | null = null;
let enabled = true;

export function setSoundEnabled(on: boolean) {
  enabled = on;
}

function ac() {
  if (!ctx) ctx = new AudioContext();
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}

function tone(freq: number, dur: number, type: OscillatorType = 'sine', vol = 0.08, at = 0, slideTo?: number) {
  const c = ac();
  const t = c.currentTime + at;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  // short fade-in so notes start soft instead of clicking
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(c.destination);
  o.start(t);
  o.stop(t + dur + 0.02);
}

/** A bell-like note: a pure tone plus a quieter octave above it. */
function bell(freq: number, dur: number, vol: number, at = 0) {
  tone(freq, dur, 'sine', vol, at);
  tone(freq * 2, dur * 0.6, 'sine', vol * 0.35, at);
  tone(freq * 3.01, dur * 0.3, 'sine', vol * 0.12, at);
}

function noise(dur: number, freq: number, vol = 0.05, at = 0) {
  const c = ac();
  const t = c.currentTime + at;
  const buf = c.createBuffer(1, Math.floor(c.sampleRate * dur), c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
  const src = c.createBufferSource();
  src.buffer = buf;
  const f = c.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.value = freq;
  f.Q.value = 1.2;
  const g = c.createGain();
  g.gain.value = vol;
  src.connect(f).connect(g).connect(c.destination);
  src.start(t);
}

export const sfx = {
  /** Uncle Abdo reminds you to have a drink: a warm "ding-dong" and a glass clink. */
  offerChime() {
    if (!enabled) return;
    bell(784, 0.6, 0.07);
    bell(587, 0.9, 0.07, 0.22);
    tone(2600, 0.25, 'sine', 0.035, 0.62);
  },
  /** A teammate sent you a drink: three rising notes and a clink, like a small gift arriving. */
  drinkChime() {
    if (!enabled) return;
    bell(659, 0.45, 0.06);
    bell(880, 0.45, 0.06, 0.13);
    bell(1175, 0.8, 0.065, 0.26);
    tone(2600, 0.25, 'sine', 0.035, 0.5);
    tone(3900, 0.18, 'sine', 0.02, 0.51);
  },
  /** A teammate sent you a message: a soft quick double "pling". */
  messageChime() {
    if (!enabled) return;
    bell(1047, 0.35, 0.055);
    bell(1319, 0.5, 0.055, 0.11);
  },
  clink() {
    if (!enabled) return;
    tone(2600, 0.25, 'sine', 0.05);
    tone(3900, 0.18, 'sine', 0.03, 0.01);
  },
  pour() {
    if (!enabled) return;
    for (let i = 0; i < 6; i++) noise(0.18, 900 + i * 120, 0.05, i * 0.12);
  },
  sip() {
    if (!enabled) return;
    noise(0.22, 1500, 0.04);
  },
  steam() {
    if (!enabled) return;
    noise(0.7, 3500, 0.03);
  },
  whistle() {
    if (!enabled) return;
    tone(1800, 0.9, 'sine', 0.03, 0, 2100);
  },
  pop() {
    if (!enabled) return;
    tone(500, 0.08, 'triangle', 0.06, 0, 900);
  },
  step() {
    if (!enabled) return;
    noise(0.05, 400, 0.02);
  },
  stir() {
    if (!enabled) return;
    for (let i = 0; i < 4; i++) tone(3000 + (i % 2) * 300, 0.06, 'sine', 0.02, i * 0.18);
  },
};
