import { requireOptionalNativeModule } from 'expo';
import { Directory, File, Paths } from 'expo-file-system';

// A teacher's PDF on its way to the server. The chosen file is copied into the
// app's own folder at once: another app's file (Telegram's) can be read only
// for a moment, and the copy is still there when the app is opened again and
// the sending goes on. It is deleted as soon as the server has it, and when
// signing out. (Web: file.web.ts.)
//
// The picker is loaded only in a build that has its native half.

const available = requireOptionalNativeModule('ExpoDocumentPicker') != null;
export const canPickPdf = () => available;

export type Picked = { uri: string; name: string };

/** The system's own file picker, PDFs only; null when it was closed. */
export async function pickPdf(): Promise<Picked | null> {
  if (!available) return null;
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const Picker = require('expo-document-picker') as typeof import('expo-document-picker');
  const r = await Picker.getDocumentAsync({ type: 'application/pdf', copyToCacheDirectory: true, multiple: false });
  const a = r.canceled ? undefined : r.assets[0];
  return a ? { uri: a.uri, name: a.name } : null;
}

const root = new Directory(Paths.document, 'pdf-imports');
const fileOf = (key: string) => new File(root, `${key}.pdf`);

/**
 * Copies the file into the app's folder under `key` and says how big it is.
 * The name is only ever shown and sent, never used as a path: another app
 * chose it. `pdf` is false when its first bytes aren't a PDF's.
 */
export async function takeIn(from: string, key: string): Promise<{ size: number; pdf: boolean }> {
  root.create({ intermediates: true, idempotent: true });
  const file = fileOf(key);
  const source = new File(from);
  await source.copy(file, { overwrite: true });
  // The picker's copy, and the one an iPhone makes for "Open in": nobody else would delete them.
  if (from.startsWith(Paths.cache.uri) || from.includes('/Documents/Inbox/')) source.delete();
  const handle = file.open();
  try {
    const head = handle.readBytes(Math.min(1024, file.size));
    return { size: file.size, pdf: String.fromCharCode(...head).includes('%PDF') };
  } finally {
    handle.close();
  }
}

/** The name another app gave its file. */
export function nameOf(uri: string): string {
  try {
    return new File(uri).name;
  } catch {
    return '';
  }
}

export const hasFile = (key: string) => fileOf(key).exists;

export async function readPart(key: string, offset: number, length: number): Promise<Uint8Array> {
  const handle = fileOf(key).open();
  try {
    handle.offset = offset;
    return handle.readBytes(length);
  } finally {
    handle.close();
  }
}

export function removeFile(key: string) {
  const file = fileOf(key);
  if (file.exists) file.delete();
}

/** Every PDF here that isn't one of `keep`. */
export function removeOthers(keep: string[]) {
  if (!root.exists) return;
  for (const f of root.list()) if (f instanceof File && !keep.includes(f.name.replace(/\.pdf$/, ''))) f.delete();
}
