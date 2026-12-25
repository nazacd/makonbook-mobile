import type { RatingWords } from '@/components/rating/RatingView';
import type { MyRating } from '@/lib/api/rating';

import { dateIn, monthIn, weekIn, type Lang } from './i18n';

// The teachers' rating as a parent reads it (the API's spec 29), about their
// child, in Uzbek and Russian. The same view as the student's own
// (components/rating/RatingView), with these words.

const uzToPlace = (d: MyRating): string => {
  const { min_ratings, min_groups } = d.rules;
  const counting = d.mine.groups.filter((g) => g.qualifies).length;
  if (d.mine.groups.length === 0) return `Reytingda o‘rin olish uchun shu oyda ${min_groups} ta guruhning har birida ${min_ratings} ta baho kerak.`;
  const close = d.mine.groups.filter((g) => !g.qualifies);
  if (counting + close.length >= min_groups && close.length > 0) {
    const g = close[0]!;
    return `Hozircha ${min_groups} ta guruhdan ${counting} tasi hisobga olinadi. ${g.group_name} guruhida yana ${min_ratings - g.ratings} ta baho bo‘lsa, u ham hisobga olinadi.`;
  }
  return `O‘rin uchun shu oyda ${min_groups} ta guruhda ${min_ratings} tadan baho kerak. ${counting === 0 ? 'Hozircha hech biri hisobga olinmaydi.' : `Hozircha ${counting} tasi hisobga olinadi.`}`;
};

const ruToPlace = (d: MyRating): string => {
  const { min_ratings, min_groups } = d.rules;
  const counting = d.mine.groups.filter((g) => g.qualifies).length;
  if (d.mine.groups.length === 0) return `Для места в рейтинге нужно по ${min_ratings} оценок в каждой из ${min_groups} групп за месяц.`;
  const close = d.mine.groups.filter((g) => !g.qualifies);
  if (counting + close.length >= min_groups && close.length > 0) {
    const g = close[0]!;
    return `Пока учитывается групп: ${counting} из ${min_groups}. Ещё оценок в группе ${g.group_name}: ${min_ratings - g.ratings}, и она тоже будет учтена.`;
  }
  return `Для места нужно ${min_groups} групп по ${min_ratings} оценок за месяц. ${counting === 0 ? 'Пока ни одна не учитывается.' : `Пока учитывается: ${counting}.`}`;
};

const uz: Omit<RatingWords, 'monthName' | 'day' | 'week'> = {
  ratings: (n) => `${n} ta baho`,
  of10: '10 dan',
  onBoard: (participants) => `${participants} nafar ichida`,
  meanNote: 'Shu oyda hisobga olingan guruhlar bo‘yicha o‘rtacha baho.',
  hidden: { title: 'Reytingda ko‘rsatilmaydi', body: 'Ofis farzandingiz ismini reytingda ko‘rsatmaydi. Baholari va darslari shu yerda ko‘rinadi.' },
  notYet: 'Hali reytingda emas',
  none: 'Bu oyda hali baho yo‘q',
  toPlace: uzToPlace,
  teachersRate: (weekly) => (weekly ? 'O‘qituvchilar haftada bir marta baholaydi.' : 'O‘qituvchilar har bir darsni baholaydi.'),
  weeks: 'Haftalar bo‘yicha',
  of5: '5 dan',
  fromLessons: 'darslar bo‘yicha',
  five: 'Besh mezon',
  criteria: {
    homework: { label: 'Uy vazifasi', short: 'UV', about: 'Bajarilgan, o‘z vaqtida va puxta' },
    progress: { label: 'O‘sish', short: 'O‘S', about: 'Darsdan darsga yaxshilanish' },
    activity: { label: 'Faollik', short: 'FA', about: 'Darsda qatnashish' },
    attendance: { label: 'Davomat', short: 'DA', about: 'Darsda bor va o‘z vaqtida' },
    behavior: { label: 'Xulq', short: 'XU', about: 'Diqqat va hurmat' },
  },
  from: 'Baho nimalardan tuziladi',
  fromEmpty: 'Bu oyda hali hech narsa yo‘q. O‘qituvchilar darsni baholagach, o‘zi to‘ladi.',
  counts: 'hisobga olinadi',
  moreToCount: (n) => `hisob uchun yana ${n} ta kerak`,
  weighs: 'Har bir guruhda eng so‘nggi dars ko‘proq hisobga olinadi: bitta og‘ir kun butun oyni hal qilmaydi.',
  terms: 'Chorak baholari',
  official: 'Rasmiy natijalar',
  term: (term, year) => `${term === 'monthly' ? 'Oylik imtihon' : term === 'midterm' ? 'Oraliq' : 'Yakuniy'} ${year}`,
  of: (max) => `${max} dan`,
  board: 'Reyting',
  you: 'farzandingiz',
  boardEmpty: (ratings, groups) => `Bu oyda hali hech kim o‘rin olmagan. Buning uchun ${groups} ta guruhning har birida ${ratings} ta baho kerak.`,
  boardFoot: (shown, participants) => `${participants > shown ? `O‘rin olgan ${participants} nafardan dastlabki ${shown} tasi.` : `Bu oyda ${participants} nafar o‘rin olgan.`} Ismlar: ism va familiyaning bosh harfi.`,
  youAre: (rank, rating) => `Farzandingiz ${rank}-o‘rinda, bahosi ${rating}.`,
  lessons: 'Darsma-dars',
  thisMonth: (n) => `bu oyda ${n} ta`,
  noLessons: (month) => `${month} oyida baholangan dars yo‘q.`,
  by: (date, teacher, comment) => `${date}, ${teacher}${comment ? ', izoh bilan' : ''}`,
  showAll: (n) => `Barchasini ko‘rsatish (${n})`,
  showFewer: 'Kamroq ko‘rsatish',
};

const ru: Omit<RatingWords, 'monthName' | 'day' | 'week'> = {
  ratings: (n) => `оценок: ${n}`,
  of10: 'из 10',
  onBoard: (participants) => `из ${participants} в рейтинге`,
  meanNote: 'Среднее по группам, которые учитываются в этом месяце.',
  hidden: { title: 'В рейтинге не показывается', body: 'Офис не показывает имя вашего ребёнка в рейтинге. Оценки и уроки видны здесь.' },
  notYet: 'Пока не в рейтинге',
  none: 'В этом месяце оценок пока нет',
  toPlace: ruToPlace,
  teachersRate: (weekly) => (weekly ? 'Учителя ставят оценку раз в неделю.' : 'Учителя оценивают каждый урок.'),
  weeks: 'По неделям',
  of5: 'из 5',
  fromLessons: 'по урокам',
  five: 'Пять критериев',
  criteria: {
    homework: { label: 'Домашняя работа', short: 'ДЗ', about: 'Сделана вовремя и старательно' },
    progress: { label: 'Прогресс', short: 'ПР', about: 'Растёт от урока к уроку' },
    activity: { label: 'Активность', short: 'АК', about: 'Участвует в уроке' },
    attendance: { label: 'Посещаемость', short: 'ПС', about: 'Приходит, и вовремя' },
    behavior: { label: 'Поведение', short: 'ПВ', about: 'Внимание и уважение на уроке' },
  },
  from: 'Из чего складывается',
  fromEmpty: 'В этом месяце пока ничего нет. Появится само, когда учителя оценят урок.',
  counts: 'учитывается',
  moreToCount: (n) => `до учёта ещё оценок: ${n}`,
  weighs: 'В каждой группе последний урок весит больше, поэтому один трудный день не решает месяц.',
  terms: 'Оценки за экзамены',
  official: 'Официальные результаты',
  term: (term, year) => `${term === 'monthly' ? 'Ежемесячный экзамен' : term === 'midterm' ? 'Промежуточный' : 'Итоговый'} ${year}`,
  of: (max) => `из ${max}`,
  board: 'Рейтинг',
  you: 'ваш ребёнок',
  boardEmpty: (ratings, groups) => `В этом месяце пока никто не получил место. Для этого нужно по ${ratings} оценок в каждой из ${groups} групп.`,
  boardFoot: (shown, participants) => `${participants > shown ? `Первые ${shown} из ${participants} с местом.` : `С местом в этом месяце: ${participants}.`} Имена: имя и первая буква фамилии.`,
  youAre: (rank, rating) => `Ваш ребёнок на ${rank}-м месте с оценкой ${rating}.`,
  lessons: 'Урок за уроком',
  thisMonth: (n) => `в этом месяце: ${n}`,
  noLessons: (month) => `Оценённых уроков нет: ${month}.`,
  by: (date, teacher, comment) => `${date}, ${teacher}${comment ? ', с комментарием' : ''}`,
  showAll: (n) => `Показать все (${n})`,
  showFewer: 'Показать меньше',
};

export function ratingWords(lang: Lang): RatingWords {
  return { ...(lang === 'ru' ? ru : uz), monthName: (month) => monthIn(lang, `${month}-01`), day: (date) => dateIn(lang, date), week: (week, until) => weekIn(lang, week, until) };
}
