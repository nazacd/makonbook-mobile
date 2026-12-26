import { takeLink } from '@/lib/sets/opened';

// Before the router looks for a page: the system may start the app with a
// file (a PDF from Telegram) in place of a link. Then the app opens where it
// was, or at its start, and components/sets/PdfGate takes the file from there.

export function redirectSystemPath({ path, initial }: { path: string; initial: boolean }): string | null {
  if (!takeLink(path, initial)) return path;
  return initial ? '/' : null;
}
