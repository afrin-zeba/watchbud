import { findFaces } from './faces.js';
import { frame } from './framing.js';

export const LABEL_SIZE = 1280;
const SIZE = LABEL_SIZE;
const R = SIZE / 2;

/** Colours for a title that has no poster. */
export const hues = (pick) => {
  const hue = (pick.tmdb_id * 47) % 360;
  return [`hsl(${hue} 55% 34%)`, `hsl(${(hue + 60) % 360} 50% 14%)`];
};

const load = (src, retry = true) =>
  src &&
  new Promise((done) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => done(img);
    // TMDB now and then leaves out the header that lets a canvas use the image. A new URL skips the cached refusal.
    img.onerror = () => done(retry ? load(`${src}?retry`, false) : null);
    img.src = src;
  });

/** Darkens the half that carries the title, so it reads on any artwork. */
function shade(ctx, titleY) {
  const side = Math.sign(titleY);
  const dark = ctx.createLinearGradient(0, R + side * R * 0.15, 0, R + side * R * 0.6);
  dark.addColorStop(0, 'rgb(0 0 0 / 0)');
  dark.addColorStop(1, 'rgb(0 0 0 / .62)');
  ctx.fillStyle = dark;
  ctx.fillRect(0, 0, SIZE, SIZE);
}

function titleText(ctx, title, titleY) {
  ctx.fillStyle = '#f1ece1';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let px = 150; ; px -= 10) {
    ctx.font = `${px}px "Instrument Serif"`;
    const lines = [''];
    for (const word of title.split(' ')) {
      const longer = `${lines.at(-1)} ${word}`.trim();
      if (lines.at(-1) && ctx.measureText(longer).width > R * 1.2) lines.push(word);
      else lines[lines.length - 1] = longer;
    }
    const fits = lines.length * px * 0.9 <= R * 0.46 && lines.every((l) => ctx.measureText(l).width <= R * 1.2);
    if (!fits && px > 40) continue;
    lines.forEach((l, i) => ctx.fillText(l, R, R * (1 + titleY) + (i - (lines.length - 1) / 2) * px * 0.9));
    return;
  }
}

function credits(ctx, pick) {
  const text = [pick.director, ...pick.cast.slice(0, 3), pick.year, 'watchbud'].filter(Boolean).join('  ·  ').toUpperCase();
  ctx.translate(R, R);
  ctx.font = '500 17px "DM Mono"';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.shadowColor = 'rgb(0 0 0 / .8)';
  ctx.shadowBlur = 5;
  ctx.fillStyle = 'rgb(255 255 255 / .85)';
  [...text].forEach((letter, i, all) => {
    ctx.save();
    ctx.rotate(0.35 - (i - all.length / 2) * 0.0262);
    ctx.fillText(letter, 0, R * 0.935);
    ctx.restore();
  });
}

/**
 * The first artwork that leaves every face clear, or failing that the one that spoils them least.
 * The top choice is welcome without people in it; when it has to be replaced, one that shows them is preferred.
 */
async function chooseArt(urls, title) {
  let best = null;
  for (const url of urls) {
    const img = await load(url);
    if (!img) continue;
    const faces = await findFaces(img);
    const fit = frame(img, faces, title);
    if (!faces.length && url !== urls[0]) fit.cost += 0.25;
    if (!best || fit.cost < best.cost) best = { img, ...fit };
    if (best.cost < 0.15) break;
  }
  return best;
}

/** The printed side, as a square canvas: artwork edge to edge with the title clear of the hole, or plain colour if there is no artwork. */
export async function drawLabel(pick) {
  const logo = await load(pick.disc?.logo);
  const k = logo ? Math.min(1.16 / logo.width, 0.4 / logo.height) : 0;
  const title = logo ? { width: logo.width * k, height: logo.height * k } : { width: 1.2, height: 0.4 };
  const [art] = await Promise.all([
    chooseArt(pick.disc?.art || [], title).then(async (a) => a || { ...(await chooseArt([pick.poster], title)), lettered: true }),
    ...['500 17px "DM Mono"', '100px "Instrument Serif"'].map((f) => document.fonts.load(f).catch(() => {})),
  ]);

  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  const ctx = canvas.getContext('2d');
  const titleY = art.titleY ?? 0.53;
  if (art.img) {
    ctx.drawImage(art.img, R + art.x * R, R + art.y * R, art.width * R, art.height * R);
    if (!art.lettered) shade(ctx, titleY);
  } else {
    const [from, to] = hues(pick);
    const fill = ctx.createLinearGradient(0, 0, SIZE, SIZE);
    fill.addColorStop(0, from);
    fill.addColorStop(1, to);
    ctx.fillStyle = fill;
    ctx.fillRect(0, 0, SIZE, SIZE);
  }
  ctx.shadowColor = 'rgb(0 0 0 / .55)';
  ctx.shadowBlur = 26;
  if (logo) {
    ctx.drawImage(logo, R - (title.width * R) / 2, R * (1 + titleY) - (title.height * R) / 2, title.width * R, title.height * R);
  } else if (!art.img || !art.lettered) titleText(ctx, pick.title, titleY); // a lettered poster already has one
  credits(ctx, pick);
  return canvas;
}
