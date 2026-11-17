// Per-user context: a log of everything the user has told watchbud, kept inside the
// user's document and compiled on demand into one text profile that is sent to the model.
// These helpers change the document in memory; the caller saves it once per request.

const KINDS = new Set(['quiz_answer', 'tags', 'feedback', 'note']);

export function addEntry(user, kind, payload) {
  if (!KINDS.has(kind)) throw new Error(`Unknown context kind: ${kind}`);
  user.entries.push({ id: user.nextEntryId++, kind, payload, createdAt: new Date().toISOString() });
}

export const listEntries = (user) => user.entries;

const film = (r) => `${r.title}${r.year ? ` (${r.year})` : ''}`;

export function describeEntry(e) {
  const p = e.payload;
  switch (e.kind) {
    case 'quiz_answer':
      return `${p.question} → ${p.answer}`;
    case 'tags': {
      const parts = [...(p.genres || []), ...(p.vibes || []), ...(p.languages || [])];
      if (p.type && p.type !== 'any') parts.push(p.type === 'tv' ? 'shows' : 'movies');
      return `Asked for: ${parts.join(', ') || 'anything'}`;
    }
    case 'feedback': {
      const verb = { seen: 'Already seen', not_for_me: 'Not interested in', save: 'Saved to watchlist' }[p.action];
      const liked = p.action === 'seen' && p.liked != null ? (p.liked ? ' (liked it)' : " (didn't like it)") : '';
      return `${verb}: ${film(p)}${liked}`;
    }
    default:
      return p.text;
  }
}

/** The "user context file": everything known about this user, as compact text. */
export function buildContext(user, providerNames = []) {
  const lines = [`Name: ${user.name}`];
  if (providerNames.length) lines.push(`Streaming platforms: ${providerNames.join(', ')}`);

  const entries = listEntries(user);
  const by = (kind) => entries.filter((e) => e.kind === kind);

  const notes = by('note');
  if (notes.length) {
    lines.push('', 'Things they told us about their taste:');
    notes.slice(-15).forEach((e) => lines.push(`- ${e.payload.text}`));
  }

  const quiz = by('quiz_answer');
  if (quiz.length) {
    lines.push('', 'Quiz answers (oldest to newest; newer answers reflect the current mood):');
    quiz.slice(-18).forEach((e) => lines.push(`- ${describeEntry(e)}`));
  }

  const tags = by('tags');
  if (tags.length) {
    lines.push('', 'Recent tag searches:');
    tags.slice(-6).forEach((e) => lines.push(`- ${describeEntry(e)}`));
  }

  const feedback = by('feedback');
  if (feedback.length) {
    lines.push('', 'Reactions to earlier recommendations:');
    feedback.slice(-40).forEach((e) => lines.push(`- ${describeEntry(e)}`));
  }

  const rated = Object.values(user.ratings)
    .filter((r) => r.rating != null)
    .sort((a, b) => b.rating - a.rating || b.year - a.year);
  if (rated.length) {
    const fmt = (r) => `${film(r)} ${r.rating}★`;
    const loved = rated.filter((r) => r.rating >= 4).slice(0, 40);
    const disliked = rated.filter((r) => r.rating <= 2).slice(-15);
    lines.push('', `Letterboxd history (${rated.length} rated films, scale 0.5–5):`);
    if (loved.length) lines.push(`- Loved: ${loved.map(fmt).join('; ')}`);
    if (disliked.length) lines.push(`- Disliked: ${disliked.map(fmt).join('; ')}`);
  }

  return lines.join('\n');
}
