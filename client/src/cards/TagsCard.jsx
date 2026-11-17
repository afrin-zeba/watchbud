import { useState } from 'react';
import { BackLink, Button, Card, Chip, Title } from '../components/ui.jsx';

const TYPES = [
  { id: 'any', label: 'Either' },
  { id: 'movie', label: 'Movie' },
  { id: 'tv', label: 'Show' },
];

function Section({ label, children }) {
  return (
    <div className="mb-3.5">
      <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-muted">{label}</p>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  );
}

export default function TagsCard({ tags, onSubmit, onBack }) {
  const [genres, setGenres] = useState([]);
  const [vibes, setVibes] = useState([]);
  const [languages, setLanguages] = useState([]);
  const [type, setType] = useState('any');

  const toggle = (list, set, id) => set(list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
  const count = genres.length + vibes.length + languages.length + (type !== 'any' ? 1 : 0);

  return (
    <Card>
      <BackLink onClick={onBack} />
      <Title sub="Tap anything that sounds good. Mix as many as you like.">What are you in the mood for?</Title>

      <Section label="Format">
        {TYPES.map((t) => (
          <Chip key={t.id} selected={type === t.id} onClick={() => setType(t.id)}>
            {t.label}
          </Chip>
        ))}
      </Section>
      <Section label="Genre">
        {tags.genres.map((g) => (
          <Chip key={g} selected={genres.includes(g)} onClick={() => toggle(genres, setGenres, g)}>
            {g}
          </Chip>
        ))}
      </Section>
      <Section label="Vibe">
        {tags.vibes.map((v) => (
          <Chip key={v.id} selected={vibes.includes(v.id)} onClick={() => toggle(vibes, setVibes, v.id)} className="normal-case">
            {v.label}
          </Chip>
        ))}
      </Section>
      <Section label="Language">
        {tags.languages.map((l) => (
          <Chip key={l.id} selected={languages.includes(l.id)} onClick={() => toggle(languages, setLanguages, l.id)}>
            {l.label}
          </Chip>
        ))}
      </Section>

      <Button onClick={() => onSubmit({ mode: 'tags', tags: { genres, vibes, languages, type } })} className="mt-2 w-full">
        {count ? `Find my picks (${count} selected)` : 'Find my picks'}
      </Button>
    </Card>
  );
}
