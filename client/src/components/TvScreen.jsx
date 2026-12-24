import { useReducedMotion } from 'framer-motion';
import { useEffect, useRef, useState } from 'react';
import { play, setSound, soundOn } from '../sound.js';

const pad = (n) => String(n).padStart(2, '0');

/** Real snow: random pixels for a moment, while the picture comes back underneath. */
function Static() {
  const ref = useRef(null);
  const still = useReducedMotion();
  useEffect(() => {
    if (still) return undefined;
    const canvas = ref.current;
    const ctx = canvas.getContext('2d');
    const image = ctx.createImageData(canvas.width, canvas.height);
    const pixels = new Uint32Array(image.data.buffer);
    const start = performance.now();
    let frame;
    const draw = (now) => {
      const done = Math.max(0, (now - start) / 480);
      for (let i = 0; i < pixels.length; i++) {
        const v = Math.random() * 190;
        pixels[i] = (255 << 24) | (v << 16) | (v << 8) | v;
      }
      ctx.putImageData(image, 0, 0);
      canvas.style.opacity = Math.max(0, 0.75 * (1 - done * done));
      if (done < 1) frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [still]);
  return <canvas ref={ref} width="320" height="180" className="tv-static" aria-hidden />;
}

/** The running tape counter along the bottom of the picture. */
function Counter() {
  const [s, setS] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setS((x) => x + 1), 1000);
    return () => clearInterval(t);
  }, []);
  return (
    <div className="z-10 flex shrink-0 justify-between px-5 pb-4 text-xs sm:px-10 sm:pb-6" aria-hidden>
      <span>▶ PLAY</span>
      <span>SP {[s / 3600, (s / 60) % 60, s % 60].map((n) => pad(Math.floor(n))).join(':')}</span>
    </div>
  );
}

/**
 * The television everything plays inside.
 * `channel` is { id, number, label }. `countdown` is the number on the quiz's film leader:
 * changing either one retunes the set.
 */
export default function TvScreen({ channel, countdown, label, onHome, onProfile, overlay, children }) {
  const [sound, setSoundState] = useState(soundOn);
  const tuned = `${channel.id}-${countdown}`;
  useEffect(() => play('tune'), [tuned]);

  const toggleSound = () => {
    setSound(!sound);
    setSoundState(!sound);
    play('click');
  };

  return (
    <div className="tv" onClickCapture={(e) => e.target.closest('button') && play('click')}>
      <div className="tv-screen" data-channel={channel.id}>
        <div key={tuned} className="tv-picture" aria-hidden>
          {channel.id === 'quiz' && <span>{countdown}</span>}
        </div>
        <header className="on-disc z-10 flex shrink-0 items-center justify-between gap-4 px-5 pt-3 text-xs uppercase sm:px-10 sm:pt-5">
          <button type="button" onClick={onHome} className="min-h-11 font-serif text-2xl normal-case leading-none">
            watchbud
          </button>
          <p className="min-w-0 flex-1 truncate text-center text-muted">{label}</p>
          <button type="button" onClick={toggleSound} className="min-h-11 uppercase hover:text-accent xl:hidden">
            {sound ? 'Mute' : 'Unmute'}
          </button>
          {onProfile && (
            <button type="button" onClick={onProfile} aria-label="Open profile" className="min-h-11 font-medium uppercase text-base text-[#ff6352] [text-shadow:0_0_10px_rgb(255_80_60/0.55)] hover:text-paper">
              Profile
            </button>
          )}
        </header>
        <main key={`main-${channel.id}`} className="no-scrollbar relative min-h-0 flex-1 overflow-y-auto">{children}</main>
        {channel.id !== 'results' && <Counter />}
        <p key={`osd-${channel.id}`} className="tv-osd" aria-hidden>{pad(channel.number)}</p>
        {overlay}
        <Static key={`static-${tuned}`} />
        <div className="tv-glass" aria-hidden />
      </div>

      {/* The front of the set, where there is room for it. */}
      <div className="tv-panel">
        <div className="tv-dial" style={{ '--turn': `${channel.number * 30}deg` }} aria-hidden>
          {Array.from({ length: 12 }, (_, i) => (
            <i key={i} style={{ '--at': `${i * 30}deg` }}>{i || 12}</i>
          ))}
          <b />
        </div>
        <button type="button" onClick={toggleSound} aria-label="Sound" aria-pressed={sound} className="tv-knob">
          <b aria-hidden />
          <span>{sound ? 'Volume' : 'Muted'}</span>
        </button>
        <div className="tv-speaker" aria-hidden />
        <p className="tv-badge" aria-hidden>
          <i /> watchbud
        </p>
      </div>
    </div>
  );
}
