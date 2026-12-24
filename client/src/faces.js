import loader from '@mediapipe/tasks-vision/vision_wasm_internal.js?url';
import binary from '@mediapipe/tasks-vision/vision_wasm_internal.wasm?url';

const MODEL =
  'https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite';
const PATIENCE_MS = 12_000;
const SIZE = 320;
const SURE = 0.7; // any lower and it sees faces in knees and hands, and the framing dodges those instead
let detector;

/** Starts fetching the face finder (about 4 MB, kept by the browser). Resolves to null if it can't be had in time. */
export function warmUpFaces() {
  detector ??= Promise.race([
    import('@mediapipe/tasks-vision').then(({ FaceDetector }) =>
      FaceDetector.createFromOptions(
        { wasmLoaderPath: loader, wasmBinaryPath: binary },
        { baseOptions: { modelAssetPath: MODEL }, runningMode: 'IMAGE', minDetectionConfidence: SURE },
      ),
    ),
    new Promise((done) => setTimeout(done, PATIENCE_MS, null)),
  ]).catch(() => null);
  return detector;
}

const steps = (length, size) => {
  const n = Math.ceil((length - size) / (size * 0.55));
  return Array.from({ length: n + 1 }, (_, i) => (n ? ((length - size) * i) / n : 0));
};

/** Faces in an image as [left, top, width, height] fractions. The model only sees large faces, so it looks at overlapping squares. */
export async function findFaces(img) {
  const finder = await warmUpFaces();
  if (!finder) return [];
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const seen = [];
  for (const share of [1, 0.6]) {
    const size = Math.min(img.width, img.height) * share;
    for (const top of steps(img.height, size)) {
      for (const left of steps(img.width, size)) {
        await new Promise((next) => setTimeout(next)); // let the wheel keep turning between looks
        ctx.drawImage(img, left, top, size, size, 0, 0, SIZE, SIZE);
        const k = size / SIZE;
        for (const { boundingBox: b, categories } of finder.detect(canvas).detections) {
          seen.push([left + b.originX * k, top + b.originY * k, b.width * k, b.height * k, categories[0].score]);
        }
      }
    }
  }
  // The same face turns up in several squares: keep the surest sighting.
  const faces = [];
  for (const [x, y, w, h] of seen.sort((a, b) => b[4] - a[4])) {
    const again = faces.some((f) => Math.hypot(f[0] + f[2] / 2 - x - w / 2, f[1] + f[3] / 2 - y - h / 2) < Math.max(f[2], w) / 2);
    if (!again) faces.push([x, y, w, h]);
  }
  return faces.map(([x, y, w, h]) => [x / img.width, y / img.height, w / img.width, h / img.height]);
}
