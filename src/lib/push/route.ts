import type { Href } from 'expo-router';

import { assignedHref, kindOfSlug } from '@/components/assignments/AssignmentCard';

// A notification's `link` is a path of the web app ("/homework",
// "/term-exams/41"), or the phone's own for a parent ("/parent/report"): the
// server keeps one address for both. This is the one place that turns it into
// a screen of this app, for the list and for a tapped push alike.
//
// A link whose screen isn't built yet answers null: the list then only marks
// it read, and a tapped push opens the list.

export type Role = 'student' | 'teacher' | 'parent';

export function hrefForLink(link: string | null | undefined, role: Role, /** A parent's: the child it is about (their screens are per child). */ child?: number): Href | null {
  if (!link) return null;
  const [path = ''] = link.split(/[?#]/);
  const parts = path.replace(/^\/+|\/+$/g, '').split('/');
  const [head = '', second, third] = parts;

  if (role === 'parent') {
    if (head !== 'parent' || child == null) return null;
    const kid = String(child);
    switch (second) {
      case undefined:
        return '/parent';
      case 'attendance':
        return third && /^-?\d+$/.test(third) ? { pathname: '/parent/attendance/[groupId]', params: { groupId: third, child: kid } } : '/parent';
      case 'report':
        return { pathname: '/parent/report', params: { child: kid } };
      case 'rating':
        return { pathname: '/parent/rating', params: { child: kid } };
      case 'notifications':
        return { pathname: '/parent/notifications', params: { child: kid } };
    }
    return null;
  }

  if (head === '') return '/';
  // Work from a teacher: the three lists under Learn.
  const kind = role === 'student' ? kindOfSlug(head) : null;
  if (kind) return assignedHref(kind);
  if (role === 'teacher' && head === 'assignments') return second ? { pathname: '/assign/[id]', params: { id: second } } : '/assign';
  switch (head) {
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
  }
  return null;
}
