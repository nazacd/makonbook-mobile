import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';
import { AppState } from 'react-native';

import { api, ApiError, request, sameSession } from '@/lib/api/client';

import { hasFile, nameOf, readPart, removeFile, removeOthers, takeIn, type Picked } from './file';
import type { PdfSet, Subject, UploadState } from './types';

// A PDF on its way to the server, in small parts: each is safe to send again,
// so a lost connection or a closed app loses nothing. What is being sent is
// written down (AsyncStorage) beside the copy of the file (./file) and goes on
// when the app opens again, for the same person. One key makes one set at
// most, however often it is tried. Once the server has it all, the file is
// deleted here and the rest is the server's work.
//
// It lives outside React: sending goes on when the screen is left. Signing
// out deletes it all: the PDF is a teacher's.

export type Problem = { code: string; message: string };
export type Upload = {
  key: string;
  person: string;
  name: string;
  title: string;
  subject: Subject;
  size: number;
  partSize: number;
  parts: number;
  have: number[];
  /** Finish even though this teacher sent the same file before. */
  again: boolean;
  phase: 'sending' | 'same' | 'failed' | 'done';
  /** Why it waits: it is tried again by itself. */
  waiting: 'offline' | 'server' | null;
  /** 'same': the set made from this file before. 'done': the new one. */
  set: PdfSet | null;
  problem: Problem | null;
};

/** The file chosen and not sent yet: the import screen's. */
export type Draft = { key: string; name: string; size: number; pdf: boolean };

const KEY = '@makonbook/pdf-uploads';
const BACKOFF = [1, 2, 4, 8, 15];
const PART_TIMEOUT_MS = 90_000;
const AT_ONCE = 2;

let uploads: Upload[] = [];
let draft: Draft | null = null;
let ready: Promise<void> = Promise.resolve();
const running = new Set<string>();
const wakes = new Map<string, () => void>();
const listeners = new Set<() => void>();
/** Counts sign-outs. */
let era = 0;

export const uploadsNow = () => uploads;
export const draftNow = () => draft;
export function subscribeUploads(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}
const tell = () => listeners.forEach((l) => l());

let saving = Promise.resolve();
function save() {
  const at = era;
  saving = saving
    .then(async () => {
      if (at !== era) return;
      const kept = uploads.filter((u) => u.phase === 'sending' || u.phase === 'same');
      if (kept.length > 0) await AsyncStorage.setItem(KEY, JSON.stringify(kept));
      else await AsyncStorage.removeItem(KEY);
    })
    .catch(() => {});
}

const one = (key: string) => uploads.find((u) => u.key === key);
function patch(key: string, p: Partial<Upload>) {
  uploads = uploads.map((u) => (u.key === key ? { ...u, ...p } : u));
  tell();
  save();
}

/** "Ratios_2 (1).pdf" → "Ratios 2": the title to propose. */
export const titleOf = (name: string) =>
  name
    .replace(/\.pdf$/i, '')
    .replace(/[_\s]+/g, ' ')
    .replace(/\s*\(\d+\)$/, '')
    .trim()
    .slice(0, 120);

/** Takes a chosen file into the app; the import screen shows it. */
export async function setDraft(file: Picked): Promise<void> {
  const at = era;
  const key = Crypto.randomUUID();
  const { size, pdf } = await takeIn(file.uri, key);
  if (at !== era) return removeFile(key);
  dropDraft();
  const name = (file.name || nameOf(file.uri) || 'Homework.pdf').slice(0, 200);
  draft = { key, name: /\.pdf$/i.test(name) ? name : `${name}.pdf`, size, pdf };
  tell();
}

export function dropDraft() {
  if (!draft) return;
  removeFile(draft.key);
  draft = null;
  tell();
}

/** Sends the draft on its way; its key stays its name. */
export function send(person: string, d: Draft, subject: Subject, title: string) {
  uploads = [{ key: d.key, person, name: d.name, title, subject, size: d.size, partSize: 0, parts: 0, have: [], again: false, phase: 'sending', waiting: null, set: null, problem: null }, ...uploads];
  draft = null;
  tell();
  save();
  void run(d.key);
}

/** The same file was sent before and the teacher wants it read again. */
export function readAgain(key: string) {
  patch(key, { phase: 'sending', again: true, set: null, problem: null });
  void run(key);
}

export function tryAgain(key: string) {
  patch(key, { phase: 'sending', waiting: null, problem: null });
  void run(key);
}

/** Taken away: while being sent, after a problem, or when its set is seen. */
export function drop(key: string) {
  uploads = uploads.filter((u) => u.key !== key);
  removeFile(key);
  wakes.get(key)?.();
  tell();
  save();
}

/** At the start: goes on with what this person was sending. Anything of anyone else's is deleted. */
export function resumeUploads(person: string): Promise<void> {
  const at = era;
  ready = ready
    .then(async () => {
      const saved = JSON.parse((await AsyncStorage.getItem(KEY)) ?? '[]') as Upload[];
      if (at !== era) return;
      const here = new Set(uploads.map((u) => u.key));
      const mine = saved.filter((u) => u.person === person && !here.has(u.key) && hasFile(u.key));
      uploads = [...uploads.filter((u) => u.person === person), ...mine.map((u) => ({ ...u, waiting: null }))];
      removeOthers([...uploads.map((u) => u.key), ...(draft ? [draft.key] : [])]);
      tell();
      save();
      for (const u of uploads) if (u.phase === 'sending') void run(u.key);
    })
    .catch(() => {});
  return ready;
}

export function kickUploads() {
  for (const wake of [...wakes.values()]) wake();
}

/** Signed out: nothing more is sent and no file stays. */
export async function forgetUploads(): Promise<void> {
  era++;
  uploads = [];
  draft = null;
  kickUploads();
  tell();
  try {
    removeOthers([]);
    await AsyncStorage.removeItem(KEY);
  } catch {
    // The next start deletes it: it belongs to nobody signed in.
  }
}

const base = '/v1/teacher/homework/uploads';
const details = (e: unknown) => (e instanceof ApiError ? (e.body as { error?: { missing?: number[]; set?: PdfSet } } | undefined)?.error : undefined);

async function sendParts(u: Upload, alive: () => boolean) {
  const todo = Array.from({ length: u.parts }, (_, n) => n).filter((n) => !u.have.includes(n));
  const work = async () => {
    for (let n = todo.shift(); n !== undefined && alive(); n = todo.shift()) {
      const bytes = await readPart(u.key, n * u.partSize, Math.min(u.partSize, u.size - n * u.partSize));
      if (!alive()) return;
      await request<{ have: number[]; parts: number }>('PUT', `${base}/${u.key}/parts/${n}`, undefined, { bytes, contentType: 'application/octet-stream' }, { timeoutMs: PART_TIMEOUT_MS });
      if (!alive()) return;
      // Two at a time: each answer may not know of the other's yet.
      patch(u.key, { have: [...new Set([...(one(u.key)?.have ?? []), n])], waiting: null });
    }
  };
  const all = await Promise.allSettled(Array.from({ length: AT_ONCE }, work));
  const failed = all.find((r) => r.status === 'rejected');
  if (failed) throw failed.reason;
}

async function run(key: string) {
  if (running.has(key)) return;
  running.add(key);
  const at = era;
  const same = sameSession();
  const alive = () => at === era && same() && one(key)?.phase === 'sending';
  let tries = 0;
  let restarts = 0;
  try {
    while (alive()) {
      const u = one(key)!;
      const before = u.have.length;
      try {
        if (!u.partSize) {
          const s = await api.post<UploadState>(base, { key, size: u.size, name: u.name, subject: u.subject, title: u.title });
          if (!alive()) return;
          if (s.set) return done(key, s.set);
          patch(key, { partSize: s.part_size, parts: s.parts, have: s.have, waiting: null });
        } else if (u.have.length < u.parts) {
          await sendParts(u, alive);
        } else {
          const set = await request<PdfSet>('POST', `${base}/${key}/finish`, { again: u.again }, undefined, { timeoutMs: PART_TIMEOUT_MS });
          if (alive()) done(key, set);
          return;
        }
        tries = 0;
      } catch (e) {
        if (!alive()) return;
        const code = e instanceof ApiError ? e.code : 'unknown';
        const more = details(e);
        if (code === 'parts_missing') {
          const missing = more?.missing;
          patch(key, { have: missing ? one(key)!.have.filter((n) => !missing.includes(n)) : [] });
          if (++restarts > 5) return patch(key, { phase: 'failed', problem: { code, message: '' } });
          continue;
        }
        if (code === 'same_file' && more?.set) return patch(key, { phase: 'same', set: more.set, waiting: null });
        if (code === 'not_found' && ++restarts <= 3) {
          // The server keeps a half-sent file for a day: from the start, under the same key.
          patch(key, { partSize: 0, parts: 0, have: [] });
          continue;
        }
        const limited = code === 'rate_limited' || code === 'unknown';
        if (!(e instanceof ApiError) || !(e.transient || (e.status === 429 && limited))) return patch(key, { phase: 'failed', waiting: null, problem: { code, message: e instanceof ApiError ? e.message : '' } });
        if ((one(key)?.have.length ?? 0) > before) tries = 0;
        patch(key, { waiting: code === 'network' || code === 'timeout' ? 'offline' : 'server' });
        const seconds = Math.min(60, Math.max(BACKOFF[Math.min(tries++, BACKOFF.length - 1)]!, e.retryAfter ?? 0));
        await new Promise<void>((go) => {
          const timer = setTimeout(go, seconds * 1000);
          wakes.set(key, () => {
            clearTimeout(timer);
            go();
          });
        });
        wakes.delete(key);
      }
    }
  } finally {
    running.delete(key);
    // Started again in the very moment this ended.
    if (alive()) void run(key);
  }
}

function done(key: string, set: PdfSet) {
  removeFile(key);
  patch(key, { phase: 'done', set, waiting: null });
}

// Back in front: what waited goes at once.
AppState.addEventListener('change', (s) => {
  if (s === 'active') kickUploads();
});
