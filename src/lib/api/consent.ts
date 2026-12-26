import { useMutation, useQueryClient } from '@tanstack/react-query';

import { useAppConfig } from './accounts';
import { api } from './client';
import { meQueryKey, useMe } from './queries';
import type { Profile } from './types';

// What the stores ask an app to ask first: whether a person's text may go to
// the AI company behind Mako and the check of chats and names, and whether
// they have read the Arena's chat rules. The answers are the account's (in
// the profile, `/v1/me`), so they are given once for every phone. An older
// server sends neither: then nothing is asked and everything is as before.

/** true, false, null (not asked yet), or undefined: the server doesn't ask. */
export type AiAnswer = boolean | null | undefined;
export const aiAnswer = (me: Profile | undefined): AiAnswer => me?.ai_permission?.allowed;

/** The rules' number: raise it when their words change so that people must read them again (components/consent/words). */
export const CHAT_RULES_VERSION = 1;
export const rulesAccepted = (me: Profile | undefined): boolean => {
  const rules = me?.chat_rules;
  return !rules || (rules.version ?? 0) >= CHAT_RULES_VERSION;
};

/** Names that wait for a person to look at them, because no AI may: until then the old ones show. */
export const namesWaiting = (me: Profile | undefined) => me?.names_waiting ?? { username: null, first_name: null, last_name: null };

export function useAiAnswer(): AiAnswer {
  return aiAnswer(useMe().data);
}

/** Saves the answer; it can be changed as often as they like. What depends on it (Mako, homework mistakes, importing a PDF) is read again. */
export function useAnswerAi() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (allowed: boolean) => api.PUT('/v1/me/ai-permission', { body: { allowed } }),
    onSuccess: (me) => {
      queryClient.setQueryData(meQueryKey, me);
      for (const queryKey of [['tutor'], ['foundation'], ['teacher-homework']]) void queryClient.invalidateQueries({ queryKey });
    },
  });
}

export function useAcceptRules() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => api.PUT('/v1/me/chat-rules', { body: { version: CHAT_RULES_VERSION } }),
    onSuccess: (me) => queryClient.setQueryData(meQueryKey, me),
  });
}

/** Where to write to the school, when the server names an address. */
export function useContactEmail(): string | null {
  return useAppConfig().data?.contact_email || null;
}

// --- Reporting what Mako wrote ---

/** One thing Mako wrote: a message of a conversation, the explanation of a homework mistake, a hint, or a question he made. */
export type MakoAnswer = { message_id: number } | { thread_id: string } | { question_id: string; hint: number } | { remix_id: string };
export type ReportReason = 'wrong' | 'unclear' | 'offensive' | 'other';

export function useReportAnswer() {
  return useMutation({ mutationFn: ({ answer, reason, note }: { answer: MakoAnswer; reason: ReportReason; note: string }) => api.POST('/v1/me/tutor/reports', { body: { ...answer, reason, note } }) });
}
