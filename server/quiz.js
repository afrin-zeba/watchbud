// The short persona quiz. Every question also accepts a free-typed answer on the client.
export const QUIZ = [
  {
    id: 'mood',
    title: "What's the mood right now?",
    options: [
      { id: 'light', label: 'Light & funny', emoji: '😄' },
      { id: 'edge', label: 'Edge of my seat', emoji: '😬' },
      { id: 'feels', label: 'Hit me in the feels', emoji: '🥹' },
      { id: 'mind', label: 'Bend my mind', emoji: '🌀' },
      { id: 'cozy', label: 'Cozy comfort', emoji: '🛋️' },
      { id: 'dark', label: 'Dark & intense', emoji: '🌑' },
    ],
  },
  {
    id: 'company',
    title: "Who's watching?",
    options: [
      { id: 'alone', label: 'Just me', emoji: '🙋' },
      { id: 'partner', label: 'With my partner', emoji: '💞' },
      { id: 'family_kids', label: 'Family with kids', emoji: '👨‍👩‍👧' },
      { id: 'friends', label: 'Friends', emoji: '🍕' },
    ],
  },
  {
    id: 'time',
    title: 'How much time do you have?',
    options: [
      { id: 'short', label: 'Under 90 minutes', emoji: '⏱️' },
      { id: 'movie', label: 'A full movie', emoji: '🎬' },
      { id: 'series', label: 'Start a series', emoji: '📺' },
    ],
  },
  {
    id: 'language',
    title: 'Any language preference?',
    options: [
      { id: 'any', label: 'Anything goes', emoji: '🌍' },
      { id: 'en', label: 'English', emoji: '🇬🇧' },
      { id: 'hi', label: 'Hindi', emoji: '🇮🇳' },
      { id: 'south', label: 'Tamil / Telugu / Malayalam / Kannada', emoji: '🎥' },
      { id: 'asian', label: 'Korean / Japanese', emoji: '🍜' },
    ],
  },
  {
    id: 'familiarity',
    title: 'What kind of pick?',
    options: [
      { id: 'popular', label: 'Crowd-pleaser everyone loves', emoji: '🍿' },
      { id: 'acclaimed', label: 'Critically acclaimed', emoji: '🏆' },
      { id: 'hidden', label: 'Hidden gem', emoji: '💎' },
      { id: 'surprise', label: 'Surprise me', emoji: '🎲' },
    ],
  },
  {
    id: 'loved',
    title: 'Something you loved recently?',
    hint: 'A movie or show, and what you liked about it',
    freeTextFirst: true,
    options: [{ id: 'skip', label: "Can't think of one", emoji: '🤷' }],
  },
];

export const TAGS = {
  genres: [
    'action', 'adventure', 'animated', 'comedy', 'crime', 'documentary', 'drama',
    'fantasy', 'horror', 'mystery', 'romance', 'sci-fi', 'thriller',
  ],
  vibes: [
    { id: 'family', label: 'Family friendly' },
    { id: 'feelgood', label: 'Feel-good' },
    { id: 'mindbending', label: 'Mind-bending' },
    { id: 'short', label: 'Short watch' },
    { id: 'acclaimed', label: 'Critically acclaimed' },
    { id: 'hidden', label: 'Hidden gem' },
  ],
  languages: [
    { id: 'en', label: 'English' },
    { id: 'hi', label: 'Hindi' },
    { id: 'ta', label: 'Tamil' },
    { id: 'te', label: 'Telugu' },
    { id: 'ml', label: 'Malayalam' },
    { id: 'kn', label: 'Kannada' },
    { id: 'ko', label: 'Korean' },
    { id: 'ja', label: 'Japanese' },
  ],
};

/** Human-readable form of quiz answers, for the user context and the model. */
export function describeAnswers(answers = []) {
  return answers
    .map((a) => {
      const q = QUIZ.find((x) => x.id === a.questionId);
      if (!q) return null;
      if (a.choice === 'skip' && !a.text?.trim()) return null; // "can't think of one" tells us nothing
      const opt = q.options.find((o) => o.id === a.choice);
      const answer = (a.text && a.text.trim()) || opt?.label;
      return answer ? { question: q.title, answer } : null;
    })
    .filter(Boolean);
}
