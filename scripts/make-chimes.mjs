// Builds assets/sounds/chime-*.wav: the three short chimes a toast plays
// (src/lib/sounds.ts). They are the web app's chimes, note for note: there
// WebAudio makes them as they play (makonbook-web/app/src/lib/sounds.ts); a
// phone plays a file, so the same notes are written out here. Nothing is
// recorded or downloaded, and the same input always gives the same bytes.
// Run it again only if the web's notes change:
//
//   node scripts/make-chimes.mjs
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, '../assets/sounds');

const RATE = 44100;
/** The web's numbers. */
const NOTES = { achievement: [880, 1319], quest: [784, 1047], challenge: [659, 880, 1319] };
const STEP = 0.11; // from one note's start to the next
const QUIET = 0.0001;
const PEAK = 0.18;
const ATTACK = 0.015; // quiet to peak
const DECAY = 0.32; // back to quiet, counted from the note's start
const STOP = 0.35; // the oscillator is switched off

// A triangle wave as WebAudio's oscillator makes it: its odd harmonics, each
// 1/n² as loud, and none above half the sample rate (so nothing folds back).
function triangle(freq, t) {
  let sum = 0;
  for (let n = 1, sign = 1; n * freq < RATE / 2; n += 2, sign = -sign) sum += (sign * Math.sin(2 * Math.PI * n * freq * t)) / (n * n);
  return (8 / Math.PI ** 2) * sum;
}

// The gain's two exponential ramps (exponentialRampToValueAtTime).
function gain(t) {
  if (t < 0 || t >= STOP) return 0;
  if (t < ATTACK) return QUIET * (PEAK / QUIET) ** (t / ATTACK);
  if (t < DECAY) return PEAK * (QUIET / PEAK) ** ((t - ATTACK) / (DECAY - ATTACK));
  return QUIET;
}

function wav(notes) {
  const samples = Math.ceil(((notes.length - 1) * STEP + STOP) * RATE);
  const data = Buffer.alloc(44 + samples * 2);
  data.write('RIFF', 0, 'ascii');
  data.writeUInt32LE(36 + samples * 2, 4);
  data.write('WAVEfmt ', 8, 'ascii');
  data.writeUInt32LE(16, 16); // the format chunk's length
  data.writeUInt16LE(1, 20); // PCM
  data.writeUInt16LE(1, 22); // one channel
  data.writeUInt32LE(RATE, 24);
  data.writeUInt32LE(RATE * 2, 28); // bytes a second
  data.writeUInt16LE(2, 32); // bytes a sample
  data.writeUInt16LE(16, 34); // bits a sample
  data.write('data', 36, 'ascii');
  data.writeUInt32LE(samples * 2, 40);
  for (let i = 0; i < samples; i++) {
    const t = i / RATE;
    let v = 0;
    notes.forEach((freq, n) => {
      const local = t - n * STEP;
      v += gain(local) * triangle(freq, local);
    });
    data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, v)) * 32767), 44 + i * 2);
  }
  return data;
}

mkdirSync(out, { recursive: true });
for (const [kind, notes] of Object.entries(NOTES)) {
  const file = join(out, `chime-${kind}.wav`);
  const data = wav(notes);
  writeFileSync(file, data);
  console.log(`${file}: ${notes.join(' → ')} Hz, ${((data.length - 44) / 2 / RATE).toFixed(2)} s, ${(data.length / 1024).toFixed(1)} KB`);
}
