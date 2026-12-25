import type { AiAnswer } from '@/lib/api/consent';
import { hasArena } from '@/lib/api/queries';
import type { Profile } from '@/lib/api/types';

// The words of what is asked before a person's text goes to an AI, and of the
// Arena's chat rules: one place for the app's sheet and the Arena's. They
// must say what the server does (the API's specs 33 and 34) and nothing else,
// like store/privacy-policy.txt.

/** The company behind the AI. */
export const AI_COMPANY = 'Anthropic';

export const AI_TITLE = 'May we send your text to an AI?';
export const AI_INTRO = `Some parts of SATMAKON work with an AI made by a company called ${AI_COMPANY}. If you say yes, we send it:`;
export const AI_NOT_SENT = 'We don’t send your phone number or your email address.';
export const AI_YES = 'Yes, you can send it';
export const AI_NO = 'No, thanks';

/** What is sent for this person: only what they have. `imports`: PDFs can be imported here. */
export function aiSends(me: Profile | undefined, imports = false): string[] {
  const enrolled = me?.kind === 'student' && me.status !== 'registered';
  return [
    // A teacher's own homework: only where a PDF can be imported.
    ...(imports ? ['The PDFs you import as homework: their pages, to read the questions and find the answers.'] : []),
    ...(enrolled ? ['What you ask Mako, with the exercise and your answer. That is how he writes his answers.'] : []),
    ...(hasArena(me) ? ['Your messages in the Arena, with a few messages before them. They are checked before others read them.'] : []),
    'Names you choose, for yourself or a cup, and word decks you share. They are checked too.',
    'What you write when you report a message, a player or a mistake in a question.',
    // The office's SAT results: a certificate's name is compared with the students' (the API's spec 37).
    ...(enrolled ? ['Your name and groups, if the office matches an SAT certificate to you.'] : []),
  ];
}

/** What "no" means, said before they choose. */
export function aiIfNo(me: Profile | undefined, imports = false): string {
  const off = [...(imports ? ['you can’t import a PDF'] : []), ...(me?.kind === 'student' && me.status !== 'registered' ? ['Mako is off'] : []), ...(hasArena(me) ? ['you can read the chats but not write in them'] : []), 'a person at the school looks at the names and decks first'];
  const list = off.length > 1 ? `${off.slice(0, -1).join(', ')}, and ${off.at(-1)}` : off[0]!;
  return `If you say no, ${list}. Your homework and results don’t change. You can choose again at any time in ${me?.kind === 'teacher' ? 'More' : 'Me'}.`;
}

export const answerWord = (a: AiAnswer) => (a === true ? 'Allowed' : a === false ? 'Not allowed' : 'Not asked yet');

export const RULES_TITLE = 'Chat rules';
/** Changed so that people must read them again: raise CHAT_RULES_VERSION (lib/api/consent). */
export const RULES = [
  'Be kind. No insults, threats or hate, and nothing sexual.',
  'Keep private things private: no phone numbers, addresses or other contacts in chats everyone can read.',
  'No advertising and no spam.',
  'Don’t share answers to tests or duels.',
  'Be yourself: don’t pretend to be someone else or a member of staff.',
];
export const RULES_AFTER = 'Messages that break the rules are taken down, and someone who keeps breaking them can’t write for a while. If you see one, hold it to report it or to block its writer.';
