import type { Href } from 'expo-router';
import { Armchair, Bell, BookOpenText, Bookmark, CalendarDays, ClipboardCheck, ClipboardList, Dumbbell, FileText, GraduationCap, Landmark, LibraryBig, LineChart, Map, Medal, NotebookPen, Palette, ScanLine, Target, Trophy, UserRound, UsersRound, Zap, type LucideIcon } from 'lucide-react-native';

import type { Hue } from '@/design/colors';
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
  tests: { key: 'tests', label: 'Mock tests', icon: FileText, hue: 'slate', href: '/practice', tab: true },
  bank: { key: 'bank', label: 'Question bank', icon: Zap, hue: 'primary', href: '/bank' },
  training: { key: 'training', label: 'Training Hall', icon: Dumbbell, hue: 'amber', href: '/training' },
  problems: { key: 'problems', label: 'Problem questions', icon: Bookmark, hue: 'green', href: '/problems' },
  words: { key: 'words', label: 'Words', icon: BookOpenText, hue: 'english', href: '/words', tab: true },
  universities: { key: 'universities', label: 'Universities', icon: Landmark, hue: 'blue', href: '/universities' },
  library: { key: 'library', label: 'Library', icon: LibraryBig, hue: 'amber', href: '/library' },
  competitions: { key: 'competitions', label: 'Competitions', icon: Trophy, hue: 'pink', href: '/competitions' },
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
export function sectionsFor(me: Profile): SectionGroup[] {
  if (me.kind === 'teacher')
    return [
      { title: 'Teach', sections: [S.today, S.assign, S.groups] },
      { title: 'More', sections: [S.competitions, S.library, S.universities] },
    ];
  // In a group: work from teachers, classes and a code to scan.
  const enrolled = me.kind === 'student' && me.status !== 'registered';
  return [
    { title: 'Study & practice', sections: [S.roadmaps, ...(enrolled ? [S.homework, S.levelChecks, S.exams] : []), S.tests, S.bank, S.training, S.problems, S.words, S.library, S.universities] },
    { title: 'Compete', sections: [S.competitions] },
    { title: 'You', sections: [S.progress, S.room, S.sat, ...(enrolled ? [S.classes, S.scan] : [])] },
  ];
}

export type SectionLink = { label: string; icon: LucideIcon; href: Href; tab?: boolean };

/** The quiet links under the sections. */
export function linksFor(me: Profile): SectionLink[] {
  return [
    { label: me.kind === 'teacher' ? 'More' : 'Profile', icon: UserRound, href: '/profile', tab: true },
    ...(me.kind === 'student' ? [{ label: 'Notifications', icon: Bell, href: '/notifications' as const }] : []),
    { label: 'Level Check', icon: ClipboardCheck, href: '/level-check' },
    ...(__DEV__ ? [{ label: 'Design kit', icon: Palette, href: '/kit' as const }] : []),
  ];
}
