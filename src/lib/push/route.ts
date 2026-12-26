import type { Href } from 'expo-router';

import { assignedHref, kindOfSlug } from '@/components/assignments/AssignmentCard';
import { FOUNDATION_ID } from '@/lib/api/foundation';

// A notification's `link` is a path of the web app ("/homework",
// "/term-exams/41"), or the phone's own for a parent ("/parent/attendance/7?day=…"): the
// server keeps one address for both. This is the one place that turns it into
// a screen of this app, for the list and for a tapped push alike.
//
// A link whose screen isn't built yet answers null: the list then only marks
// it read, and a tapped push opens the list.

export type Role = 'student' | 'teacher' | 'parent';

type About = {
  /** A parent's: the child it is about (their screens are per child). */
  child?: number;
  /** The Arena isn't open to everyone (`hasArena`): then its links lead nowhere. */
  arena?: boolean;
};

export function hrefForLink(link: string | null | undefined, role: Role, { child, arena = true }: About = {}): Href | null {
  if (!link) return null;
  const [path = ''] = link.split(/[?#]/);
  const parts = path.replace(/^\/+|\/+$/g, '').split('/');
  const [head = '', second, third] = parts;

  if (role === 'parent') {
    if (head !== 'parent' || child == null) return null;
    // Which line of the page it is about; an old link has none. `child` says whose it is: another child's page marks nothing.
    const q = (name: string) => new RegExp(`[?&]${name}=([\\w-]+)`).exec(link)?.[1];
    const about = (o: Record<string, string | undefined>) => ({ child: String(child), day: undefined, group: undefined, week: undefined, exam: undefined, ...o });
    switch (second) {
      case undefined:
        return '/parent';
      case 'attendance':
        return { pathname: '/parent/diary', params: about({ day: q('day'), group: third && /^-?\d+$/.test(third) ? third : q('group') }) };
      case 'homework':
        return { pathname: '/parent/diary', params: about({ day: q('day'), group: q('group') }) };
      case 'rating':
        return { pathname: '/parent/grades', params: about({ day: q('day'), week: q('week'), exam: q('exam'), group: q('group') }) };
      case 'teachers':
        return '/parent/teachers';
      case 'report':
        return '/parent/report';
      case 'notifications':
        return '/parent/notifications';
    }
    return null;
  }

  if (head === '') return '/';
  // The Foundation course (spec 41): its due dates link to /foundation; its pages' web paths open the same screens.
  // A lesson or an extra stop started, an extra stop added (spec 42.3): /foundation/lessons/<id>, /foundation/extra-stops/<id>.
  // Teachers get the flow on Today and their groups' pages, not the course's pages (its teacher's view is the website's).
  if (head === 'foundation') return role === 'student' ? foundationHref(second, third, link) : null;
  // Another course's pages (/courses/<course>/…): only the Foundation course is on the phone so far.
  if (head === 'courses') return role === 'student' && second === FOUNDATION_ID ? foundationHref(parts[2], parts[3], link) : null;
  // Work from a teacher: the three lists under Learn.
  const kind = role === 'student' ? kindOfSlug(head) : null;
  if (kind) return assignedHref(kind);
  // Teachers' own homework: a set that was read (its check opens at once if questions wait), the reminder's group.
  if (role === 'teacher' && head === 'homework') {
    const set = /[?&]set=([\w-]+)/.exec(link)?.[1];
    const group = /[?&]group=(\d+)/.exec(link)?.[1];
    return set ? { pathname: '/homework/set/[id]', params: { id: set, start: '1' } } : { pathname: '/homework/give', params: group ? { group } : {} };
  }
  if (role === 'teacher' && head === 'assignments') return second ? { pathname: '/assign/[id]', params: { id: second } } : '/assign';
  switch (head) {
    case 'support-bookings':
      // A teacher's bookings of support lessons for their students.
      if (role !== 'teacher') return null;
      return second ? { pathname: '/support-bookings/[id]', params: { id: second } } : '/support-bookings';
    case 'support':
      // Students ask and book; a support teacher plans (the same screen, by who is signed in).
      return '/support';
    case 'rating':
      // A student's month; a teacher's lesson sheet.
      return '/rating';
    case 'term-exams':
      // Teachers no longer see exams: the examiners do, in the admin panel (D59).
      if (role !== 'student') return null;
      return second && /^\d+$/.test(second) ? { pathname: '/term-exams/[seat]', params: { seat: second } } : '/term-exams';
    case 'arena':
      if (!arena) return null;
      switch (second) {
        case 'chat':
          return third ? { pathname: '/arena/chat/[channel]', params: { channel: third } } : '/arena/chat';
        case 'cups':
          return third ? { pathname: '/arena/cups/[id]', params: { id: third } } : '/arena/cups';
        case 'duel':
          return third ? { pathname: '/arena/duel/[id]', params: { id: third } } : '/arena';
        case 'players':
          return third ? { pathname: '/arena/players/[id]', params: { id: third } } : '/arena';
        case 'friends':
          return '/arena/friends';
        case 'rooms':
          return '/arena/rooms';
        case 'ranks':
          return '/arena/ranks';
        case 'live':
          return '/arena/live';
      }
      return '/arena';
    case 'practice':
      if (second === 'test' && third) return { pathname: '/practice/test/[code]', params: { code: third } };
      return '/practice';
    case 'competitions':
      return second ? { pathname: '/competitions/[id]', params: { id: second } } : '/competitions';
    case 'progress':
      return '/progress';
    case 'room':
      return '/room';
    case 'library':
      return '/library';
    case 'classes':
      return role === 'student' ? '/classes' : null;
    case 'roadmaps':
      // The old Foundation roadmap's screens lead to the new course while it is on.
      if (role !== 'student') return null;
      return second ? { pathname: '/roadmap/[id]', params: { id: second } } : '/learn';
  }
  return null;
}

/** `/foundation`, `/foundation/stops/d-01`, `/foundation/lessons/m-f-01-01?step=practice`, `/foundation/extra-stops/<id>`, `/foundation/attempts/<id>`. */
function foundationHref(second: string | undefined, third: string | undefined, link: string): Href {
  if (!third) return '/foundation';
  switch (second) {
    case 'stops':
      return { pathname: '/foundation/stops/[unitId]', params: { unitId: third } };
    case 'lessons': {
      const step = /[?&]step=([^&#]+)/.exec(link)?.[1];
      return step ? { pathname: '/foundation/lessons/[lessonId]/[part]', params: { lessonId: third, part: decodeURIComponent(step) } } : { pathname: '/foundation/lessons/[lessonId]', params: { lessonId: third } };
    }
    case 'extra-stops':
      return { pathname: '/foundation/extra-stops/[stopId]', params: { stopId: third } };
    case 'attempts':
      return { pathname: '/foundation/attempts/[id]', params: { id: third } };
  }
  return '/foundation';
}
