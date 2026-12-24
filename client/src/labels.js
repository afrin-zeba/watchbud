/** What the viewer asked for, as short labels: quiz answers, tags, or "Surprise me". */
export function requestLabels(request, catalog) {
  if (request?.mode === 'surprise') return ['Surprise me'];
  if (!request || !catalog) return [];
  if (request.mode === 'quiz') {
    return request.answers
      .filter((a) => a.choice !== 'skip')
      .map((a) => a.text?.trim() || catalog.quiz.find((q) => q.id === a.questionId)?.options.find((o) => o.id === a.choice)?.label)
      .filter(Boolean);
  }
  const { genres, vibes, languages, type } = request.tags;
  const named = (list, ids) => list.filter((x) => ids.includes(x.id)).map((x) => x.label);
  return [
    ...(type === 'any' ? [] : [type === 'tv' ? 'Show' : 'Movie']),
    ...genres,
    ...named(catalog.tags.vibes, vibes),
    ...named(catalog.tags.languages, languages),
  ];
}
