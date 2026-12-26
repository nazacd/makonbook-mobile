import { lessonName } from '@/lib/bookings/slots';
import { addDays } from '@/lib/schedule';

import { dayMonth, longWeekday, monthName, weekIn, type Lang } from './i18n';
import type { FiveKey, PCourse, PDiary, PExam, PLesson, PPart, PWeek, Subject } from './pages';

// Everything the four pages say, as whole short sentences in Uzbek and
// Russian. The server sends facts; nothing here is a percent, a code or a
// short form. "Keep an eye on it", never "help with the work". In Russian the
// child is «ребёнок», so no sentence guesses whether it is a boy or a girl.

type Named = { subject: Subject; group: { name: string } };
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

const UZ_SUBJECT = { math: 'Matematika', english: 'Ingliz tili' };
const RU_SUBJECT = { math: 'Математика', english: 'Английский язык' };
const RU_OF = { math: 'математики', english: 'английского языка' };
const RU_ON = { math: 'математике', english: 'английскому языку' };

export const subjectName = (lang: Lang, x: Named) => (x.subject ? (lang === 'uz' ? UZ_SUBJECT : RU_SUBJECT)[x.subject] : lessonName(x.group.name));
const ofLesson = (x: Named) => (x.subject ? RU_OF[x.subject] : `«${lessonName(x.group.name)}»`);
const onSubject = (x: Named) => (x.subject ? RU_ON[x.subject] : `«${lessonName(x.group.name)}»`);

/** 4.4 → "4,4"; 4 → "4". */
export const num = (n: number) => String(Math.round(n * 10) / 10).replace('.', ',');

export type Tone = 'good' | 'fair' | 'low' | 'none';
/** A grade's word and how it is coloured; the word always stands beside the colour. Null is "no grade yet", never a 0. */
export function gradeWord(lang: Lang, grade: number | null): { word: string; tone: Tone } {
  if (grade == null) return { word: lang === 'uz' ? 'hali baho yo‘q' : 'оценки пока нет', tone: 'none' };
  if (grade >= 4.5) return { word: lang === 'uz' ? 'a’lo' : 'отлично', tone: 'good' };
  if (grade >= 3.5) return { word: lang === 'uz' ? 'yaxshi' : 'хорошо', tone: 'good' };
  if (grade >= 3) return { word: lang === 'uz' ? 'qoniqarli' : 'удовлетворительно', tone: 'fair' };
  return { word: lang === 'uz' ? 'yaxshilash kerak' : 'нужно подтянуть', tone: 'low' };
}

/** What happened in a lesson, in one sentence. */
export function lessonSentence(lang: Lang, x: PLesson): string {
  if (lang === 'uz') {
    const s = subjectName(lang, x);
    const homework = x.homework === 'done' ? ', uy vazifasi bajarilgan' : x.homework === 'not_done' ? ', uy vazifasi bajarilmagan' : '';
    switch (x.state) {
      case 'present':
        return `${s} darsiga keldi${homework}.`;
      case 'late':
        return `${s} darsiga kechikib keldi${homework}.`;
      case 'absent':
        return `${s} darsiga kelmadi.`;
      case 'waiting':
        return `${s} darsi boshlandi. Kelgani tez orada ko‘rinadi.`;
      case 'planned':
        return `${s} darsi bor${x.begin ? `, soat ${x.begin} da` : ''}.`;
      default:
        // Nobody knows whether they came; the homework is known.
        return x.homework ? `${s} darsining uy vazifasi ${x.homework === 'done' ? 'bajarilgan' : 'bajarilmagan'}.` : `${s} darsi bo‘ldi. Davomat belgilanmagan.`;
    }
  }
  const homework = x.homework === 'done' ? ', домашнее задание выполнено' : x.homework === 'not_done' ? ', домашнее задание не выполнено' : '';
  switch (x.state) {
    case 'present':
      return `Ребёнок пришёл на урок ${ofLesson(x)}${homework}.`;
    case 'late':
      return `Ребёнок опоздал на урок ${ofLesson(x)}${homework}.`;
    case 'absent':
      return `Ребёнок не пришёл на урок ${ofLesson(x)}.`;
    case 'waiting':
      return `Урок ${ofLesson(x)} начался. Скоро будет видно, что ребёнок пришёл.`;
    case 'planned':
      return `Урок ${ofLesson(x)}${x.begin ? ` начнётся в ${x.begin}` : ''}.`;
    default:
      return x.homework ? `Домашнее задание к уроку ${ofLesson(x)} ${x.homework === 'done' ? 'выполнено' : 'не выполнено'}.` : `Урок ${ofLesson(x)} прошёл. Посещение не отмечено.`;
  }
}

/** Today in one sentence. With several lessons it says what matters most; each stands under it. */
export function todaySentence(lang: Lang, lessons: PLesson[]): string {
  const uz = lang === 'uz';
  if (lessons.length === 0) return uz ? 'Bugun dars yo‘q.' : 'Сегодня уроков нет.';
  if (lessons.length === 1) {
    const s = lessonSentence(lang, lessons[0]!);
    return uz ? `Bugun ${s.charAt(0).toLowerCase()}${s.slice(1)}` : `Сегодня ${s.charAt(0).toLowerCase()}${s.slice(1)}`;
  }
  const missed = lessons.filter((x) => x.state === 'absent');
  const came = lessons.filter((x) => x.state === 'present' || x.state === 'late');
  const left = lessons.filter((x) => x.state === 'planned');
  if (missed.length > 0) return uz ? `Bugun ${missed.length === lessons.length ? 'darslarga' : [...new Set(missed.map((x) => subjectName(lang, x).toLowerCase()))].join(' va ') + ' darsiga'} kelmadi.` : `Сегодня ребёнок не пришёл ${missed.length === lessons.length ? 'на уроки' : `на урок ${[...new Set(missed.map(ofLesson))].join(' и ')}`}.`;
  if (came.some((x) => x.homework === 'not_done')) return uz ? 'Bugun darsga keldi, lekin uy vazifasi bajarilmagan.' : 'Сегодня ребёнок пришёл на урок, но домашнее задание не выполнено.';
  if (lessons.some((x) => x.homework === 'not_done')) return uz ? 'Bugun uy vazifasi bajarilmagan.' : 'Сегодня домашнее задание не выполнено.';
  if (came.length === lessons.length) {
    const done = lessons.every((x) => x.homework === 'done');
    return uz ? `Bugun barcha darslarga keldi${done ? ', uy vazifasi bajarilgan' : ''}.` : `Сегодня ребёнок был на всех уроках${done ? ', домашнее задание выполнено' : ''}.`;
  }
  if (came.length > 0 && left.length > 0) return uz ? `Bugun darsga keldi. Yana ${left.length} ta dars bor.` : `Сегодня ребёнок пришёл на урок. Впереди ещё ${ruLessons(left.length)}.`;
  const first = left[0]?.begin;
  return uz ? `Bugun ${lessons.length} ta dars bor${first && left.length === lessons.length ? `, birinchisi soat ${first} da` : ''}.` : `Сегодня ${ruLessons(lessons.length)}${first && left.length === lessons.length ? `, первый в ${first}` : ''}.`;
}

const plural = (n: number, one: string, few: string, many: string) => (n % 10 === 1 && n % 100 !== 11 ? one : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? few : many);
const ruLessons = (n: number) => `${n} ${plural(n, 'урок', 'урока', 'уроков')}`;
const ruTimes = (n: number) => `${n} ${plural(n, 'раз', 'раза', 'раз')}`;

/** What a lesson's state is called where there is no room for a sentence. */
export const STATE: Record<Lang, Record<PLesson['state'], string>> = {
  uz: { planned: 'Bo‘ladi', waiting: 'Boshlandi', present: 'Keldi', late: 'Kechikdi', absent: 'Kelmadi', not_recorded: 'Davomat belgilanmagan' },
  ru: { planned: 'Будет', waiting: 'Начался', present: 'На уроке', late: 'Опоздание', absent: 'Пропуск урока', not_recorded: 'Посещение не отмечено' },
};

/** "Bugun", "Kecha", "Ertaga", else "22-dekabr, seshanba". */
export function dayWords(lang: Lang, date: string, today: string): string {
  const near = date === today ? (lang === 'uz' ? 'Bugun' : 'Сегодня') : date === addDays(today, -1) ? (lang === 'uz' ? 'Kecha' : 'Вчера') : date === addDays(today, 1) ? (lang === 'uz' ? 'Ertaga' : 'Завтра') : null;
  return near ?? `${dayMonth(lang, date)}, ${longWeekday(lang, date).toLowerCase()}`;
}
/** The same with the date beside the near word, for a heading: "Bugun, 24-dekabr". */
export const dayHeading = (lang: Lang, date: string, today: string) => {
  const w = dayWords(lang, date, today);
  return w.includes(',') ? w : `${w}, ${dayMonth(lang, date)}`;
};

export const roomWords = (lang: Lang, room: string) => (/^\d/.test(room) ? (lang === 'uz' ? `${room}-xona` : `кабинет ${room}`) : room);

/** "Ertaga, soat 14:00" */
export function whenWords(lang: Lang, x: PLesson, today: string): string {
  const day = cap(dayWords(lang, x.date, today));
  return x.begin ? (lang === 'uz' ? `${day}, soat ${x.begin}` : `${day} в ${x.begin}`) : day;
}

const EXAM: Record<Lang, Record<PExam['kind'], string>> = {
  uz: { monthly: 'oylik imtihon', midterm: 'oraliq imtihon', final: 'yakuniy imtihon' },
  ru: { monthly: 'ежемесячный экзамен', midterm: 'промежуточный экзамен', final: 'итоговый экзамен' },
};
export const examName = (lang: Lang, kind: PExam['kind']) => cap(EXAM[lang][kind]);

/** The result alone, under the exam's name: "40 balldan 31 ball". */
export function examResult(lang: Lang, x: PExam): string {
  const uz = lang === 'uz';
  switch (x.status) {
    case 'absent':
      return uz ? 'Imtihonga kelmadi' : 'Ребёнок не пришёл на экзамен';
    case 'late':
      return uz ? 'Imtihonga kechikdi, natija yo‘q' : 'Ребёнок опоздал на экзамен, результата нет';
    case 'annulled':
      return uz ? 'Natija bekor qilingan' : 'Результат отменён';
  }
  if (x.score != null && x.maximum != null) return uz ? `${num(x.maximum)} balldan ${num(x.score)} ball` : `${num(x.score)} из ${num(x.maximum)} баллов`;
  return uz ? 'Natija chiqdi' : 'Результат есть';
}

export function weekSentence(lang: Lang, x: PWeek): string {
  const w = gradeWord(lang, x.grade);
  const grade = x.grade == null ? w.word : `${num(x.grade)}, ${w.word}`;
  return lang === 'uz' ? `${subjectName(lang, x)}: haftalik baho ${grade}.` : `${subjectName(lang, x)}: оценка за неделю ${grade}.`;
}

export function examSentence(lang: Lang, x: PExam): string {
  const uz = lang === 'uz';
  if (x.status === 'absent') return uz ? `${subjectName(lang, x)}: ${EXAM.uz[x.kind]}ga kelmadi.` : `Ребёнок не пришёл на ${EXAM.ru[x.kind]} по ${onSubject(x)}.`;
  const result = examResult(lang, x);
  const w = gradeWord(lang, x.grade);
  return `${subjectName(lang, x)}, ${EXAM[lang][x.kind]}: ${result.charAt(0).toLowerCase()}${result.slice(1)}${x.grade != null ? `, ${uz ? 'baho' : 'оценка'} ${num(x.grade)}, ${w.word}` : ''}.`;
}

/** What a course grade is made of, in one sentence: "O‘qituvchilar qo‘ygan 6 ta baho va 2 ta oylik imtihondan tuzilgan." */
export function madeOf(lang: Lang, c: PCourse): string {
  const uz = lang === 'uz';
  const part = (p: PPart) =>
    uz
      ? p.part === 'teachers'
        ? `o‘qituvchilar qo‘ygan ${p.count} ta baho`
        : p.count > 1
          ? `${p.count} ta ${EXAM.uz[p.part]}`
          : EXAM.uz[p.part]
      : p.part === 'teachers'
        ? `оценок учителей (${p.count})`
        : { monthly: 'ежемесячных экзаменов', midterm: 'промежуточного экзамена', final: 'итогового экзамена' }[p.part] + (p.count > 1 ? ` (${p.count})` : '');
  const list = c.parts.map(part);
  if (list.length === 0) return '';
  const joined = list.length === 1 ? list[0]! : `${list.slice(0, -1).join(', ')} ${uz ? 'va' : 'и'} ${list.at(-1)}`;
  return uz ? `${cap(joined)}dan tuzilgan.` : `Складывается из ${joined}.`;
}

export const partName = (lang: Lang, p: PPart) => (p.part === 'teachers' ? (lang === 'uz' ? 'O‘qituvchilar baholari' : 'Оценки учителей') : cap({ uz: { monthly: 'oylik imtihonlar', midterm: 'oraliq imtihon', final: 'yakuniy imtihon' }, ru: { monthly: 'ежемесячные экзамены', midterm: 'промежуточный экзамен', final: 'итоговый экзамен' } }[lang][p.part]));

/** "Bahoning 75 foizi": how much of the grade a part is. */
export const partShare = (lang: Lang, n: number) => (lang === 'uz' ? `Bahoning ${n} foizi` : `${n} ${plural(n, 'процент', 'процента', 'процентов')} оценки`);

export const FIVE: { key: FiveKey; uz: string; ru: string }[] = [
  { key: 'homework', uz: 'Uy vazifasi', ru: 'Домашнее задание' },
  { key: 'progress', uz: 'O‘sish', ru: 'Успехи' },
  { key: 'activity', uz: 'Darsdagi faollik', ru: 'Работа на уроке' },
  { key: 'attendance', uz: 'Darsga kelishi', ru: 'Посещение' },
  { key: 'behavior', uz: 'Xulq', ru: 'Поведение' },
];

/** The month in words: the one thing the diary's page says first. */
export function monthSentence(lang: Lang, d: PDiary): string {
  const { lessons, came } = d.summary;
  if (lessons === 0) return lang === 'uz' ? 'Bu oyda ilovada davomat belgilanmagan.' : 'В этом месяце посещение в приложении не отмечено.';
  // Few of the lessons were written down: say so, or "all" would mean them all.
  const unknown = d.days.flatMap((x) => x.lessons).filter((x) => x.state === 'not_recorded').length;
  if (unknown >= lessons) return lang === 'uz' ? `Davomati belgilangan ${lessons} ta darsdan ${came} tasiga keldi.` : `Посещение отмечено на ${lessons} ${plural(lessons, 'уроке', 'уроках', 'уроках')}, ребёнок был на ${came}.`;
  if (came === lessons && lessons > 1) return lang === 'uz' ? `${lessons} ta darsning hammasiga keldi.` : `Ребёнок был на всех уроках: ${lessons}.`;
  return lang === 'uz' ? `${lessons} ta darsdan ${came} tasiga keldi.` : `Ребёнок был на ${came} ${plural(came, 'уроке', 'уроках', 'уроках')} из ${lessons}.`;
}

/** Absences only the school's other journal has, of lessons where the app took no attendance: a line of its own, never counted with the rest. */
export function journalLine(lang: Lang, d: PDiary): string | null {
  const n = d.summary.absent_hollihop;
  if (!n) return null;
  return lang === 'uz' ? `Maktab jurnalida: ${n} marta kelmadi.` : `В журнале школы: ${n} ${plural(n, 'пропуск', 'пропуска', 'пропусков')}.`;
}

/** A run of days nobody wrote down, in one quiet line: "3–17-oktabr: 8 ta dars. Davomat belgilanmagan." */
export const quietDays = (lang: Lang, from: string, until: string, lessons: number) => `${weekIn(lang, from, until)}: ${lang === 'uz' ? `${lessons} ta dars` : ruLessons(lessons)}. ${STATE[lang].not_recorded}.`;

/** The grade shown is of a course that is over, while the new one has nothing yet. Null: the present course's. */
export function endedCourse(lang: Lang, c: PCourse, today: string): string | null {
  if (c.so_far || c.grade == null || !c.to || c.to >= today) return null;
  return lang === 'uz' ? `Bu ${dayMonth(lang, c.to)}da tugagan kursning bahosi.` : `Это оценка за курс, который закончился ${dayMonth(lang, c.to)}.`;
}

/** What else there is to say of the month, a line each; nothing when all was well. */
export function monthLines(lang: Lang, d: PDiary): { text: string; tone: Tone }[] {
  const s = d.summary;
  const uz = lang === 'uz';
  const out: { text: string; tone: Tone }[] = [];
  if (s.absent > 0) out.push({ text: uz ? `${s.absent} marta kelmadi.` : `Пропущено уроков: ${s.absent}.`, tone: 'low' });
  if (s.late > 0) out.push({ text: uz ? `${s.late} marta kechikdi.` : `Опоздания: ${ruTimes(s.late)}.`, tone: 'fair' });
  if (s.homework_done > 0) out.push({ text: uz ? `Uy vazifasi ${s.homework_done} marta bajarilgan.` : `Домашнее задание выполнено: ${ruTimes(s.homework_done)}.`, tone: 'good' });
  if (s.homework_not_done > 0) out.push({ text: uz ? `Uy vazifasi ${s.homework_not_done} marta bajarilmagan.` : `Домашнее задание не выполнено: ${ruTimes(s.homework_not_done)}.`, tone: 'low' });
  return out;
}

/** "Maktab reytingida 140 o‘quvchi ichida 12-o‘rin." */
export function placeSentence(lang: Lang, m: { month: string; grade: number | null; place: number | null; of: number }): string {
  const month = monthName(lang, m.month);
  if (m.place == null) return lang === 'uz' ? `${month}: o‘rin hali aniq emas, baholar kam.` : `${month}: места пока нет, оценок мало.`;
  return lang === 'uz' ? `${month}: ${m.of} o‘quvchi ichida ${m.place}-o‘rin.` : `${month}: ${m.place}-е место из ${m.of} учеников.`;
}
