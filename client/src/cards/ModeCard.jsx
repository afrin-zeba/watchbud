import { motion } from 'framer-motion';
import { Card, Title } from '../components/ui.jsx';

const MODES = [
  { id: 'quiz', emoji: '🧠', title: 'Quick quiz', sub: '6 taps. I figure out your mood and pick for you.' },
  { id: 'tags', emoji: '🏷️', title: 'Pick tags', sub: 'Action, animated, family friendly… you choose the vibe.' },
  { id: 'surprise', emoji: '🎲', title: 'Surprise me', sub: 'No questions. I use what I already know about you.' },
];

export default function ModeCard({ user, onPick, onOpenProfile }) {
  return (
    <Card>
      <Title kicker={`Hey ${user.name}`} sub="Three ways to get there. All end with 3–4 picks.">
        How should we choose tonight?
      </Title>
      <div className="space-y-3">
        {MODES.map((m, i) => (
          <motion.button
            key={m.id}
            type="button"
            onClick={() => onPick(m.id)}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.06 * i }}
            whileHover={{ x: 4 }}
            whileTap={{ scale: 0.97 }}
            className="flex w-full items-center gap-4 rounded-2xl border border-line bg-raised p-4 text-left transition-colors hover:border-accent"
          >
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-ink text-3xl" aria-hidden>
              {m.emoji}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-lg font-semibold">{m.title}</span>
              <span className="block text-sm text-muted">{m.sub}</span>
            </span>
            <span className="text-muted" aria-hidden>→</span>
          </motion.button>
        ))}
      </div>
      <button
        type="button"
        onClick={onOpenProfile}
        className="mt-5 flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl text-sm text-muted hover:text-white"
      >
        {user.letterboxdUsername ? `Letterboxd connected: @${user.letterboxdUsername}` : 'Connect Letterboxd for sharper picks'}
        <span aria-hidden>→</span>
      </button>
    </Card>
  );
}
