import { Bell, BookOpenCheck, CalendarCheck, Crown, Flame, LifeBuoy, MessageCircle, Megaphone, Presentation, ScrollText, Swords, UserCheck, type LucideIcon } from 'lucide-react-native';

// What a person can switch off, one by one: the server's categories (the
// API's spec 39.5), with the words Settings shows and the Android channel
// each is shown through. The ids are the server's.

export type Category = {
  id: string;
  label: string;
  about: string;
  icon: LucideIcon;
  /** Android: shown as a heads-up banner (the rest arrive quietly in the shade). */
  loud: boolean;
};

export const CATEGORIES: Record<string, Category> = {
  homework: { id: 'homework', label: 'Homework and tests', about: 'New work from your teachers, and its deadlines.', icon: BookOpenCheck, loud: true },
  exams: { id: 'exams', label: 'Mid-term and final exams', about: 'When they are, your results, re-checks.', icon: ScrollText, loud: true },
  support: { id: 'support', label: 'Support lessons', about: 'A lesson is booked, changed or starts soon.', icon: LifeBuoy, loud: true },
  rating: { id: 'rating', label: 'Lesson ratings', about: 'Your teacher rated a lesson.', icon: Crown, loud: false },
  classes: { id: 'classes', label: 'Classes', about: 'A class starts in half an hour.', icon: Presentation, loud: true },
  reminders: { id: 'reminders', label: 'Streak reminder', about: 'In the evening, when today hasn’t continued your streak yet.', icon: Flame, loud: false },
  news: { id: 'news', label: 'New tests and competitions', about: 'A new mock test opens, a competition starts.', icon: Megaphone, loud: false },
  arena: { id: 'arena', label: 'Arena', about: 'Challenges, friend requests, your cup matches.', icon: Swords, loud: true },
  arena_chat: { id: 'arena_chat', label: 'Arena messages', about: 'A friend wrote to you.', icon: MessageCircle, loud: true },
  teaching: { id: 'teaching', label: 'Your teaching', about: 'Ratings due today, a PDF that is ready to check, re-check requests, support requests.', icon: Presentation, loud: true },
  // A parent's: their words are in lib/parent/i18n (Uzbek and Russian).
  attendance: { id: 'attendance', label: 'Attendance', about: '', icon: UserCheck, loud: true },
  office: { id: 'office', label: 'The office', about: '', icon: CalendarCheck, loud: true },
};

/** A category the app doesn't know yet (a newer server): shown plainly. */
export const categoryOf = (id: string): Category => CATEGORIES[id] ?? { id, label: id.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase()), about: '', icon: Bell, loud: false };

/** The same id means something else to a teacher: the reminder for a group without homework. */
const FOR_TEACHERS: Record<string, Category> = {
  homework: { ...CATEGORIES.homework!, label: 'Reminders to give homework', about: 'After a lesson, when a group has no homework yet.' },
};
export const categoryFor = (teacher: boolean) => (id: string) => (teacher ? FOR_TEACHERS[id] : undefined) ?? categoryOf(id);

/** The channel for what has no category of its own. */
export const GENERAL = 'general';

/** Every Android channel the app makes: the server sends to a category's channel only when the phone says it has it. */
export const CHANNELS: string[] = [GENERAL, ...Object.keys(CATEGORIES)];
