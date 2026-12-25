import { router } from 'expo-router';
import { useState } from 'react';

import { notify } from '@/lib/confirm';
import { canPickPdf, pickPdf } from '@/lib/sets/file';
import { setDraft } from '@/lib/sets/upload';

/** "Import a PDF": the system's file picker at once, then the import page with the file on it. */
export function usePdfPick({ stay = false }: { /** Already on the import page. */ stay?: boolean } = {}) {
  const [busy, setBusy] = useState(false);
  const pick = async (group?: number) => {
    if (busy) return;
    if (!canPickPdf()) return notify({ title: 'Update the app', message: 'This version can’t open files yet. Update SATMAKON to import a PDF.' });
    setBusy(true);
    try {
      const file = await pickPdf();
      if (!file) return;
      await setDraft(file);
      if (!stay) router.push({ pathname: '/homework/import', params: group ? { group: String(group) } : {} });
    } catch {
      notify({ title: 'Couldn’t open the file', message: 'Try again, or save the PDF to your phone first and choose it there.' });
    } finally {
      setBusy(false);
    }
  };
  return { pick, busy };
}
