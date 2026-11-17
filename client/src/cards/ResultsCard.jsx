import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useState } from 'react';
import PickCard from '../components/PickCard.jsx';
import { Button, ErrorNote } from '../components/ui.jsx';

const BASIC_NOTES = {
  no_access: 'These are ranked by rating. Add your own Anthropic key to get picks matched to your taste.',
  limit: 'Today’s personalised picks are used up, so these are ranked by rating. Come back tomorrow, or use your own key.',
  bad_key: 'Anthropic rejected your key, so these are ranked by rating instead.',
  timeout: 'Matching these to your taste took too long, so they are ranked by rating instead. Try again for a tailored set.',
  unavailable: 'Personalised matching is unavailable right now, so these are ranked by rating instead.',
};

const WAITING = [
  'Checking what’s on your platforms…',
  'Reading your taste…',
  'Skipping the stuff you’ve seen…',
  'Narrowing it down…',
];

function Loading() {
  const [i, setI] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setI((x) => (x + 1) % WAITING.length), 1800);
    return () => clearInterval(t);
  }, []);
  return (
    <div>
      <AnimatePresence mode="wait">
        <motion.p
          key={i}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          className="mb-6 text-center text-lg text-muted"
          role="status"
        >
          {WAITING[i]}
        </motion.p>
      </AnimatePresence>
      <div className="no-scrollbar flex gap-4 overflow-hidden px-[8vw] sm:grid sm:grid-cols-2 sm:px-0 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, k) => (
          <div key={k} className="w-[84vw] max-w-sm shrink-0 overflow-hidden rounded-3xl border border-line bg-surface sm:w-auto sm:max-w-none">
            <div className="shimmer aspect-[5/4] sm:aspect-square" />
            <div className="space-y-3 p-4">
              <div className="shimmer h-4 w-2/3 rounded-full" />
              <div className="shimmer h-3 rounded-full" />
              <div className="shimmer h-3 w-5/6 rounded-full" />
              <div className="shimmer h-10 rounded-xl" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function ResultsCard({ loading, result, error, onFeedback, onReshuffle, onRestart, onOpenProfile }) {
  const picks = result?.picks || [];

  return (
    <div className="mx-auto w-full max-w-6xl">
      {loading ? (
        <Loading />
      ) : (
        <>
          <div className="mb-5 px-4 text-center sm:px-0">
            <p className="mb-1 text-xs font-semibold uppercase tracking-[0.2em] text-accent">Tonight’s picks</p>
            <h1 className="text-2xl font-bold sm:text-3xl">
              {picks.length ? 'Pick one. Press play.' : error ? 'Hmm.' : 'That’s all of them'}
            </h1>
            {result?.engine === 'basic' && picks.length > 0 && (
              <p className="mx-auto mt-2 max-w-md text-xs text-muted">
                {BASIC_NOTES[result.fallbackReason] || BASIC_NOTES.no_access}
                {['no_access', 'limit', 'bad_key'].includes(result.fallbackReason) && onOpenProfile && (
                  <>
                    {' '}
                    <button type="button" onClick={onOpenProfile} className="underline hover:text-white">
                      {result.fallbackReason === 'bad_key' ? 'Check your Anthropic key' : 'Add your Anthropic key'}
                    </button>
                    .
                  </>
                )}
              </p>
            )}
          </div>

          <ErrorNote>{error}</ErrorNote>

          <div
            className={`no-scrollbar flex snap-x snap-mandatory gap-4 overflow-x-auto px-[8vw] pb-4 sm:grid sm:overflow-visible sm:px-0 ${
              picks.length >= 4 ? 'sm:grid-cols-2 lg:grid-cols-4' : 'sm:grid-cols-2 lg:grid-cols-3'
            }`}
          >
            <AnimatePresence mode="popLayout">
              {picks.map((p, i) => (
                <PickCard key={`${p.media_type}:${p.tmdb_id}`} pick={p} index={i} onFeedback={onFeedback} />
              ))}
            </AnimatePresence>
          </div>

          {picks.length > 1 && (
            <p className="mt-1 text-center text-xs text-muted sm:hidden" aria-hidden>
              ← swipe →
            </p>
          )}

          <div className="mt-5 flex flex-col gap-3 px-4 sm:flex-row sm:justify-center sm:px-0">
            <Button onClick={onReshuffle}>🔄 Show me different ones</Button>
            <Button variant="ghost" onClick={onRestart}>
              Start over
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
