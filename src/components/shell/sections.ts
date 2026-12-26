import type { Href } from 'expo-router';
import { Armchair, Bell, BookOpenText, Bookmark, CalendarDays, ClipboardCheck, ClipboardList, Crown, Dumbbell, FileText, GraduationCap, Landmark, LibraryBig, LifeBuoy, LineChart, Map, Medal, NotebookPen, Palette, ScanLine, ScrollText, Swords, Target, Trophy, UserRound, UsersRound, Zap, type LucideIcon } from 'lucide-react-native';

import type { Hue } from '@/design/colors';
import { hasArena, supportOnly } from '@/lib/api/queries';
import type { Profile } from '@/lib/api/types';

// Every section of the app: its word, its icon and its colour, the same
// wherever it is named (the sections sheet, Home's shortcuts). Only sections
// whose screens exist are listed; a new one is added here when it is built.

export type Section = {
  key: string;
  label: string;
  icon: LucideIcon;
  hue: Hue;
  href: Href;
  /** One of the tabs: opened by switching to it, not by pushing a page. */
  tab?: boolean;
};

export type SectionGroup = { title: string; sections: Section[] };

const S = {
  roadmaps: { key: 'roadmaps', label: 'Roadmaps', icon: Map, hue: 'teal', href: '/learn', tab: true },
  homework: { key: 'homework', label: 'Homework', icon: NotebookPen, hue: 'blue', href: '/assigned/homework' },
  levelChecks: { key: 'level-checks', label: 'Level checks', icon: LineChart, hue: 'violet', href: '/assigned/level-checks' },
  exams: { key: 'exams', label: 'Exams', icon: GraduationCap, hue: 'orange', href: '/assigned/exams' },
  // The school's own exams on paper (the API's spec 35), not the mock tests a teacher sets as "Exams" above.
  homeworkChecks: { key: 'homework-checks', label: 'Homework checks', icon: NotebookPen, hue: 'green', href: '/homework-checks' },
  support: { key: 'support', label: 'Support lessons', icon: LifeBuoy, hue: 'teal', href: '/support' },
  rating: { key: 'rating', label: 'Rating', icon: Crown, hue: 'amber', href: '/rating' },
  termExams: { key: 'term-exams', label: 'Mid-term & final', icon: ScrollText, hue: 'accent', href: '/term-exams' },
  tests: { key: 'tests', label: 'Mock tests', icon: FileText, hue: 'slate', href: '/practice', tab: true },
  bank: { key: 'bank', label: 'Question bank', icon: Zap, hue: 'primary', href: '/bank' },
  training: { key: 'training', label: 'Training Hall', icon: Dumbbell, hue: 'amber', href: '/training' },
  problems: { key: 'problems', label: 'Problem questions', icon: Bookmark, hue: 'green', href: '/problems' },
  words: { key: 'words', label: 'Words', icon: BookOpenText, hue: 'english', href: '/words', tab: true },
  universities: { key: 'universities', label: 'Universities', icon: Landmark, hue: 'blue', href: '/universities' },
  library: { key: 'library', label: 'Library', icon: LibraryBig, hue: 'amber', href: '/library' },
  competitions: { key: 'competitions', label: 'Competitions', icon: Trophy, hue: 'pink', href: '/competitions' },
  arena: { key: 'arena', label: 'Arena', icon: Swords, hue: 'violet', href: '/arena' },
  progress: { key: 'progress', label: 'Progress', icon: Medal, hue: 'accent', href: '/progress' },
  room: { key: 'room', label: 'Mako’s room', icon: Armchair, hue: 'violet', href: '/room' },
  sat: { key: 'sat', label: 'Your SAT', icon: Target, hue: 'teal', href: '/goals' },
  classes: { key: 'classes', label: 'Classes', icon: CalendarDays, hue: 'math', href: '/classes' },
  scan: { key: 'scan', label: 'Check in', icon: ScanLine, hue: 'primary', href: '/scan' },
  today: { key: 'today', label: 'Today', icon: CalendarDays, hue: 'primary', href: '/', tab: true },
  assign: { key: 'assign', label: 'Assign', icon: ClipboardList, hue: 'blue', href: '/assign', tab: true },
  groups: { key: 'groups', label: 'Groups', icon: UsersRound, hue: 'teal', href: '/groups', tab: true },
  levelCheck: { key: 'level-check', label: 'Level Check', icon: ClipboardCheck, hue: 'violet', href: '/level-check' },
} satisfies Record<string, Section>;

export const SECTIONS: Record<keyof typeof S, Section> = S;

/** The sections someone can open, in groups, for the sections sheet. */
export function sectionsFor(me: Profile, { homeworkChecks = false, bookings = false }: { /** The API has them (an older one answers 404). */ homeworkChecks?: boolean; /** They can book support lessons for their students. */ bookings?: boolean } = {}): SectionGroup[] {
  const arena = hasArena(me) ? [S.arena] : [];
  if (me.kind === 'teacher')
    return [
      // Homework checks only for the teachers the office made support teachers; support lessons for them and for whoever can book one.
      { title: 'Teach', sections: [S.today, ...(supportOnly(me) ? [] : [S.assign, S.groups, S.rating]), ...(me.support ? [...(homeworkChecks ? [S.homeworkChecks] : []), S.support] : bookings ? [S.support] : [])] },
      { title: 'More', sections: [...arena, S.competitions, S.library, S.universities] },
    ];
  // In a group: work from teachers, classes and a code to scan.
  const enrolled = me.kind === 'student' && me.status !== 'registered';
  return [
    { title: 'Study & practice', sections: [S.roadmaps, ...(enrolled ? [S.homework, S.levelChecks, S.exams, S.termExams, S.support] : []), S.tests, S.bank, S.training, S.problems, S.words, S.library, S.universities] },
    { title: 'Compete', sections: [...arena, S.competitions] },
    { title: 'You', sections: [S.progress, S.room, S.sat, ...(enrolled ? [S.rating, S.classes, S.scan] : [])] },
  ];
}

export type SectionLink = { label: string; icon: LucideIcon; href: Href; tab?: boolean };

/** The quiet links under the sections. */
export function linksFor(me: Profile): SectionLink[] {
  return [
    { label: me.kind === 'teacher' ? 'More' : 'Profile', icon: UserRound, href: '/profile', tab: true },
    { label: 'Notifications', icon: Bell, href: '/notifications' as const },
    { label: 'Level Check', icon: ClipboardCheck, href: '/level-check' },
    ...(__DEV__ ? [{ label: 'Design kit', icon: Palette, href: '/kit' as const }] : []),
  ];
}
