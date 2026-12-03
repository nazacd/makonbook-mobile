// The web build (development only) has no disk: books aren't kept, and the
// reader, a web view of local files, isn't there. The shelf still shows.

export const hasBook = (_id: string) => false;
export const booksOnPhone = (): string[] => [];
export async function downloadBook(_id: string, _onProgress?: (part: number) => void): Promise<void> {
  throw new Error('Books are read in the phone app.');
}
export function removeBook(_id: string) {}
export function removeAllBooks() {}
export async function readerFiles(_id: string): Promise<{ page: string; book: string; folder: string }> {
  throw new Error('Books are read in the phone app.');
}
