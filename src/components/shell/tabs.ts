import { BookOpenText, ClipboardList, FileText, LifeBuoy, Map, Menu, NotebookPen, UserRound, UsersRound } from 'lucide-react-native';

import type { TabDef } from './AppTabs.types';

// Who gets which tabs. Home ("/", a teacher's Today) is not in the lists: it
// is the round button in the middle of the bar, with these on either side of
// it. Scan is not a tab either: it floats above the bar (see the tabs layout).

export const STUDENT_TABS: TabDef[] = [
  { name: 'learn', label: 'Learn', icon: Map },
  { name: 'practice', label: 'Practice', icon: FileText },
  { name: 'words', label: 'Words', icon: BookOpenText },
  { name: 'profile', label: 'Me', icon: UserRound },
];

export const TEACHER_TABS: TabDef[] = [
  { name: 'assign', label: 'Assign', icon: ClipboardList },
  { name: 'groups', label: 'Groups', icon: UsersRound },
  { name: 'profile', label: 'More', icon: Menu },
];

/** A support teacher whose account the office made has nothing to assign and no group to open: their own two pages take those places. */
export const SUPPORT_TABS: TabDef[] = [
  { name: 'homework-checks', label: 'Checks', icon: NotebookPen, href: '/homework-checks' },
  { name: 'support', label: 'Support', icon: LifeBuoy, href: '/support' },
  { name: 'profile', label: 'More', icon: Menu },
];
