import { useMemo } from 'react';

import type { ArenaQuestion } from '@/lib/api/arena';
import type { PackageImage } from '@/lib/practice/types';

/** A question's figures as RichContent takes them: their sizes by key, and the server's signed links. */
export function useQuestionImages(q: ArenaQuestion) {
  return useMemo(() => {
    const images: Record<string, PackageImage> = {};
    const links: Record<string, string> = {};
    for (const [key, img] of Object.entries(q.images)) {
      images[key] = { file: key, bytes: 0, width: img.width, height: img.height };
      links[key] = img.url;
    }
    return { images, links };
  }, [q.images]);
}

export type Letter = 'A' | 'B' | 'C' | 'D';
export const LETTERS: Letter[] = ['A', 'B', 'C', 'D'];
