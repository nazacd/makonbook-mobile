import type { MyRating } from '@/lib/api/rating';
import type { Group, GroupAttendance, Weekday } from '@/lib/api/types';
import { normalCase, parseClassName, roomNumber } from '@/lib/groups';
import { addDays, schoolDate } from '@/lib/schedule';

import type { PDay, PDiary, PExam, PGrades, PHome, PLesson, PNews, PTeachers, PWeek, Subject } from './pages';
import type { ChildHomeworkCheck } from './types';

// The four pages from the calls an older API has: the schedule, attendance,
// the month's ratings with the exam results, and the homework checks. What
// none of them says stays out: no course grade, no phone numbers.

export type Legacy = { groups: Group[]; attendance: GroupAttendance[]; rating: MyRating | null; checks: ChildHomeworkCheck[]; now: number };

const subjectOf = (name: string, discipline = ''): Subject => {
  const s = parseClassName(name, discipline).subject;
  return s === 'Math' ? 'math' : s === 'English' ? 'english' : null;
};
const DAYS: Weekday[] = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
const weekday = (date: string) => DAYS[new Date(`${date}T00:00:00Z`).getUTCDay()]!;
/** A clock at the school (UTC+5) on a day, as a moment. */
const at = (date: string, time: string) => new Date(`${date}T${time}:00+05:00`).toISOString();

/** The lessons the schedule has on a day, with what is known about them. */
function lessonsOn(l: Legacy, date: string): PLesson[] {
  const out: PLesson[] = [];
  for (const g of l.groups) {
    const slots = g.schedule.filter((s) => s.weekdays.includes(weekday(date)) && (!s.begin_date || date >= s.begin_date) && (!s.end_date || date <= s.end_date)).sort((a, b) => a.begin_time.localeCompare(b.begin_time));
    const said = l.attendance.find((x) => x.group_id === g.id)?.days.find((d) => d.date === date)?.state;
    // Two lessons on one day are two: both have the day's attendance, the first has the homework.
    if (slots.length > 0) slots.forEach((slot, i) => out.push(lesson(l, { id: g.id, name: g.name }, g.discipline, date, slot, said, i === 0)));
    else if (said) out.push(lesson(l, { id: g.id, name: g.name }, g.discipline, date, undefined, said));
  }
  // A group they have left: only what was written down.
  for (const a of l.attendance) {
    const said = a.days.find((d) => d.date === date)?.state;
    if (said && !l.groups.some((g) => g.id === a.group_id)) out.push(lesson(l, { id: a.group_id, name: a.group_name }, a.discipline, date, undefined, said));
  }
  return out.sort((a, b) => (a.begin ?? '').localeCompare(b.begin ?? ''));
}

function lesson(l: Legacy, group: { id: number; name: string }, discipline: string, date: string, slot: Group['schedule'][number] | undefined, said: 'present' | 'late' | 'absent' | undefined, first = true): PLesson {
  const starts = slot ? at(date, slot.begin_time) : null;
  const ends = slot ? at(date, slot.end_time) : null;
  const check = !first ? undefined : l.checks.find((c) => c.group.id === group.id && c.day === date);
  // Over for an hour and nobody wrote it down: neutral, not an absence.
  const state = said ?? (starts && Date.parse(starts) > l.now ? 'planned' : ends && Date.parse(ends) + 3_600_000 > l.now ? 'waiting' : 'not_recorded');
  return { group, subject: subjectOf(group.name, discipline), date, begin: slot?.begin_time ?? null, end: slot?.end_time ?? null, starts_at: starts, ends_at: ends, room: slot?.classroom ? roomNumber(slot.classroom) : '', state, homework: check && state !== 'absent' ? (check.done ? 'done' : 'not_done') : null };
}

const weeksOf = (l: Legacy): PWeek[] => (l.rating?.weeks ?? []).map((w) => ({ week: w.week, until: w.until, given_on: w.until, group: { id: w.group_id, name: w.group_name }, subject: subjectOf(w.group_name), grade: w.grade, from: w.from, homework: w.homework, progress: w.progress, activity: w.activity, attendance: w.attendance, behavior: w.behavior, comment: w.comment, teacher_name: w.teacher_name }));

const examsOf = (l: Legacy): PExam[] =>
  (l.rating?.term_grades ?? []).map((t) => ({ exam_id: null, kind: t.term, title: t.title ?? '', date: t.awarded_on, group: { id: t.group_id, name: t.group_name }, subject: subjectOf(t.group_name), status: 'checked', score: t.score, maximum: t.maximum, percent: t.percent, grade: Math.round((t.percent / 20) * 10) / 10, counts: true }));

const LOW = 3;

export function homeOf(l: Legacy): PHome {
  const today = schoolDate(l.now);
  let next: PLesson | null = null;
  for (let n = 0; n < 14 && !next; n++) next = lessonsOn(l, addDays(today, n)).find((x) => x.state === 'planned') ?? null;
  const news: PNews[] = [];
  for (let n = 0; n < 7; n++) {
    const date = addDays(today, -n);
    for (const x of lessonsOn(l, date)) {
      if (x.state === 'planned' || x.state === 'waiting' || x.state === 'not_recorded') continue;
      news.push({ kind: 'lesson', attention: x.state === 'absent' || x.homework === 'not_done', date, open: `/parent/attendance/${x.group.id}?day=${date}`, lesson: x, week: null, exam: null });
    }
  }
  // When a week's grade was given isn't known: it stands on the week's last day.
  for (const w of weeksOf(l)) if (w.until >= addDays(today, -7)) news.push({ kind: 'week', attention: w.grade != null && w.grade < LOW, date: w.until > today ? today : w.until, open: `/parent/rating?week=${w.week}&group=${w.group.id}`, lesson: null, week: w, exam: null });
  for (const e of examsOf(l)) if (e.date >= addDays(today, -14)) news.push({ kind: 'exam', attention: e.grade != null && e.grade < LOW, date: e.date, open: `/parent/rating?group=${e.group.id}`, lesson: null, week: null, exam: e });
  news.sort((a, b) => Number(b.attention) - Number(a.attention) || b.date.localeCompare(a.date));
  return { today, lessons_today: lessonsOn(l, today), next_lesson: next, news: news.slice(0, 20) };
}

export function gradesOf(l: Legacy): PGrades {
  const weeks = weeksOf(l);
  const exams = examsOf(l);
  const left = [...weeks, ...exams].map((x) => x.group).filter((g, i, all) => !l.groups.some((x) => x.id === g.id) && all.findIndex((x) => x.id === g.id) === i);
  const one = (group: { id: number; name: string }, discipline: string, now: boolean) => ({ subject: subjectOf(group.name, discipline), group: { id: group.id, name: group.name }, now, course: null, weeks: weeks.filter((w) => w.group.id === group.id), exams: exams.filter((e) => e.group.id === group.id), earlier: [] });
  return { today: schoolDate(l.now), subjects: [...l.groups.map((g) => one(g, g.discipline, true)), ...left.map((g) => one(g, '', false))], month: null };
}

export function diaryOf(l: Legacy, asked: string | null): PDiary {
  const today = schoolDate(l.now);
  const thisMonth = today.slice(0, 7);
  const month = asked ?? thisMonth;
  const months = [...new Set([thisMonth, ...l.attendance.flatMap((g) => g.days.map((d) => d.date.slice(0, 7))), ...l.checks.map((c) => c.day.slice(0, 7))])].sort().reverse().slice(0, 6);
  const days: PDay[] = [];
  const coming: PDay[] = [];
  const horizon = addDays(today, 14);
  for (let date = `${month}-01`; date.slice(0, 7) === month; date = addDays(date, 1)) {
    // The schedule is today's, and says nothing of when the child joined: of the past only what was written down counts.
    const lessons = lessonsOn(l, date).filter((x) => x.state !== 'not_recorded' || date >= addDays(today, -1));
    if (lessons.length === 0) continue;
    if (date <= today) days.unshift({ date, lessons });
    else if (date <= horizon) coming.push({ date, lessons });
  }
  const all = days.flatMap((d) => d.lessons);
  const count = (f: (x: PLesson) => boolean) => all.filter(f).length;
  const late = count((x) => x.state === 'late');
  const came = count((x) => x.state === 'present') + late;
  const absent = count((x) => x.state === 'absent');
  return { month, months, today, summary: { lessons: came + absent, came, late, absent, absent_hollihop: 0, homework_done: count((x) => x.homework === 'done'), homework_not_done: count((x) => x.homework === 'not_done') }, days, coming };
}

export function teachersOf(l: Legacy): PTeachers {
  const by = new Map<string, PTeachers['teachers'][number]>();
  for (const g of l.groups)
    for (const raw of new Set(g.schedule.flatMap((s) => s.teachers))) {
      const name = normalCase(raw);
      const t = by.get(name) ?? { id: by.size + 1, name, photo_url: null, phone: null, telegram: null, groups: [] };
      t.groups.push({ id: g.id, name: g.name, subject: subjectOf(g.name, g.discipline) });
      by.set(name, t);
    }
  return { teachers: [...by.values()], support_teachers: [], school: { phone: null } };
}
