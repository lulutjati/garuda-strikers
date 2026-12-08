// Synthesised sound effects with the Web Audio API: no audio files, no
// network. Everything is created lazily on the first user gesture, and every
// call is safe before that (or with audio unavailable): the game never depends
// on sound.
let ctx = null;
let muted = false;
let noiseBuffer = null;

function audio() {
  if (muted) return null;
  try {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

function noise(ac) {
  if (!noiseBuffer) {
    noiseBuffer = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
  }
  return noiseBuffer;
}

function burst({ freq = 800, dur = 0.12, type = 'sine', gain = 0.25, slide = 0 }) {
  const ac = audio();
  if (!ac) return;
  try {
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ac.currentTime);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), ac.currentTime + dur);
    g.gain.setValueAtTime(gain, ac.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
    osc.connect(g).connect(ac.destination);
    osc.start();
    osc.stop(ac.currentTime + dur + 0.02);
  } catch {
    // Sound is garnish: never let it break the game.
  }
}

function swell(dur, gain, filterFreq) {
  const ac = audio();
  if (!ac) return;
  try {
    const src = ac.createBufferSource();
    src.buffer = noise(ac);
    src.loop = true;
    const filter = ac.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    filter.Q.value = 0.8;
    const g = ac.createGain();
    g.gain.setValueAtTime(0.001, ac.currentTime);
    g.gain.exponentialRampToValueAtTime(gain, ac.currentTime + dur * 0.35);
    g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
    src.connect(filter).connect(g).connect(ac.destination);
    src.start();
    src.stop(ac.currentTime + dur + 0.05);
  } catch {
    // Sound is garnish.
  }
}

export const sound = {
  /** Unlock audio from a user gesture; call once on first input. */
  unlock() {
    audio();
  },
  toggleMute() {
    muted = !muted;
    return muted;
  },
  isMuted() {
    return muted;
  },
  kick(power = 1) {
    burst({ freq: 160, dur: 0.1, type: 'sine', gain: 0.3 * power, slide: -90 });
    burst({ freq: 900, dur: 0.05, type: 'triangle', gain: 0.12 * power, slide: -500 });
  },
  whistle(long = false) {
    burst({ freq: 2350, dur: long ? 0.55 : 0.18, type: 'square', gain: 0.07 });
    window.setTimeout(() => burst({ freq: 2350, dur: long ? 0.55 : 0.18, type: 'square', gain: 0.07 }), long ? 650 : 220);
  },
  goal() {
    swell(1.8, 0.22, 900);
    burst({ freq: 523, dur: 0.16, type: 'triangle', gain: 0.16 });
    window.setTimeout(() => burst({ freq: 659, dur: 0.16, type: 'triangle', gain: 0.16 }), 140);
    window.setTimeout(() => burst({ freq: 784, dur: 0.3, type: 'triangle', gain: 0.18 }), 280);
  },
  click() {
    burst({ freq: 660, dur: 0.06, type: 'triangle', gain: 0.12 });
  },
  save() {
    burst({ freq: 300, dur: 0.12, type: 'sawtooth', gain: 0.1, slide: 200 });
    swell(0.5, 0.08, 1400);
  },
};
