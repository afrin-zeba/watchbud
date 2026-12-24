import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useState } from 'react';
import { BackLink, Button, Card, MenuRow } from '../components/ui.jsx';

const pad = (n) => String(n).padStart(2, '0');

export default function QuizCard({ quiz, onQuestion, onSubmit, onBack }) {
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState({}); // questionId -> { choice, text }
  const [direction, setDirection] = useState(1);
  // Locked between tapping an option and the next question appearing, so a stray
  // tap or keystroke on the outgoing card can't change the answer just given.
  const [locked, setLocked] = useState(false);
  const q = quiz[index];
  const current = answers[q.id] || { choice: null, text: '' };
  const last = index === quiz.length - 1;
  useEffect(() => onQuestion(index), [index, onQuestion]);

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
        className="min-h-12 min-w-0 flex-1 border border-line bg-raised px-4 text-base outline-none placeholder:text-sm placeholder:text-muted focus:border-paper sm:text-sm"
      />
      <Button type="submit" disabled={!typed} className="shrink-0 px-4">
        {last ? 'Done' : 'Next'}
      </Button>
    </form>
  );

  return (
    <Card>
      <div className="flex items-center justify-between text-xs">
        <BackLink onClick={back} />
        <p
          className="mb-4 text-muted"
          role="progressbar"
          aria-label="Quiz progress"
          aria-valuemin={1}
          aria-valuemax={quiz.length}
          aria-valuenow={index + 1}
        >
          <span className="text-accent">● REC</span> {pad(index + 1)} / {pad(quiz.length)}
        </p>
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
          <h1 className="mb-6 font-serif text-4xl leading-none sm:text-6xl">{q.title}</h1>

          {q.freeTextFirst && <div className="mb-3">{textField}</div>}

          <div className="border-t border-line">
            {q.options.map((o) => (
              <MenuRow key={o.id} aria-pressed={current.choice === o.id} onClick={() => choose(o.id)}>
                {o.label}
              </MenuRow>
            ))}
          </div>

          {!q.freeTextFirst && <div className="mt-5">{textField}</div>}
        </motion.div>
      </AnimatePresence>
    </Card>
  );
}
