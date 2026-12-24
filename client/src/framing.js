// Fits artwork onto the round label. Units are disc radii, with the hole at 0,0 and y pointing down.
const HOLE = 0.25;
const EDGE = 0.9; // the credits run round outside this
const TITLE_AT = 0.53;
const ring = Array.from({ length: 16 }, (_, i) => [Math.cos((i * Math.PI) / 8), Math.sin((i * Math.PI) / 8)]);
const between = (from, to, steps) => Array.from({ length: steps }, (_, i) => from + ((to - from) * i) / (steps - 1));

/** How badly one face is spoiled: 0 is untouched, 1 or more is unrecognisable. */
function damage([cx, cy, rx, ry], titleY, title) {
  const outline = ring.map(([x, y]) => [cx + x * rx, cy + y * ry]);
  const share = (points, test) => points.filter(test).length / points.length;
  const inFace = ([x, y]) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 < 1;
  const holePunched = share([[0, 0], ...ring.map(([x, y]) => [x * HOLE, y * HOLE])], inFace);
  const insideHole = share(outline, ([x, y]) => Math.hypot(x, y) < HOLE);
  const cut = share(outline, ([x, y]) => Math.hypot(x, y) > EDGE);
  const covered = share([[cx, cy], ...outline], ([x, y]) => Math.abs(x) < title.width / 2 && Math.abs(y - titleY) < title.height / 2);
  return 2 * holePunched + insideHole + cut + covered; // off the disc altogether counts as fully cut
}

/**
 * Where to draw `image` so it covers the disc and spoils the faces least, and whether the title goes below or above the hole.
 * `faces` are [left, top, width, height] as fractions of the image.
 */
export function frame(image, faces, title) {
  let best = null;
  const cover = Math.max(2 / image.width, 2 / image.height);
  for (const zoom of [1, 1.12, 1.25, 1.4]) {
    const width = image.width * cover * zoom;
    const height = image.height * cover * zoom;
    for (const y of between(-1, 1 - height, 15)) {
      for (const x of between(-1, 1 - width, 15)) {
        const ovals = faces.map(([l, t, w, h]) => [
          x + (l + w / 2) * width,
          y + (t + h * 0.42) * height, // detectors box brow to chin, so allow for hair
          w * width * 0.6,
          h * height * 0.68,
        ]);
        for (const titleY of [TITLE_AT, -TITLE_AT]) {
          // With nothing to avoid: no zoom, title below, centred, and nearer the top of a tall poster.
          let cost =
            (zoom - 1) * 0.08 +
            (titleY < 0 ? 0.03 : 0) +
            Math.abs(x + (width - 2) / 2 + 1) * 0.02 +
            Math.abs(y + (height - 2) * 0.3 + 1) * 0.02;
          for (const oval of ovals) cost += damage(oval, titleY, title) * Math.min(1, oval[3] / 0.12);
          if (!best || cost < best.cost) best = { x, y, width, height, titleY, cost };
        }
      }
    }
  }
  return best;
}
