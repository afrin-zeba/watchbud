// Where each disc sits, and which one is under the pointer. 3x3 matrices are column-major, as WebGL wants them.
export const CAMERA = 4.6; // distance from the viewer, in disc radii
const TILT_AXIS = [Math.SQRT1_2, Math.SQRT1_2, 0];

const mul = (a, b) =>
  [0, 1, 2].flatMap((c) => [0, 1, 2].map((r) => a[r] * b[c * 3] + a[r + 3] * b[c * 3 + 1] + a[r + 6] * b[c * 3 + 2]));

function turn([x, y, z], angle) {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const t = 1 - c;
  return [
    t * x * x + c, t * x * y + s * z, t * x * z - s * y,
    t * x * y - s * z, t * y * y + c, t * y * z + s * x,
    t * x * z + s * y, t * y * z - s * x, t * z * z + c,
  ];
}

/**
 * How a disc lies, `offset` places from the centre (0 = in front, 1 = next).
 * `flip` runs 0 to 1, `lean` is the pointer's pull on the front disc, `wide` is the laptop layout,
 * and `flat` is the reduced-motion version: discs slide past without rolling.
 */
export function discPose(offset, { flip = 0, lean = { x: 0, y: 0 }, wide = true, flat = false } = {}) {
  const near = Math.max(0, 1 - Math.abs(offset));
  const roll = flat ? 0 : offset;
  let matrix = turn([0, 0, 1], 0.22 - roll * 1.15);
  matrix = mul(turn(TILT_AXIS, -0.62 + roll * 0.1 + flip * Math.PI), matrix);
  matrix = mul(turn([0, 1, 0], lean.x * 0.3 * near), mul(turn([1, 0, 0], lean.y * 0.3 * near), matrix));
  const centre = wide
    ? [offset * 2.12, offset * (offset < 0 ? 1.12 : 0.86), offset * 0.22 - (1 - near) * 0.15]
    : [offset * 1.75, -Math.abs(offset) * 0.5, -Math.abs(offset) * 0.6];
  return { matrix, centre };
}

/** Screen position of a point on (or beside) a disc. `view` is { x, y, size }: the wheel's centre and a disc radius in pixels. */
export function project({ matrix: m, centre }, [px, py], view) {
  const [x, y, z] = [0, 1, 2].map((r) => m[r] * px + m[r + 3] * py + centre[r]);
  const k = (view.size * CAMERA) / (CAMERA - z);
  return [view.x + k * x, view.y - k * y];
}

/** Whether a screen point falls on the disc. */
export function hits({ matrix: m, centre }, [sx, sy], view) {
  const normal = [m[6], m[7], m[8]];
  const ray = [(sx - view.x) / view.size, (view.y - sy) / view.size, -CAMERA];
  const from = [-centre[0], -centre[1], CAMERA - centre[2]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const t = -dot(from, normal) / dot(ray, normal);
  return Math.hypot(...from.map((v, i) => v + ray[i] * t)) < 1;
}
