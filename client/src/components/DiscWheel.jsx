import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { useEffect, useRef, useState } from 'react';
import { hues } from '../discLabel.js';
import { createDiscs } from '../discs.js';
import { play } from '../sound.js';
import { Actions, SpecSheet } from './PickCard.jsx';

const STEP = 0.5; // screens of scrolling between one disc and the next
const keyOf = (p) => `${p.media_type}:${p.tmdb_id}`;
const pad = (n) => String(n).padStart(2, '0');

export default function DiscWheel({ picks, onFeedback }) {
  const ref = useRef(null);
  const slot = useRef(null);
  const discs = useRef(null);
  const press = useRef(null);
  const flat = useReducedMotion();
  const [front, setFront] = useState(0);
  const [flipped, setFlipped] = useState(null); // key of the turned-over disc
  const [saved, setSaved] = useState(new Set());

  const active = Math.min(front, picks.length - 1);
  const pick = picks[active];
  const key = keyOf(pick);
  const flip = () => {
    setFlipped(flipped === key ? null : key);
    play('turn');
  };
  const go = (i) => {
    const el = ref.current;
    const to = Math.max(0, Math.min(picks.length - 1, i));
    el.scrollTo({ top: to * el.clientHeight * STEP, behavior: flat ? 'auto' : 'smooth' });
  };

  useEffect(() => {
    press.current = (i) => (i === active ? flip() : go(i));
  });

  useEffect(() => {
    // The button that led here is gone, so give the arrow keys somewhere to land.
    ref.current.focus({ preventScroll: true });
    play('load');
  }, []);

  useEffect(() => {
    discs.current = createDiscs({
      scroller: ref.current,
      slot: slot.current,
      step: STEP,
      flat,
      onFront: (i) => {
        setFront(i);
        setFlipped(null);
        play('turn');
      },
      onPress: (i) => press.current(i),
    });
    return () => discs.current.destroy();
  }, [flat]);

  useEffect(() => discs.current.update({ picks, keyOf, flipped }), [picks, flipped, flat]);

  const onKeyDown = (e) => {
    if (e.key === 'ArrowRight') go(active + 1);
    else if (e.key === 'ArrowLeft') go(active - 1);
    else if (e.key === ' ' && e.target === e.currentTarget) flip();
    else return;
    e.preventDefault();
  };

  // Its own small size: sharing a URL with the label would let the browser cache a copy the canvas may not read.
  const glow = (pick.disc?.art[0] || pick.poster)?.replace(/\/w\d+\//, '/w92/');
  return (
    <div
      ref={ref}
      tabIndex={0}
      role="region"
      aria-label="Your discs. Left and right arrows change disc, Space flips it."
      onKeyDown={onKeyDown}
      className="group no-scrollbar relative h-full snap-y snap-mandatory overflow-y-auto [container-type:size] focus-visible:outline-none"
    >
      <div className="relative" style={{ height: `${100 + (picks.length - 1) * STEP * 100}cqh` }}>
        {/* Keyed by position: deleting the marker the browser is snapped to would throw the scroll back to the start. */}
        {picks.map((_, i) => (
          <div key={i} className="absolute h-px w-px snap-start" style={{ top: `${i * STEP * 100}cqh` }} />
        ))}

        <div className="sticky top-0 flex h-[100cqh] flex-col overflow-hidden px-5 sm:px-10">
          <AnimatePresence>
            <motion.div
              key={key}
              aria-hidden
              initial={{ opacity: 0 }}
              animate={{ opacity: 0.3 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.7 }}
              className="absolute inset-x-[22%] inset-y-[24%] -z-10 bg-cover bg-center blur-3xl"
              style={{ backgroundImage: glow ? `url(${glow})` : `linear-gradient(140deg, ${hues(pick)})` }}
            />
          </AnimatePresence>

          {/* The discs are drawn over the whole screen; this only keeps their place. */}
          <div ref={slot} className="min-h-0 flex-1" />

          <SpecSheet key={`${key}-${flipped === key}`} pick={pick} flipped={flipped === key} />
          <p className="sr-only" aria-live="polite">
            {pick.title}, {active + 1} of {picks.length}. {flipped === key && pick.plot}
          </p>
          <Actions
            key={key}
            pick={pick}
            counter={`${pad(active + 1)} / ${pad(picks.length)}`}
            flipped={flipped === key}
            onFlip={flip}
            saved={saved.has(key)}
            onFeedback={(p, action, liked) => {
              if (action === 'save') setSaved(new Set(saved).add(key));
              onFeedback(p, action, liked);
            }}
          />
        </div>
      </div>
    </div>
  );
}
