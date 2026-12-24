// Demo mode: a tiny hand-written sample catalog used ONLY when TMDB_API_KEY is not set,
// so the app can be tried before any keys exist. Platform availability and scores here are
// illustrative, not live data - the UI shows a "sample data" banner in this mode.

export const DEMO_PROVIDERS = [
  { id: 8, name: 'Netflix', logo: null },
  { id: 119, name: 'Amazon Prime Video', logo: null },
  { id: 2336, name: 'JioHotstar', logo: null },
  { id: 237, name: 'Sony LIV', logo: null },
  { id: 232, name: 'Zee5', logo: null },
  { id: 350, name: 'Apple TV+', logo: null },
];

const t = (tmdb_id, media_type, title, year, genres, language, score, runtime, providers, overview) => ({
  tmdb_id, media_type, title, year, genres, language, score, runtime, providers, overview, poster_path: null,
});

export const DEMO_TITLES = [
  t(900001, 'movie', 'The Lantern Thief', 2021, ['Adventure', 'Family', 'Animation'], 'en', 7.8, 92, [8, 2336],
    'A shy girl in a floating market town discovers that the lanterns lighting her street are stolen wishes. With a grumpy river spirit as her guide, she sets out to return them before the monsoon festival.'),
  t(900002, 'movie', 'Night Shift at Dadar', 2022, ['Thriller', 'Crime'], 'hi', 7.6, 118, [8, 119],
    'A railway announcer on the last shift hears a confession over an open microphone. By sunrise she has to decide whether to report it, with the man who spoke still somewhere on the platform.'),
  t(900003, 'movie', 'Two Left Feet', 2019, ['Comedy', 'Romance'], 'en', 7.1, 101, [119, 350],
    'A wedding choreographer who cannot dance fakes her way through the biggest booking of her career. The groom’s brother, a retired ballroom champion, notices immediately and offers a deal.'),
  t(900004, 'movie', 'Orbit of Silence', 2023, ['Sci-Fi', 'Mystery'], 'en', 8.1, 131, [350, 8],
    'The lone engineer on a relay station receives a message in her own voice, dated forty years from now. Each reply she sends changes the next message, and not always for the better.'),
  t(900005, 'movie', 'Amma’s Recipe Book', 2020, ['Drama', 'Family'], 'ml', 8.3, 109, [237, 2336],
    'After his mother’s death, a software engineer returns to Kochi and finds her handwritten recipe book full of notes addressed to him. Cooking through it, he learns about a life she never spoke of.'),
  t(900006, 'movie', 'Monsoon Heist', 2024, ['Action', 'Comedy', 'Crime'], 'hi', 7.3, 126, [119, 232],
    'Four out-of-work wedding band musicians plan to rob a jeweller during the loudest baraat of the season. Nothing goes to plan once the rain arrives two hours early.'),
  t(900007, 'movie', 'Paper Moons', 2018, ['Drama', 'Romance'], 'ko', 7.9, 114, [8],
    'Two strangers share a night bus route for a year without speaking, leaving folded notes on the same seat. When the route is cancelled, each has one stop left to find the other.'),
  t(900008, 'movie', 'The Quiet Hour', 2022, ['Horror', 'Mystery'], 'en', 6.9, 88, [119, 8],
    'A sleep researcher rents a farmhouse to study a family who all wake at 3:07 every night. On the fourth night she wakes at 3:07 too.'),
  t(900009, 'movie', 'Kite Season', 2017, ['Family', 'Comedy', 'Drama'], 'hi', 7.7, 97, [2336, 232],
    'An eleven-year-old in Ahmedabad teams up with his rival’s grandmother, a legendary kite fighter, to win back the terrace his family lost. A warm comedy about small victories.'),
  t(900010, 'movie', 'Salt Line', 2021, ['Documentary'], 'en', 8.0, 84, [8, 350],
    'Filmed over six years, this documentary follows three generations of salt farmers in the Rann of Kutch as the sea moves steadily closer to their pans.'),
  t(900011, 'movie', 'Vetri: The Last Over', 2023, ['Drama', 'Action'], 'ta', 7.5, 142, [237, 119],
    'A banned fast bowler coaches a village girls’ team that has never won a match. With one tournament to save the school ground, he must face the reason he was banned.'),
  t(900012, 'movie', 'Glass Garden', 2020, ['Fantasy', 'Adventure'], 'ja', 8.2, 103, [8, 2336],
    'A botanist’s apprentice finds a greenhouse where every plant holds a memory someone chose to forget. Tending it means deciding which ones should bloom again.'),
  t(900101, 'tv', 'Platform Nine', 2022, ['Crime', 'Drama', 'Mystery'], 'hi', 8.4, 48, [119, 237],
    'A transfer puts a by-the-book inspector in charge of a railway police post where cases quietly disappear. Each episode follows one unclaimed bag from the lost property room.'),
  t(900102, 'tv', 'Small Hours', 2021, ['Comedy'], 'en', 7.8, 26, [8, 350],
    'Five night-shift workers at a 24-hour diner run a secret advice hotline from the kitchen phone. Short, funny episodes with a new caller every night.'),
  t(900103, 'tv', 'The Cartographers', 2023, ['Sci-Fi & Fantasy', 'Action & Adventure'], 'en', 8.5, 55, [350, 2336],
    'A guild of mapmakers discovers that whatever they draw becomes true. When a rival guild starts erasing towns, a junior surveyor is sent to map a place no one has returned from.'),
  t(900104, 'tv', 'Tiffin Detectives', 2020, ['Kids', 'Family', 'Animation'], 'hi', 7.4, 22, [2336, 232],
    'Three school friends in Pune solve neighbourhood mysteries during lunch break, armed with a magnifying glass and an endless supply of snacks. Gentle fun for the whole family.'),
  t(900105, 'tv', 'Undertow', 2024, ['Drama', 'Mystery'], 'ko', 8.1, 61, [8],
    'A diver hired to recover a sunken ferry’s black box finds evidence the sinking was no accident. A slow-burning thriller told across one winter in a fishing town.'),
  t(900106, 'tv', 'Backbenchers', 2019, ['Comedy', 'Drama'], 'ta', 8.0, 31, [237, 119],
    'Ten years after engineering college, four former backbenchers are forced to share a flat in Chennai again. A comedy about friendship, failure and second attempts.'),
];

const TAG_NAMES = {
  action: ['Action', 'Action & Adventure'], adventure: ['Adventure', 'Action & Adventure'],
  animated: ['Animation'], comedy: ['Comedy'], crime: ['Crime'], documentary: ['Documentary'],
  drama: ['Drama'], family: ['Family', 'Kids'], fantasy: ['Fantasy', 'Sci-Fi & Fantasy'],
  horror: ['Horror'], mystery: ['Mystery'], romance: ['Romance'],
  'sci-fi': ['Sci-Fi', 'Sci-Fi & Fantasy'], thriller: ['Thriller', 'Mystery'],
};

export function demoCandidates(prefs, providerIds, { relaxed = false } = {}) {
  const wanted = new Set(prefs.genres.flatMap((g) => TAG_NAMES[g] || []));
  const vibes = new Set(prefs.vibes);
  return DEMO_TITLES.filter((d) => {
    if (!d.providers.some((p) => providerIds.includes(p))) return false;
    if (prefs.type !== 'any' && d.media_type !== prefs.type) return false;
    if (prefs.languages.length && !prefs.languages.includes(d.language)) return false;
    if (vibes.has('family') && d.genres.some((g) => ['Horror', 'Crime', 'Thriller'].includes(g))) return false;
    if (relaxed) return true;
    if (vibes.has('short') && d.media_type === 'movie' && d.runtime > 95) return false;
    if (wanted.size && !d.genres.some((g) => wanted.has(g))) return false;
    return true;
  });
}

export function demoDetails(type, id) {
  const d = DEMO_TITLES.find((x) => x.tmdb_id === id && x.media_type === type);
  return {
    imdb_id: null,
    runtime: d?.runtime ?? null,
    seasons: null,
    director: null,
    cast: [],
    disc: null,
    genres: d?.genres ?? [],
    providers: DEMO_PROVIDERS.filter((p) => d?.providers.includes(p.id)),
  };
}
