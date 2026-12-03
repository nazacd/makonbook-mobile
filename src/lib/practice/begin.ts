import { router } from 'expo-router';

import { describeError } from '@/lib/api/errors';
import { PracticeOpenError, useDiscardPractice, useStartPractice, type PracticeRequest } from '@/lib/api/practiceSets';
import { confirm } from '@/lib/confirm';

/**
 * Starting a set from the question bank: straight to the runner. One set at
 * a time: when another is open, the person chooses to continue it or to
 * discard it and start the new one.
 */
export function useBegin() {
  const start = useStartPractice();
  const discard = useDiscardPractice();
  const open = (id: string) => router.push({ pathname: '/assessment/[id]', params: { id } });
  const begin = (body: PracticeRequest) =>
    start.mutate(body, {
      onSuccess: (a) => open(a.id),
      onError: (e) => {
        if (!(e instanceof PracticeOpenError)) return;
        const set = e.open;
        const answered = Object.values(set.answers).filter((v) => v != null && v !== '').length;
        confirm({
          title: 'You have a set in progress',
          message: `${set.title}: ${answered} of ${set.questions.length} answered. Finish it, or discard it to start the new one. What you answered stays in your analytics.`,
          cancel: 'Continue it',
          confirm: 'Discard it',
          destructive: true,
          onConfirm: () => discard.mutate(set.id, { onSuccess: () => begin(body) }),
          onCancel: () => open(set.id),
        });
      },
    });
  const failure = start.error && !(start.error instanceof PracticeOpenError) ? start.error : discard.error;
  return { begin, busy: start.isPending || discard.isPending, error: failure ? describeError(failure) : null };
}
