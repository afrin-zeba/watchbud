// Television sounds, made on the fly with Web Audio so there are no files to load.
const KEY = 'watchbud_sound';
let ctx;
let hiss;
let on = true;
try {
  on = localStorage.getItem(KEY) !== 'off';
} catch {
  // storage unavailable: sound just starts on
}

export const soundOn = () => on;

export function setSound(value) {
  on = value;
  try {
    localStorage.setItem(KEY, value ? 'on' : 'off');
  } catch {
    // not remembered next time
  }
}

/** Fade a source out over `length` seconds, starting `at` seconds from now. */
function strike(source, output, volume, length, at) {
  const t = ctx.currentTime + at;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(volume, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + length);
  output.connect(gain).connect(ctx.destination);
  source.start(t);
  source.stop(t + length);
}

function noise(frequency, volume, length, at = 0) {
  const source = ctx.createBufferSource();
  source.buffer = hiss;
  source.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = frequency;
  filter.Q.value = 0.6;
  source.connect(filter);
  strike(source, filter, volume, length, at);
}

function tone(from, to, volume, length, at = 0, type = 'sine') {
  const source = ctx.createOscillator();
  const t = ctx.currentTime + at;
  source.type = type;
  source.frequency.setValueAtTime(from, t);
  source.frequency.exponentialRampToValueAtTime(to, t + length);
  strike(source, source, volume, length, at);
}

const SOUNDS = {
  // a stiff plastic button
  click: () => (noise(3200, 0.22, 0.025), tone(190, 80, 0.16, 0.05)),
  // the dial clunks round and the picture is lost for a moment
  tune: () => (tone(130, 55, 0.22, 0.08), noise(2600, 0.16, 0.42, 0.03)),
  // a disc drops into its tray and spins up
  load: () => (tone(120, 48, 0.32, 0.14), noise(1400, 0.2, 0.05, 0.12), tone(90, 420, 0.035, 1.1, 0.2, 'triangle')),
  // one disc passing the next, or turning over
  turn: () => (noise(900, 0.16, 0.05), tone(150, 110, 0.07, 0.04)),
};

export function play(name) {
  // Browsers refuse audio until the visitor has clicked or typed.
  if (!on || navigator.userActivation?.hasBeenActive === false) return;
  try {
    if (!ctx) {
      ctx = new AudioContext();
      hiss = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const data = hiss.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    ctx.resume();
    SOUNDS[name]();
  } catch {
    // no audio device: the picture carries on without it
  }
}
