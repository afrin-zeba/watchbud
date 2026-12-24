import { Card, MenuRow, Title } from '../components/ui.jsx';

const MODES = [
  { id: 'quiz', title: 'Quick quiz', sub: 'Six taps to read your mood' },
  { id: 'tags', title: 'Pick tags', sub: 'Choose the genre, vibe and language' },
  { id: 'surprise', title: 'Surprise me', sub: 'No questions, just your taste so far' },
];

export default function ModeCard({ user, onPick, onOpenProfile }) {
  return (
    <Card>
      <Title kicker={`Hey ${user.name}`} sub="Three ways to get there. All end with 6–8 picks.">
        How should we choose tonight?
      </Title>
      <div className="border-t border-line">
        {MODES.map((m) => (
          <MenuRow key={m.id} onClick={() => onPick(m.id)}>
            <span className="grid flex-1 gap-1 py-2 sm:grid-cols-2 sm:items-center">
              <span className="font-serif text-3xl leading-none">{m.title}</span>
              <span className="text-xs text-muted">{m.sub}</span>
            </span>
          </MenuRow>
        ))}
      </div>
      <button
        type="button"
        onClick={onOpenProfile}
        className="mt-5 inline-flex min-h-11 items-center gap-2 text-xs text-muted hover:text-paper"
      >
        {user.letterboxdUsername ? `Letterboxd connected: @${user.letterboxdUsername}` : 'Connect Letterboxd for sharper picks'}
        <span aria-hidden>→</span>
      </button>
    </Card>
  );
}
