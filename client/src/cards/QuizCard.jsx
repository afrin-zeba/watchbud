import { AnimatePresence, motion } from 'framer-motion';
import { useState } from 'react';
import { BackLink, Button, Card } from '../components/ui.jsx';

export default function QuizCard({ quiz, onSubmit, onBack }) {
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState({}); // questionId -> { choice, text }
  const [direction, setDirection] = useState(1);
  // Locked between tapping an option and the next question appearing, so a stray
  // tap or keystroke on the outgoing card can't change the answer just given.
  const [locked, setLocked] = useState(false);
  const q = quiz[index];
  const current = answers[q.id] || { choice: null, text: '' };
  const last = index === quiz.length - 1;

  function advance(nextAnswers) {
    if (last) {
      onSubmit({
        mode: 'quiz',
        answers: quiz
          .map((x) => ({ questionId: x.id, ...(nextAnswers[x.id] || {}) }))
          .filter((a) => a.choice || a.text?.trim()),
      });
    } else {
      setDirection(1);
      setIndex(index + 1);
      setLocked(false);
    }
  }

  function choose(choice) {
    if (locked) return;
    const next = { ...answers, [q.id]: { choice, text: '' } };
    setAnswers(next);
    setLocked(true);
    // Brief pause so the selection is visible before the card slides away.
    setTimeout(() => advance(next), 180);
  }

  function setText(text) {
    setAnswers((prev) => ({ ...prev, [q.id]: { choice: null, text } }));
  }

  function back() {
    if (index === 0) return onBack();
    setDirection(-1);
    setIndex(index - 1);
    setLocked(false);
  }

  const typed = current.text.trim().length > 0;

  const textField = (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (typed) advance(answers);
      }}
      className="flex gap-2"
    >
      <input
        value={current.text}
        disabled={locked}
        onChange={(e) => setText(e.target.value)}
        maxLength={300}
        placeholder={q.hint || 'Or type your own answer…'}
        aria-label={q.hint || 'Type your own answer'}
        className="min-h-12 min-w-0 flex-1 rounded-2xl border border-line bg-raised px-4 outline-none placeholder:text-muted/60 focus:border-accent"
      />
      <Button type="submit" disabled={!typed} className="shrink-0 px-4">
        {last ? 'Done' : 'Next'}
      </Button>
    </form>
  );

  return (
    <Card className="overflow-hidden">
      <div className="mb-5 flex items-center justify-between">
        <BackLink onClick={back} />
        <div className="mb-4 flex gap-1.5" role="progressbar" aria-valuemin={1} aria-valuemax={quiz.length} aria-valuenow={index + 1}>
          {quiz.map((x, i) => (
            <span
              key={x.id}
              className={`h-1.5 rounded-full transition-all duration-300 ${
                i === index ? 'accent-gradient w-6' : i < index ? 'w-1.5 bg-accent' : 'w-1.5 bg-line'
              }`}
            />
          ))}
        </div>
      </div>

      <AnimatePresence mode="wait" custom={direction} initial={false}>
        <motion.div
          key={q.id}
          custom={direction}
          initial={{ opacity: 0, x: 40 * direction }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -40 * direction }}
          transition={{ duration: 0.22 }}
        >
          <p className="mb-1 text-xs font-semibold uppercase tracking-[0.2em] text-accent">
            Question {index + 1} of {quiz.length}
          </p>
          <h1 className="mb-5 text-2xl font-bold sm:text-3xl">{q.title}</h1>

          {q.freeTextFirst && <div className="mb-3">{textField}</div>}

          <div className="space-y-2.5">
            {q.options.map((o) => {
              const on = current.choice === o.id;
              return (
                <motion.button
                  key={o.id}
                  type="button"
                  aria-pressed={on}
                  onClick={() => choose(o.id)}
                  whileTap={{ scale: 0.97 }}
                  className={`flex min-h-14 w-full items-center gap-3 rounded-2xl border px-4 text-left transition-colors ${
                    on ? 'border-accent bg-accent/10' : 'border-line bg-raised hover:border-muted'
                  }`}
                >
                  <span className="text-2xl" aria-hidden>{o.emoji}</span>
                  <span className="font-medium">{o.label}</span>
                </motion.button>
              );
            })}
          </div>

          {!q.freeTextFirst && <div className="mt-3">{textField}</div>}
        </motion.div>
      </AnimatePresence>
    </Card>
  );
}
