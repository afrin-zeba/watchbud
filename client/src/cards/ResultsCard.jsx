import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useState } from 'react';
import DiscWheel from '../components/DiscWheel.jsx';
import { ErrorNote } from '../components/ui.jsx';
import { warmUpFaces } from '../faces.js';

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

function Loading({ asked }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    warmUpFaces(); // the discs will need it in a moment
    const t = setInterval(() => setI((x) => (x + 1) % WAITING.length), 1800);
    return () => clearInterval(t);
  }, []);
  return (
    <div className="mx-auto flex h-full w-full max-w-xl flex-col justify-center px-5">
      <p className="mb-3 text-xs uppercase text-accent">Tonight’s discs</p>
      <p className="line-clamp-5 font-serif text-4xl leading-none sm:text-6xl">{asked.join(', ') || 'Anything goes'}</p>
      <div className="shimmer my-6 h-1" aria-hidden />
      <AnimatePresence mode="wait">
        <motion.p
          key={i}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="text-sm text-muted"
          role="status"
        >
          {WAITING[i]}
        </motion.p>
      </AnimatePresence>
    </div>
  );
}

export default function ResultsCard({ loading, result, error, demo, asked, onFeedback, onReshuffle, onRestart, onOpenProfile }) {
  if (loading) return <Loading asked={asked} />;
  const picks = result?.picks || [];

  return (
    <div className="absolute inset-0 flex flex-col">
      <h1 className="sr-only">Tonight’s picks</h1>
      {picks.length > 0 && (demo || result.engine === 'basic') && (
        <p className="relative z-10 mx-auto max-w-2xl px-5 text-center text-xs text-muted">
          {demo && 'Sample data: these titles are made-up placeholders. '}
          {result.engine === 'basic' && (BASIC_NOTES[result.fallbackReason] || BASIC_NOTES.no_access)}
          {result.engine === 'basic' && ['no_access', 'limit', 'bad_key'].includes(result.fallbackReason) && (
            <>
              {' '}
              <button type="button" onClick={onOpenProfile} className="underline hover:text-paper">
                {result.fallbackReason === 'bad_key' ? 'Check your Anthropic key' : 'Add your Anthropic key'}
              </button>
              .
            </>
          )}
        </p>
      )}

      {picks.length > 0 && error && (
        <div className="relative z-10 mx-auto px-5">
          <ErrorNote>{error}</ErrorNote>
        </div>
      )}

      <div className="min-h-0 flex-1">
        {picks.length > 0 ? (
          <DiscWheel picks={picks} onFeedback={onFeedback} />
        ) : (
          <div className="mx-auto flex h-full max-w-xl flex-col justify-center px-5">
            <h2 className="font-serif text-4xl leading-none sm:text-6xl">{error ? 'No signal.' : 'That’s all of them.'}</h2>
            <ErrorNote>{error}</ErrorNote>
          </div>
        )}
      </div>

      <div className="on-disc relative z-10 flex shrink-0 justify-between px-5 pb-3 text-xs sm:px-10 sm:pb-5">
        <button type="button" onClick={onRestart} className="min-h-11 uppercase hover:text-accent">
          Start over
        </button>
        <button type="button" onClick={onReshuffle} className="min-h-11 uppercase hover:text-accent">
          Show me different ones
        </button>
      </div>
    </div>
  );
}
