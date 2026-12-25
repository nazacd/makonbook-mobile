import * as Picker from 'expo-document-picker';

// The same on the web (where the app is only tried out): the file stays in
// memory, so what was being sent is gone after a reload.

export const canPickPdf = () => true;

export type Picked = { uri: string; name: string };

const files = new Map<string, Blob>();
const picked = new Map<string, Blob>();

export async function pickPdf(): Promise<Picked | null> {
  const r = await Picker.getDocumentAsync({ type: 'application/pdf', base64: false });
  const a = r.canceled ? undefined : r.assets[0];
  if (!a?.file) return null;
  picked.set(a.uri, a.file);
  return { uri: a.uri, name: a.name };
}

export async function takeIn(from: string, key: string): Promise<{ size: number; pdf: boolean }> {
  const blob = picked.get(from) ?? (await (await fetch(from)).blob());
  files.set(key, blob);
  return { size: blob.size, pdf: (await blob.slice(0, 1024).text()).includes('%PDF') };
}

export const nameOf = (uri: string) => decodeURIComponent(uri.split('/').pop() ?? '');
export const hasFile = (key: string) => files.has(key);
export const readPart = async (key: string, offset: number, length: number) => new Uint8Array(await files.get(key)!.slice(offset, offset + length).arrayBuffer());
export const removeFile = (key: string) => void files.delete(key);

export function removeOthers(keep: string[]) {
  for (const k of files.keys()) if (!keep.includes(k)) files.delete(k);
}
