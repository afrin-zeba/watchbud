// Letterboxd has no open API. Two supported inputs:
//  - public RSS feed for a username (recent ~50 diary entries)
//  - ratings.csv from the account data export (full history)

import { titleKey } from './mapping.js';

export const validUsername = (u) => typeof u === 'string' && /^[A-Za-z0-9_]{1,40}$/.test(u);

const decode = (s) =>
  s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;|&apos;/g, "'")
    .trim();

const tag = (xml, name) => {
  const m = xml.match(new RegExp(`<${name}>([\\s\\S]*?)</${name}>`));
  return m ? decode(m[1]) : null;
};

export function parseRss(xml) {
  const out = [];
  for (const [, item] of xml.matchAll(/<item>([\s\S]*?)<\/item>/g)) {
    const title = tag(item, 'letterboxd:filmTitle');
    if (!title) continue; // lists and other non-film items
    const rating = Number(tag(item, 'letterboxd:memberRating'));
    const tmdbId = Number(tag(item, 'tmdb:movieId'));
    out.push({
      title,
      year: Number(tag(item, 'letterboxd:filmYear')) || 0,
      rating: Number.isFinite(rating) && rating > 0 ? rating : null,
      tmdb_id: Number.isFinite(tmdbId) && tmdbId > 0 ? tmdbId : null,
    });
  }
  return out;
}

/** Minimal RFC 4180 CSV reader (quoted fields, escaped quotes, newlines inside quotes). */
export function parseCsvRows(text) {
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') {
        field += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else field += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(field);
      field = '';
      if (row.some((f) => f !== '')) rows.push(row);
      row = [];
    } else field += ch;
  }
  row.push(field);
  if (row.some((f) => f !== '')) rows.push(row);
  return rows;
}

/** Parse Letterboxd's ratings.csv (Date, Name, Year, Letterboxd URI, Rating). */
export function parseRatingsCsv(text) {
  const rows = parseCsvRows(text.replace(/^﻿/, ''));
  if (!rows.length) return [];
  const header = rows[0].map((h) => h.trim().toLowerCase());
  const col = { name: header.indexOf('name'), year: header.indexOf('year'), rating: header.indexOf('rating') };
  if (col.name < 0) throw Object.assign(new Error('This does not look like a Letterboxd ratings.csv'), { status: 400 });
  return rows
    .slice(1)
    .map((r) => {
      const rating = col.rating >= 0 ? Number(r[col.rating]) : NaN;
      return {
        title: (r[col.name] || '').trim(),
        year: Number(r[col.year]) || 0,
        rating: Number.isFinite(rating) && rating > 0 ? rating : null,
        tmdb_id: null,
      };
    })
    .filter((r) => r.title);
}

export async function fetchRss(username, fetchImpl = fetch) {
  if (!validUsername(username)) throw Object.assign(new Error('Invalid Letterboxd username'), { status: 400 });
  const res = await fetchImpl(`https://letterboxd.com/${username.toLowerCase()}/rss/`, {
    headers: { 'user-agent': 'watchbud/0.1', accept: 'application/rss+xml, application/xml' },
  });
  if (res.status === 404) throw Object.assign(new Error('Letterboxd user not found'), { status: 404 });
  if (!res.ok) throw Object.assign(new Error(`Letterboxd did not respond (${res.status})`), { status: 502 });
  return parseRss(await res.text());
}

/** Upsert entries into the user's document. Returns the total number of films stored. */
export function saveRatings(user, entries, source) {
  for (const e of entries) {
    const key = titleKey(e.title, e.year);
    const prev = user.ratings[key];
    user.ratings[key] = {
      title: e.title,
      year: e.year,
      tmdb_id: e.tmdb_id ?? prev?.tmdb_id ?? null,
      rating: e.rating ?? prev?.rating ?? null,
      source,
    };
  }
  return Object.keys(user.ratings).length;
}
