import { Asset } from 'expo-asset';
import { Directory, File, Paths } from 'expo-file-system';

import { bookFile } from '@/lib/api/library';

// The Library's books on the phone: each PDF as the server gave it, kept so a
// book read once opens with no connection, and the reader's page beside them
// (the web view may only read files of its own folder).

const root = new Directory(Paths.document, 'library');
const pdf = (id: string) => new File(root, `${id}.pdf`);
// Named by its version: a new build of the page replaces the old one.
const READER = 'reader-1.html';

export const hasBook = (id: string) => pdf(id).exists;

/** The ids of the books kept on this phone. */
export function booksOnPhone(): string[] {
  if (!root.exists) return [];
  return root
    .list()
    .filter((f): f is File => f instanceof File && f.name.endsWith('.pdf'))
    .map((f) => f.name.slice(0, -4));
}

/** Fetches a book's PDF onto the phone (large: straight to disk, never through memory). */
export async function downloadBook(id: string, onProgress?: (part: number) => void): Promise<void> {
  root.create({ intermediates: true, idempotent: true });
  const { url, headers } = bookFile(id);
  // Into a temporary file first: a download cut short must never pass for the book.
  const part = new File(root, `${id}.part`);
  await File.downloadFileAsync(url, part, {
    headers,
    idempotent: true,
    onProgress: onProgress ? ({ bytesWritten, totalBytes }) => totalBytes > 0 && onProgress(bytesWritten / totalBytes) : undefined,
  });
  await part.move(pdf(id), { overwrite: true });
}

export function removeBook(id: string) {
  const file = pdf(id);
  if (file.exists) file.delete();
}

/** Every book of every person (the files aren't personal): when an account is deleted from this phone. */
export function removeAllBooks() {
  if (root.exists) root.delete();
}

/** Where the reader's page and a book's file are, for the web view: the page is put beside the books first. */
export async function readerFiles(id: string): Promise<{ page: string; book: string; folder: string }> {
  root.create({ intermediates: true, idempotent: true });
  const page = new File(root, READER);
  if (!page.exists) {
    const asset = await Asset.fromModule(require('../../../assets/reader/reader.html')).downloadAsync();
    if (!asset.localUri) throw new Error('reader page missing');
    await new File(asset.localUri).copy(page);
  }
  return { page: page.uri, book: pdf(id).uri, folder: root.uri };
}
