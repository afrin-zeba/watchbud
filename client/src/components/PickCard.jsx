import { motion } from 'framer-motion';
import { useState } from 'react';

const runtimeLabel = (p) => {
  if (p.media_type === 'tv') return p.seasons ? `${p.seasons} season${p.seasons > 1 ? 's' : ''}` : 'Series';
  if (!p.runtime) return 'Movie';
  const h = Math.floor(p.runtime / 60);
  const m = p.runtime % 60;
  return h ? `${h}h ${m}m` : `${m}m`;
};

export default function PickCard({ pick, index, onFeedback }) {
  const [state, setState] = useState('idle'); // idle | askLiked | saved
  const hue = (pick.tmdb_id * 47) % 360;

  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: 30, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, scale: 0.85, y: -20 }}
      transition={{ type: 'spring', stiffness: 260, damping: 26, delay: index * 0.08 }}
      className="flex w-[84vw] max-w-sm shrink-0 snap-center flex-col overflow-hidden rounded-3xl border border-line bg-surface shadow-xl shadow-black/40 sm:w-auto sm:max-w-none"
    >
      <div className="relative aspect-[5/4] sm:aspect-square">
        {pick.poster ? (
          <img src={pick.poster} alt={`${pick.title} poster`} className="h-full w-full object-cover object-top" loading="lazy" />
        ) : (
          <div
            className="flex h-full w-full items-center justify-center text-7xl font-extrabold text-white/25"
            style={{ background: `linear-gradient(140deg, hsl(${hue} 60% 32%), hsl(${(hue + 60) % 360} 55% 16%))` }}
            aria-hidden
          >
            {pick.title[0]}
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-surface via-surface/20 to-transparent" />
        {pick.rating && (
          <div className="absolute right-3 top-3 flex items-center gap-1.5 rounded-full bg-black/70 px-3 py-1.5 text-sm font-semibold backdrop-blur">
            <span className="text-gold" aria-hidden>★</span>
            {pick.rating.value.toFixed(1)}
            <span className="text-xs font-normal text-muted">{pick.rating.source}</span>
          </div>
        )}
        <div className="absolute inset-x-0 bottom-0 p-4">
          <h2 className="text-xl font-bold leading-tight">{pick.title}</h2>
          <p className="mt-0.5 text-sm text-muted">
            {[pick.year, runtimeLabel(pick)].filter(Boolean).join(' · ')}
          </p>
        </div>
      </div>

      <div className="flex flex-1 flex-col gap-3 p-4 pt-2">
        <div className="flex flex-wrap gap-1.5">
          {pick.genres.slice(0, 3).map((g) => (
            <span key={g} className="rounded-full border border-line px-2.5 py-0.5 text-xs text-muted">
              {g}
            </span>
          ))}
        </div>

        <p className="text-sm leading-relaxed text-white/85">{pick.plot}</p>

        {pick.why && (
          <p className="rounded-2xl border border-accent/25 bg-accent/10 px-3 py-2 text-sm text-white/90">
            <span className="font-semibold text-accent">Why you: </span>
            {pick.why}
          </p>
        )}

        {pick.platforms.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
            <span>Watch on</span>
            {pick.platforms.slice(0, 3).map((p) => (
              <span key={p.id} className="inline-flex items-center gap-1.5 rounded-full bg-raised py-1 pl-1 pr-2.5 text-white">
                {p.logo ? (
                  <img src={p.logo} alt="" className="h-5 w-5 rounded-full" />
                ) : (
                  <span className="accent-gradient h-5 w-5 rounded-full" aria-hidden />
                )}
                {p.name}
              </span>
            ))}
          </div>
        )}

        <div className="mt-auto pt-1">
          {state === 'askLiked' ? (
            <div className="flex items-center gap-2">
              <span className="flex-1 text-sm text-muted">Did you like it?</span>
              <button type="button" onClick={() => onFeedback(pick, 'seen', true)} className="min-h-11 rounded-xl border border-line bg-raised px-4 text-sm hover:border-accent">
                👍 Yes
              </button>
              <button type="button" onClick={() => onFeedback(pick, 'seen', false)} className="min-h-11 rounded-xl border border-line bg-raised px-4 text-sm hover:border-accent">
                👎 No
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                disabled={state === 'saved'}
                onClick={() => {
                  setState('saved');
                  onFeedback(pick, 'save');
                }}
                className={`min-h-11 rounded-xl text-sm font-semibold ${
                  state === 'saved' ? 'border border-accent text-accent' : 'accent-gradient text-ink'
                }`}
              >
                {state === 'saved' ? '✓ Saved' : '+ Save'}
              </button>
              <button type="button" onClick={() => setState('askLiked')} className="min-h-11 rounded-xl border border-line bg-raised text-sm hover:border-muted">
                Seen it
              </button>
              <button type="button" onClick={() => onFeedback(pick, 'not_for_me')} className="min-h-11 rounded-xl border border-line bg-raised text-sm hover:border-muted">
                Not for me
              </button>
            </div>
          )}
        </div>
      </div>
    </motion.article>
  );
}
