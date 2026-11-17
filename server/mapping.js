// Pure helpers: turn tags / quiz answers into TMDB discover queries.

export const MOVIE_GENRES = {
  28: 'Action', 12: 'Adventure', 16: 'Animation', 35: 'Comedy', 80: 'Crime', 99: 'Documentary',
  18: 'Drama', 10751: 'Family', 14: 'Fantasy', 36: 'History', 27: 'Horror', 10402: 'Music',
  9648: 'Mystery', 10749: 'Romance', 878: 'Sci-Fi', 10770: 'TV Movie', 53: 'Thriller',
  10752: 'War', 37: 'Western',
};
export const TV_GENRES = {
  10759: 'Action & Adventure', 16: 'Animation', 35: 'Comedy', 80: 'Crime', 99: 'Documentary',
  18: 'Drama', 10751: 'Family', 10762: 'Kids', 9648: 'Mystery', 10763: 'News', 10764: 'Reality',
  10765: 'Sci-Fi & Fantasy', 10766: 'Soap', 10767: 'Talk', 10768: 'War & Politics', 37: 'Western',
};

export function genreNames(ids = [], type = 'movie') {
  const table = type === 'tv' ? TV_GENRES : MOVIE_GENRES;
  return ids.map((id) => table[id]).filter(Boolean);
}

// tag -> [movie genre ids, tv genre ids]
const TAG_GENRES = {
  action: [[28], [10759]],
  adventure: [[12], [10759]],
  animated: [[16], [16]],
  comedy: [[35], [35]],
  crime: [[80], [80]],
  documentary: [[99], [99]],
  drama: [[18], [18]],
  family: [[10751], [10751, 10762]],
  fantasy: [[14], [10765]],
  horror: [[27], [9648]],
  mystery: [[9648], [9648]],
  romance: [[10749], [18]],
  'sci-fi': [[878], [10765]],
  thriller: [[53], [80, 9648]],
};

const MOOD_TAGS = {
  light: ['comedy'],
  edge: ['thriller', 'action'],
  feels: ['drama', 'romance'],
  mind: ['sci-fi', 'mystery'],
  cozy: ['family', 'animated', 'comedy'],
  dark: ['crime', 'horror', 'thriller'],
};

const LANGUAGE_CODES = {
  en: ['en'],
  hi: ['hi'],
  south: ['ta', 'te', 'ml', 'kn'],
  asian: ['ko', 'ja'],
};

/**
 * Normalised preferences:
 * { genres: string[], vibes: string[], type: 'movie'|'tv'|'any', languages: string[] }
 */
export function prefsFromTags(tags = {}) {
  return {
    genres: (tags.genres || []).filter((g) => TAG_GENRES[g]),
    vibes: tags.vibes || [],
    type: ['movie', 'tv'].includes(tags.type) ? tags.type : 'any',
    languages: (tags.languages || []).filter((l) => /^[a-z]{2}$/.test(l)),
  };
}

/** Only preset choices are mapped; free-typed answers are left for the model to interpret. */
export function prefsFromQuiz(answers = []) {
  const prefs = { genres: [], vibes: [], type: 'any', languages: [] };
  for (const a of answers) {
    if (a.text && a.text.trim()) continue;
    switch (a.questionId) {
      case 'mood':
        prefs.genres.push(...(MOOD_TAGS[a.choice] || []));
        if (a.choice === 'cozy') prefs.vibes.push('feelgood');
        if (a.choice === 'mind') prefs.vibes.push('mindbending');
        break;
      case 'company':
        if (a.choice === 'family_kids') prefs.vibes.push('family');
        break;
      case 'time':
        if (a.choice === 'short') {
          prefs.type = 'movie';
          prefs.vibes.push('short');
        } else if (a.choice === 'movie') prefs.type = 'movie';
        else if (a.choice === 'series') prefs.type = 'tv';
        break;
      case 'language':
        prefs.languages.push(...(LANGUAGE_CODES[a.choice] || []));
        break;
      case 'familiarity':
        if (a.choice === 'acclaimed' || a.choice === 'hidden') prefs.vibes.push(a.choice);
        break;
      default:
    }
  }
  prefs.genres = [...new Set(prefs.genres)];
  prefs.vibes = [...new Set(prefs.vibes)];
  return prefs;
}

/** Build the list of TMDB discover queries ({type, params}) for a set of preferences. */
export function buildDiscoverQueries(prefs, providerIds, region = 'IN') {
  const types = prefs.type === 'any' ? ['movie', 'tv'] : [prefs.type];
  const vibes = new Set(prefs.vibes);
  const queries = [];

  for (const type of types) {
    const idx = type === 'movie' ? 0 : 1;
    const genreIds = new Set();
    for (const g of prefs.genres) TAG_GENRES[g][idx].forEach((id) => genreIds.add(id));

    const base = {
      watch_region: region,
      with_watch_providers: providerIds.join('|'),
      with_watch_monetization_types: 'flatrate|free|ads',
      include_adult: 'false',
      'vote_count.gte': '150',
    };
    if (genreIds.size) base.with_genres = [...genreIds].join('|');
    if (prefs.languages.length) base.with_original_language = prefs.languages.join('|');

    if (vibes.has('family')) {
      // Keep it kid-safe: no horror/crime/war, and lean on family + animation if no genre chosen.
      base.without_genres = type === 'movie' ? '27|53|80|10752' : '80|10768';
      if (!genreIds.size) base.with_genres = type === 'movie' ? '10751|16' : '10751|10762|16';
      // Genres alone let violent anime and PG-13 films through. TMDB can cap movies by
      // certification; it has no equivalent for TV, where the genre exclusions above apply.
      if (type === 'movie') {
        base.certification_country = 'US';
        base['certification.lte'] = 'PG';
      }
    }
    if (vibes.has('short') && type === 'movie') base['with_runtime.lte'] = '95';
    if (vibes.has('acclaimed')) {
      base['vote_average.gte'] = '7.5';
      base['vote_count.gte'] = '500';
    }
    if (vibes.has('hidden')) {
      base['vote_average.gte'] = '7';
      base['vote_count.gte'] = '100';
      base['vote_count.lte'] = '2500';
    }

    queries.push({ type, params: { ...base, sort_by: 'popularity.desc' }, pages: 2 });
    queries.push({ type, params: { ...base, sort_by: 'vote_average.desc' }, pages: 1 });
  }
  return queries;
}

/** Shape a raw TMDB discover result into the compact candidate the app works with. */
export function toCandidate(raw, type) {
  const date = raw.release_date || raw.first_air_date || '';
  return {
    tmdb_id: raw.id,
    media_type: type,
    title: raw.title || raw.name || '',
    year: date ? Number(date.slice(0, 4)) : null,
    genres: genreNames(raw.genre_ids, type),
    overview: raw.overview || '',
    score: raw.vote_average ? Math.round(raw.vote_average * 10) / 10 : null,
    language: raw.original_language || null,
    poster_path: raw.poster_path || null,
  };
}

const normTitle = (t) => t.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');

/**
 * Drop candidates the user has already seen, rejected, or been shown.
 * exclude: { ids: Set<"type:id">, movieIds: Set<number>, titles: Set<"normtitle|year"> }
 */
export function filterCandidates(candidates, exclude) {
  const seen = new Set();
  return candidates.filter((c) => {
    const key = `${c.media_type}:${c.tmdb_id}`;
    if (seen.has(key)) return false;
    seen.add(key);
    if (!c.title || !c.overview) return false;
    if (exclude.ids?.has(key)) return false;
    if (c.media_type === 'movie' && exclude.movieIds?.has(c.tmdb_id)) return false;
    if (c.media_type === 'movie' && exclude.titles?.has(`${normTitle(c.title)}|${c.year}`)) return false;
    return true;
  });
}

export const titleKey = (title, year) => `${normTitle(title)}|${year}`;
