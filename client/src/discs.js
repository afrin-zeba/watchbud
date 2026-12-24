import { drawLabel, LABEL_SIZE } from './discLabel.js';
import fragmentShader from './discShader.js';
import { CAMERA, discPose, hits, project } from './wheel.js';

const VERTEX = `#version 300 es
void main() { vec2 p = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4. - 1.; gl_Position = vec4(p, 0, 1); }`;
const UNIFORMS = ['M', 'C', 'centre', 'S', 'D', 'texel', 'dim'];
const TAU = Math.PI * 2;

/* --- the two pen lines drawn round the front disc ------------------------- */
const KNOTS = 15; // corners per turn
const PENS = [
  { seed: 11, from: 0.2, span: 5.7, radius: 1.045 },
  { seed: 47, from: 2.5, span: 5.45, radius: 1.04 },
];
const random = (a, b) => {
  const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return v - Math.floor(v);
};
/** A hand's wobble: a few corners per turn, mostly straight between them, reshaped as `phase` moves. */
function wobble(seed, angle, phase) {
  const k = ((((angle / TAU) * KNOTS) % KNOTS) + KNOTS) % KNOTS;
  const i = Math.floor(k);
  const f = k - i;
  const step = Math.floor(phase);
  const g = phase - step;
  const mix = g * g * (3 - 2 * g);
  const at = (j) => {
    const q = seed + ((j + KNOTS) % KNOTS);
    return random(q, step) * (1 - mix) + random(q, step + 1) * mix;
  };
  const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
  const curve = 0.5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f * f + (3 * b - a - 3 * c + d) * f ** 3);
  return curve * 0.4 + (b + (c - b) * f) * 0.6;
}

function drawPen(ctx, pen, pose, view, { swing, phase, drawn }) {
  const N = 220;
  const points = Array.from({ length: N + 1 }, (_, i) => {
    const a = pen.from + swing + (i / N) * pen.span * drawn;
    const r = pen.radius + wobble(pen.seed, a - swing * 0.35, phase) * 0.1;
    return project(pose, [Math.cos(a) * r, Math.sin(a) * r], view);
  });
  const left = [];
  const right = [];
  points.forEach(([x, y], i) => {
    const [ax, ay] = points[Math.max(0, i - 1)];
    const [bx, by] = points[Math.min(N, i + 1)];
    const length = Math.hypot(bx - ax, by - ay) || 1;
    const t = i / N;
    const taper = Math.min(1, t / 0.24) ** 0.8 * Math.min(1, (1 - t) / 0.3) ** 0.8;
    const w = (view.size * (0.0016 + 0.0056 * taper * (0.8 + 0.2 * Math.sin(t * 9 + pen.seed)))) / length;
    left.push([x - (by - ay) * w, y + (bx - ax) * w]);
    right.push([x + (by - ay) * w, y - (bx - ax) * w]);
  });
  ctx.beginPath();
  for (const [x, y] of [...left, ...right.reverse()]) ctx.lineTo(x, y);
  ctx.fill();
}

/* --- WebGL ---------------------------------------------------------------- */
function setUp(canvas) {
  const gl = canvas.getContext('webgl2', { premultipliedAlpha: true, antialias: false });
  if (!gl) return null;
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, fragmentShader]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  return { gl, uniform: Object.fromEntries(UNIFORMS.map((n) => [n, gl.getUniformLocation(program, n)])) };
}

/**
 * Draws the discs over the whole screen of the set, following `scroller`.
 * `slot` is the empty box in the layout that the front disc should fill.
 * Returns `update({ discs, flipped })` for new picks or a flip, and `destroy()`.
 */
export function createDiscs({ scroller, slot, step, flat, onFront, onPress }) {
  const screen = scroller.closest('.tv-screen');
  const layers = ['disc-layer', 'disc-layer'].map((name) => {
    const canvas = document.createElement('canvas');
    canvas.className = name;
    canvas.setAttribute('aria-hidden', 'true');
    screen.append(canvas);
    return canvas;
  });
  const ink = layers[1].getContext('2d');
  let webgl = setUp(layers[0]);
  let discs = [];
  let flipped = null;
  let front = 0;
  let dirty = true;
  let view = null;
  let goal;
  let width;
  let height;
  let dpr;
  let wide;
  let hover = false;
  let over = false;
  let frame;
  let last = performance.now();
  const mouse = [0, 0];
  const now = { position: 0, leanX: 0, leanY: 0, swing: 0, phase: 0, drawn: 0 };
  let swingTo = 0;

  function measure() {
    const box = screen.getBoundingClientRect();
    const s = slot.getBoundingClientRect();
    if (!box.width || !s.width) return;
    const ratio = Math.min(devicePixelRatio || 1, 2);
    if (box.width !== width || box.height !== height || ratio !== dpr) {
      [width, height, dpr] = [box.width, box.height, ratio];
      for (const canvas of layers) {
        canvas.width = width * dpr;
        canvas.height = height * dpr;
      }
    }
    wide = matchMedia('(min-width: 1024px)').matches;
    goal = {
      x: s.left - box.left + s.width * (wide ? 0.53 : 0.5),
      y: s.top - box.top + s.height / 2,
      size: Math.min(s.height * 0.47, s.width * (wide ? 0.26 : 0.45)),
    };
    view ??= { ...goal };
    dirty = true;
  }

  function upload(disc) {
    if (!webgl) return;
    const { gl } = webgl;
    disc.texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, disc.texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, disc.label);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  }

  const offsetOf = (disc) => disc.slot - now.position;
  const poseOf = (disc) =>
    discPose(offsetOf(disc), { flip: disc.flip, lean: { x: now.leanX, y: now.leanY }, wide, flat });

  function drawDisc(disc) {
    const pose = poseOf(disc);
    const dim = 1 - Math.min(1, Math.abs(offsetOf(disc))) * 0.35;
    if (webgl) {
      const { gl, uniform } = webgl;
      const [x, y] = project(pose, [0, 0], view);
      const r = ((view.size * CAMERA) / (CAMERA - pose.centre[2])) * 1.32;
      gl.scissor((x - r) * dpr, (height - y - r) * dpr, 2 * r * dpr, 2 * r * dpr);
      gl.uniformMatrix3fv(uniform.M, false, pose.matrix);
      gl.uniform3fv(uniform.C, pose.centre);
      gl.uniform1f(uniform.dim, dim);
      gl.bindTexture(gl.TEXTURE_2D, disc.texture);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      return;
    }
    // No WebGL: the same label, laid flat at the same angle.
    const [cx, cy] = project(pose, [0, 0], view);
    const [ax, ay] = project(pose, [1, 0], view);
    const [bx, by] = project(pose, [0, -1], view);
    ink.save();
    ink.transform(ax - cx, ay - cy, bx - cx, by - cy, cx, cy);
    ink.beginPath();
    ink.arc(0, 0, 1, 0, TAU);
    ink.arc(0, 0, 0.135, 0, TAU, true);
    ink.clip();
    ink.fillStyle = '#b9bcc4';
    ink.fillRect(-1, -1, 2, 2);
    if (pose.matrix[8] > 0) ink.drawImage(disc.label, -1, -1, 2, 2);
    ink.restore();
  }

  function draw() {
    ink.setTransform(dpr, 0, 0, dpr, 0, 0);
    ink.clearRect(0, 0, width, height);
    if (webgl) {
      const { gl, uniform } = webgl;
      gl.viewport(0, 0, width * dpr, height * dpr);
      gl.disable(gl.SCISSOR_TEST);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.enable(gl.SCISSOR_TEST);
      gl.uniform2f(uniform.centre, view.x * dpr, (height - view.y) * dpr);
      gl.uniform1f(uniform.S, view.size * dpr);
      gl.uniform1f(uniform.D, CAMERA);
      gl.uniform1f(uniform.texel, LABEL_SIZE);
    }
    discs
      .filter((d) => d.label && Math.abs(offsetOf(d)) < 1.9)
      .sort((a, b) => Math.abs(offsetOf(b)) - Math.abs(offsetOf(a)))
      .forEach(drawDisc);
    if (now.drawn > 0.004 && discs[front]) {
      ink.fillStyle = '#efeadf';
      for (const pen of PENS) drawPen(ink, pen, poseOf(discs[front]), view, now);
    }
  }

  function tick(time) {
    frame = requestAnimationFrame(tick);
    const dt = Math.min((time - last) / 1000, 0.1);
    last = time;
    if (!view || !discs.length) return;
    let moved = dirty;
    const ease = (object, key, to, rate) => {
      const from = object[key];
      object[key] = flat || Math.abs(to - from) < 0.0004 ? to : from + (to - from) * (1 - Math.exp(-dt * rate));
      if (object[key] !== from) moved = true;
    };

    ease(now, 'position', scroller.scrollTop / (scroller.clientHeight * step), 7);
    for (const key of ['x', 'y', 'size']) ease(view, key, goal[key], 9);
    discs.forEach((disc, i) => {
      ease(disc, 'slot', i, 7);
      ease(disc, 'flip', disc.key === flipped ? 1 : 0, 6);
      if (!disc.asked && Math.abs(offsetOf(disc)) < 3) {
        disc.asked = true;
        drawLabel(disc.pick).then((label) => {
          if (!discs.includes(disc)) return;
          disc.label = label;
          upload(disc);
          dirty = true;
        });
      }
    });

    const nearest = Math.max(0, Math.min(discs.length - 1, Math.round(now.position)));
    if (nearest !== front) onFront((front = nearest));

    const x = Math.max(-1, Math.min(1, (mouse[0] - view.x) / view.size));
    const y = Math.max(-1, Math.min(1, (mouse[1] - view.y) / view.size));
    const on = hover && Math.abs(offsetOf(discs[front])) < 0.12 && hits(poseOf(discs[front]), mouse, view);
    ease(now, 'leanX', on && !flat ? x : 0, 6);
    ease(now, 'leanY', on && !flat ? y : 0, 6);
    if (on) {
      const angle = Math.atan2(-y, x) - swingTo;
      swingTo += Math.atan2(Math.sin(angle), Math.cos(angle)); // the short way round
      if (!over) now.swing = swingTo;
    }
    over = on;
    const before = now.swing;
    ease(now, 'swing', swingTo, 4);
    now.phase += Math.abs(now.swing - before) * 0.55;
    ease(now, 'drawn', on ? 1 : 0, on ? 5 : 11);
    scroller.style.cursor = on ? 'pointer' : '';

    if (!moved) return;
    dirty = false;
    draw();
  }

  const track = (e) => {
    const box = screen.getBoundingClientRect();
    mouse[0] = e.clientX - box.left;
    mouse[1] = e.clientY - box.top;
    hover = e.pointerType !== 'touch';
  };
  const leave = () => {
    hover = false;
  };
  const press = (e) => {
    if (!view || e.target.closest('button')) return;
    track(e);
    const order = discs.map((_, i) => i).sort((a, b) => Math.abs(offsetOf(discs[a])) - Math.abs(offsetOf(discs[b])));
    const hit = order.find((i) => Math.abs(offsetOf(discs[i])) < 1.6 && hits(poseOf(discs[i]), mouse, view));
    if (hit !== undefined) onPress(hit);
  };
  const lost = () => {
    webgl = null; // carry on with the flat version
    dirty = true;
  };
  scroller.addEventListener('pointermove', track);
  scroller.addEventListener('pointerleave', leave);
  scroller.addEventListener('click', press);
  layers[0].addEventListener('webglcontextlost', lost);
  const sizes = new ResizeObserver(measure);
  sizes.observe(screen);
  sizes.observe(slot);
  measure();
  frame = requestAnimationFrame(tick);

  return {
    update({ picks, keyOf, flipped: key }) {
      const old = new Map(discs.map((d) => [d.key, d]));
      discs = picks.map((pick, i) => {
        const id = keyOf(pick);
        const kept = old.get(id);
        old.delete(id);
        return kept || { key: id, pick, slot: i, flip: 0 };
      });
      for (const gone of old.values()) if (gone.texture) webgl?.gl.deleteTexture(gone.texture);
      front = Math.min(front, discs.length - 1);
      flipped = key;
      dirty = true;
    },
    destroy() {
      cancelAnimationFrame(frame);
      sizes.disconnect();
      scroller.removeEventListener('pointermove', track);
      scroller.removeEventListener('pointerleave', leave);
      scroller.removeEventListener('click', press);
      layers[0].removeEventListener('webglcontextlost', lost);
      webgl?.gl.getExtension('WEBGL_lose_context')?.loseContext();
      layers.forEach((canvas) => canvas.remove());
    },
  };
}
