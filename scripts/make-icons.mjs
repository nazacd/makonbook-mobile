// Builds the app's icon files from one picture, store/brand/icon-master.png:
// the SATMAKON shield, white on violet, 1024 × 1024, chosen by the school on
// 6 Dec 2026 from candidates generated with Higgsfield (from the brand's own
// shield as the reference). The same picture always gives the same files. Run
// it again only when the master changes:
//
//   node scripts/make-icons.mjs
//
// What it writes, and who reads it (app.json):
//   assets/app-icon.png             the icon as it is: iOS, the web's favicon
//   assets/adaptive-foreground.png  Android: the shield alone, inside the safe circle
//   assets/adaptive-background.png  Android: the violet field without the shield
//   assets/adaptive-monochrome.png  Android's themed icons: the shield's white parts
//   assets/launch-mark.png          the splash and the launch screen: the icon as a rounded tile
//   store/icon-512.png              the stores' listings
//
// jimp-compact comes with Expo's own image tools (it is what prebuild resizes
// icons with), so nothing is added for this.
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const Jimp = createRequire(import.meta.url)('jimp-compact');

const SIZE = 1024;
/**
 * Android keeps the middle 61 % of an adaptive icon clear of every mask (a
 * circle of that diameter). The shield is fitted into a smaller circle than
 * that, 50 %: at 61 % its top corners all but touched a round mask's edge.
 */
const SAFE = 0.5;
/** iOS rounds an icon's corners by about this share of its side; the launch mark is rounded the same. */
const CORNER = 0.225;

const master = await Jimp.read(join(root, 'store/brand/icon-master.png'));
if (master.bitmap.width !== SIZE || master.bitmap.height !== SIZE) throw new Error(`the master must be ${SIZE} × ${SIZE}`);
const src = master.bitmap.data;
const at = (x, y) => (y * SIZE + x) * 4;
const light = (i) => (src[i] + src[i + 1] + src[i + 2]) / 3;

// The field's own lightness, from the corners; the shield's outline is white.
const FIELD = Math.max(light(at(2, 2)), light(at(SIZE - 3, 2)), light(at(2, SIZE - 3)), light(at(SIZE - 3, SIZE - 3)), light(at(SIZE / 2, 2)), light(at(2, SIZE / 2)));
const WALL = (FIELD + 255) / 2; // lighter than this is the shield's outline

// The field is everything that can be reached from the edge without crossing
// the white outline; the rest, outline and all it encloses, is the shield.
const field = new Uint8Array(SIZE * SIZE);
const queue = [];
const visit = (x, y) => {
  const p = y * SIZE + x;
  if (field[p] || light(p * 4) > WALL) return;
  field[p] = 1;
  queue.push(p);
};
for (let k = 0; k < SIZE; k++) {
  visit(k, 0);
  visit(k, SIZE - 1);
  visit(0, k);
  visit(SIZE - 1, k);
}
while (queue.length) {
  const p = queue.pop();
  const x = p % SIZE;
  const y = (p - x) / SIZE;
  if (x > 0) visit(x - 1, y);
  if (x < SIZE - 1) visit(x + 1, y);
  if (y > 0) visit(x, y - 1);
  if (y < SIZE - 1) visit(x, y + 1);
}

// The shield's box.
let x0 = SIZE, y0 = SIZE, x1 = 0, y1 = 0;
for (let y = 0; y < SIZE; y++) {
  for (let x = 0; x < SIZE; x++) {
    if (field[y * SIZE + x]) continue;
    if (x < x0) x0 = x;
    if (x > x1) x1 = x;
    if (y < y0) y0 = y;
    if (y > y1) y1 = y;
  }
}
const box = { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
if (box.w < SIZE * 0.3 || box.w > SIZE * 0.9) throw new Error('could not find the shield in the master');

// The shield alone. Its rim blends into the field in the master: a rim pixel
// (one beside the field) is made white, as see-through as it was violet.
const whiteness = (i) => Math.max(0, Math.min(1, (light(i) - FIELD) / (255 - FIELD)));
const beside = (x, y) => (x > 0 && field[y * SIZE + x - 1]) || (x < SIZE - 1 && field[y * SIZE + x + 1]) || (y > 0 && field[(y - 1) * SIZE + x]) || (y < SIZE - 1 && field[(y + 1) * SIZE + x]);
const shield = new Jimp(SIZE, SIZE, 0x00000000);
const mono = new Jimp(SIZE, SIZE, 0x00000000);
for (let y = 0; y < SIZE; y++) {
  for (let x = 0; x < SIZE; x++) {
    const i = at(x, y);
    const w = Math.round(255 * whiteness(i));
    // Themed icons take only a shape: the shield's white parts.
    mono.bitmap.data.set([255, 255, 255, field[y * SIZE + x] ? 0 : w], i);
    if (field[y * SIZE + x]) continue;
    if (beside(x, y)) shield.bitmap.data.set([255, 255, 255, w], i);
    else shield.bitmap.data.set([src[i], src[i + 1], src[i + 2], 255], i);
  }
}

// The field without the shield: its colour at each distance from the middle
// (the master's field is lighter in the middle), painted over the whole square.
const rings = Math.ceil(Math.hypot(SIZE, SIZE) / 2) + 1;
const sum = Array.from({ length: rings }, () => [0, 0, 0, 0]);
for (let y = 0; y < SIZE; y++) {
  for (let x = 0; x < SIZE; x++) {
    // Clear of the shield's box by a margin: its glow is part of the field, its rim is not.
    if (!field[y * SIZE + x] || (x > box.x - 6 && x < box.x + box.w + 6 && y > box.y - 6 && y < box.y + box.h + 6)) continue;
    const r = Math.round(Math.hypot(x - SIZE / 2 + 0.5, y - SIZE / 2 + 0.5));
    const i = at(x, y);
    const s = sum[r];
    s[0] += src[i];
    s[1] += src[i + 1];
    s[2] += src[i + 2];
    s[3] += 1;
  }
}
const ring = sum.map((s) => (s[3] ? [s[0] / s[3], s[1] / s[3], s[2] / s[3]] : null));
const first = ring.findIndex(Boolean);
for (let r = 0; r < rings; r++) if (!ring[r]) ring[r] = ring[r < first ? first : r - 1];
const background = new Jimp(SIZE, SIZE, 0x000000ff);
for (let y = 0; y < SIZE; y++) {
  for (let x = 0; x < SIZE; x++) {
    const c = ring[Math.round(Math.hypot(x - SIZE / 2 + 0.5, y - SIZE / 2 + 0.5))];
    background.bitmap.data.set([Math.round(c[0]), Math.round(c[1]), Math.round(c[2]), 255], at(x, y));
  }
}

/** A layer for Android: the shield (or its shape) scaled to sit inside the safe circle, centred. */
function inSafeCircle(layer) {
  const scale = (SIZE * SAFE) / Math.hypot(box.w, box.h);
  const w = Math.round(box.w * scale);
  const h = Math.round(box.h * scale);
  const cut = layer.clone().crop(box.x, box.y, box.w, box.h).resize(w, h, Jimp.RESIZE_BICUBIC);
  return new Jimp(SIZE, SIZE, 0x00000000).composite(cut, Math.round((SIZE - w) / 2), Math.round((SIZE - h) / 2));
}

/** The icon as a tile: corners rounded off into nothing, as the phone shows it. */
function tile(side) {
  const out = master.clone().resize(side, side, Jimp.RESIZE_BICUBIC);
  const r = side * CORNER;
  out.scan(0, 0, side, side, function (x, y, i) {
    const dx = x < r ? r - x - 0.5 : x >= side - r ? x - (side - r) + 0.5 : 0;
    const dy = y < r ? r - y - 0.5 : y >= side - r ? y - (side - r) + 0.5 : 0;
    if (dx <= 0 || dy <= 0) return;
    // A soft edge one pixel wide.
    this.bitmap.data[i + 3] = Math.round(255 * Math.max(0, Math.min(1, r - Math.hypot(dx, dy) + 0.5)));
  });
  return out;
}

mkdirSync(join(root, 'store'), { recursive: true });
const write = async (image, path) => {
  await image.writeAsync(join(root, path));
  console.log(path);
};
await write(master.clone(), 'assets/app-icon.png');
await write(inSafeCircle(shield), 'assets/adaptive-foreground.png');
await write(background, 'assets/adaptive-background.png');
await write(inSafeCircle(mono), 'assets/adaptive-monochrome.png');
await write(tile(512), 'assets/launch-mark.png');
await write(master.clone().resize(512, 512, Jimp.RESIZE_BICUBIC), 'store/icon-512.png');
console.log(`shield ${box.w} × ${box.h} at ${box.x}, ${box.y}`);
