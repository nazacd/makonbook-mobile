import { useMemo } from 'react';

import { useNow } from '@/lib/clock';
import { schoolClock, schoolDate } from '@/lib/schedule';

// The season the app wears today, and the holiday if one is on: the same
// rules as the web app's lib/season.ts. From the calendar at the school
// (Dec–Feb winter, Mar–May spring, Jun–Aug summer, Sep–Nov autumn). Holidays
// are short windows inside a season that Mako celebrates. The moving ones
// (the two Hayits) are dated below, to be updated each year with the web's.

export type Season = 'winter' | 'spring' | 'summer' | 'autumn';

export type HolidayKey = 'new-year' | 'navruz' | 'womens-day' | 'ramazon-hayit' | 'qurbon-hayit' | 'independence' | 'teachers-day' | 'constitution';
export type Holiday = { key: HolidayKey; greeting: string; english: string };

const GREETINGS: Record<HolidayKey, { uz: string; en: string }> = {
  'new-year': { uz: 'Yangi yil muborak!', en: 'Happy New Year!' },
  navruz: { uz: 'Navro‘z muborak!', en: 'Happy Navruz!' },
  'womens-day': { uz: '8-mart bayramingiz muborak!', en: 'Happy Women’s Day!' },
  'ramazon-hayit': { uz: 'Ramazon hayiti muborak!', en: 'Eid Mubarak!' },
  'qurbon-hayit': { uz: 'Qurbon hayiti muborak!', en: 'Eid al-Adha Mubarak!' },
  independence: { uz: 'Mustaqillik kuni muborak!', en: 'Happy Independence Day!' },
  'teachers-day': { uz: 'O‘qituvchilar kuni muborak!', en: 'Happy Teachers’ Day!' },
  constitution: { uz: 'Konstitutsiya kuni muborak!', en: 'Happy Constitution Day!' },
};

// Every year, as (month, day) windows, inclusive; one crossing New Year is split.
const EVERY_YEAR: { key: HolidayKey; start: [number, number]; end: [number, number] }[] = [
  { key: 'new-year', start: [12, 25], end: [12, 31] },
  { key: 'new-year', start: [1, 1], end: [1, 3] },
  { key: 'womens-day', start: [3, 7], end: [3, 8] },
  { key: 'navruz', start: [3, 17], end: [3, 25] },
  { key: 'independence', start: [8, 30], end: [9, 2] },
  { key: 'teachers-day', start: [10, 1], end: [10, 1] },
  { key: 'constitution', start: [12, 8], end: [12, 8] },
];
// The Hayits follow the lunar calendar: the day and the one after, per year.
const DATED: { key: HolidayKey; days: string[] }[] = [
  { key: 'ramazon-hayit', days: ['2026-03-20', '2026-03-21', '2027-03-09', '2027-03-10', '2028-02-26', '2028-02-27'] },
  { key: 'qurbon-hayit', days: ['2026-05-27', '2026-05-28', '2027-05-16', '2027-05-17', '2028-05-05', '2028-05-06'] },
];

export function seasonForMonth(month: number): Season {
  if (month === 12 || month <= 2) return 'winter';
  if (month <= 5) return 'spring';
  if (month <= 8) return 'summer';
  return 'autumn';
}

const holiday = (key: HolidayKey): Holiday => ({ key, greeting: GREETINGS[key].uz, english: GREETINGS[key].en });

/** The holiday on a school date ("YYYY-MM-DD"), if there is one. */
export function holidayForDate(date: string): Holiday | null {
  for (const h of DATED) if (h.days.includes(date)) return holiday(h.key);
  const md = Number(date.slice(5, 7)) * 100 + Number(date.slice(8, 10));
  for (const h of EVERY_YEAR) if (md >= h.start[0] * 100 + h.start[1] && md <= h.end[0] * 100 + h.end[1]) return holiday(h.key);
  return null;
}

export type SeasonState = { season: Season; holiday: Holiday | null; /** The calendar date at the school, yyyy-mm-dd. */ date: string };

export function currentSeason(at: number): SeasonState {
  const date = schoolDate(at);
  return { season: seasonForMonth(Number(date.slice(5, 7))), holiday: holidayForDate(date), date };
}

/** Today's season and holiday; read again as the day turns. */
export function useSeason(): SeasonState {
  const date = schoolDate(useNow());
  return useMemo(() => currentSeason(Date.parse(`${date}T12:00:00+05:00`)), [date]);
}

/** The hour at the school, 0–23. */
export const schoolHour = (at: number) => Number(schoolClock(at).slice(0, 2));
