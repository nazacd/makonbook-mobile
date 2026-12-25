import { ApiError } from '@/lib/api/client';
import type { Weekday } from '@/lib/api/types';

// Parents use the app in Uzbek (Latin) or Russian, as they choose; the rest
// of the app is in English. Everything a parent reads comes from here.
export type Lang = 'uz' | 'ru';

export const LANG_NAME: Record<Lang, string> = { uz: 'O‘zbekcha', ru: 'Русский' };

const uz = {
  forParents: 'Ota-onalar uchun',
  codeTitle: 'Farzandingiz kodi',
  codeIntro:
    'Farzandingizning 5 xonali ota-ona kodini kiriting. Farzandingiz uni ilovadagi «Me» bo‘limida ko‘radi, yoki kodni ofisdan so‘rashingiz mumkin.',
  codeLabel: 'Kod',
  enter: 'Kirish',
  wrongCode: 'Bu kod bilan o‘quvchi topilmadi. Raqamlarni tekshiring.',
  tooManyChildren: 'Bitta telefonga ko‘pi bilan 5 nafar farzand qo‘shish mumkin.',
  addChild: 'Boshqa farzandni qo‘shish',
  addChildTitle: 'Farzand qo‘shish',

  parentMode: 'Ota-ona rejimi',
  nowInClass: 'Hozir darsda',
  nextClass: 'Keyingi dars',
  until: (time: string) => `${time} gacha`,
  room: (room: string) => `Xona ${room}`,
  classes: 'Guruhlar',
  noClasses: 'Hozircha guruh yo‘q',
  noClassesBody: 'Ofis farzandingizni guruhga qo‘shganda, u jadvali bilan shu yerda ko‘rinadi.',
  loadFailed: 'Yuklab bo‘lmadi',
  tryAgain: 'Qayta urinish',

  attendance: 'Davomat',
  noLessonsRecorded: 'Hali darslar qayd etilmagan',
  attendedOf: (a: number, n: number) => `${n} darsdan ${a} tasida qatnashgan`,
  lateCount: (n: number) => `${n} marta kechikkan`,
  absentCount: (n: number) => `${n} marta kelmagan`,
  attendedLine: (a: number, n: number) => `qatnashgan — ${n} darsdan ${a} tasi`,
  present: 'Keldi',
  late: 'Kechikdi',
  absent: 'Kelmadi',
  presentTile: 'Kelgan',
  lateTile: 'Kechikkan',
  absentTile: 'Kelmagan',
  noLessons: 'Hali darslar yo‘q',
  noLessonsBody: 'Bu guruhdagi darslar o‘tgandan keyin shu yerda ko‘rinadi.',
  attendanceSource: 'Xato bo‘lsa, ofisga xabar bering.',

  report: 'Muammo haqida xabar berish',
  reportTitle: 'Ofisga xabar',
  reportIntro: 'Xabaringiz filial ma’muriyatiga boradi. Javob shu yerda ko‘rinadi.',
  aboutClass: 'Qaysi guruh haqida? (ixtiyoriy)',
  general: 'Umumiy',
  message: 'Xabar',
  messagePlaceholder: 'Masalan: 12-oktabrdagi davomat noto‘g‘ri belgilangan',
  messageTooLong: 'Xabar juda uzun (ko‘pi bilan 2000 belgi).',
  send: 'Yuborish',
  sent: 'Yuborildi. Ofis javobini shu yerda ko‘rasiz.',
  sentReports: 'Yuborilgan xabarlar',
  open: 'Ko‘rib chiqilmoqda',
  handled: 'Ko‘rib chiqildi',
  answer: 'Javob',

  settings: 'Sozlamalar',
  privacy: 'Maxfiylik siyosati',
  language: 'Til',
  remove: 'Chiqish',
  removeTitle: (name: string) => `${name} olib tashlansinmi?`,
  removeBody: 'Qayta qo‘shish uchun kod yana kerak bo‘ladi.',
  removeConfirm: 'Olib tashlash',
  cancel: 'Bekor qilish',
  theme: 'Mavzu',
  themeSystem: 'Tizim',
  themeLight: 'Yorug‘',
  themeDark: 'Qorong‘i',

  errNetwork: 'Internet aloqasi yo‘q. Ulanishni tekshirib, qayta urinib ko‘ring.',
  errTimeout: 'Server javob bermadi. Qayta urinib ko‘ring.',
  errRateLimited: 'Juda ko‘p urinish. 15 daqiqadan keyin qayta urinib ko‘ring.',
  errServer: 'Serverda muammo. Birozdan keyin qayta urinib ko‘ring.',
  errOther: 'Nimadir xato ketdi. Qayta urinib ko‘ring.',

  today: 'Bugun',
  tomorrow: 'Ertaga',

  // The teachers' rating and term grades (the API's specs 29 and 30); the page's own words are in ratingWords.ts.
  ratingTitle: 'Baholar',
  ratingRow: 'Baholar va imtihon natijalari',
  ratingIntro: 'O‘qituvchilar farzandingiz darslarini qanday baholagani, oyma-oy, va imtihon natijalari.',
  retry: 'Qayta urinish',

  // Notifications (the API's spec 39.6).
  notifications: 'Bildirishnomalar',
  noNotifications: 'Hozircha bildirishnoma yo‘q',
  noNotificationsBody: 'Farzandingiz darsga kelmasa yoki kechiksa, uy vazifasini bajarmasa, baho olsa, imtihon natijasi chiqsa yoki ofis javob bersa, shu yerda ko‘rinadi.',
  // The child's homework checks (spec 43.3).
  homework: 'Uy vazifasi',
  homeworkIntro: 'Dars boshida yordamchi o‘qituvchi uy vazifasini tekshiradi. Oxirgi ikki oy natijalari:',
  homeworkDone: 'Bajarilgan',
  homeworkNotDone: 'Bajarilmagan',
  homeworkNone: 'Hali tekshirilmagan',
  homeworkNoneBody: 'Uy vazifasi tekshirilganda, natijasi shu yerda ko‘rinadi.',
  homeworkWatchTitle: 'Iltimos, nazorat qiling',
  homeworkWatch: 'Farzandingiz har bir darsga uy vazifasini bajarib kelishi kerak.',
  homeworkAsk: 'Ofisga yozish',
  subjectMath: 'Matematika',
  subjectEnglish: 'Ingliz tili',
  courseLesson: (n: number, title: string) => `${n}-dars: ${title}`,
  notificationSettings: 'Bildirishnoma sozlamalari',
  notifyAbout: 'Nimalar haqida xabar berilsin',
  catAttendance: 'Davomat',
  catAttendanceAbout: 'Farzandingiz darsga kelmasa yoki kechiksa.',
  catRating: 'Dars baholari',
  catRatingAbout: 'O‘qituvchi darsni baholaganda.',
  catExams: 'Imtihonlar',
  catExamsAbout: 'Oraliq va yakuniy imtihon natijalari.',
  catHomework: 'Uy vazifasi',
  catHomeworkAbout: 'Dars boshida uy vazifasi bajarilmagani ma’lum bo‘lsa.',
  catOffice: 'Ofis javoblari',
  catOfficeAbout: 'Ofis sizning xabaringizga javob berganda.',
  quietHours: 'Tunda bezovta qilinmasin',
  quietHoursAbout: 'Soat 22:00 dan 07:00 gacha kelgan xabarlar ertalab ko‘rsatiladi.',
  pushOfferTitle: 'Bildirishnomalarni yoqing',
  pushOfferBody: 'Farzandingiz darsga kelmasa, kechiksa yoki baho olsa, darhol xabar beramiz.',
  pushAllow: 'Yoqish',
  pushNotNow: 'Hozir emas',
  pushOn: 'Bildirishnomalar yoqilgan',
  pushDenied: 'Bildirishnomalar telefon sozlamalarida o‘chirilgan.',
  pushOpenSettings: 'Telefon sozlamalarini ochish',
  pushUnavailable: 'Ilovaning bu versiyasi bildirishnoma yubora olmaydi. Ilovani yangilang.',
};

export type Strings = typeof uz;

const ru: Strings = {
  forParents: 'Для родителей',
  codeTitle: 'Код ребёнка',
  codeIntro:
    'Введите 5-значный родительский код вашего ребёнка. Ребёнок видит его в приложении в разделе «Me», или код можно узнать в офисе.',
  codeLabel: 'Код',
  enter: 'Войти',
  wrongCode: 'Ученик с таким кодом не найден. Проверьте цифры.',
  tooManyChildren: 'На один телефон можно добавить не больше 5 детей.',
  addChild: 'Добавить другого ребёнка',
  addChildTitle: 'Добавить ребёнка',

  parentMode: 'Режим для родителей',
  nowInClass: 'Сейчас на занятии',
  nextClass: 'Следующее занятие',
  until: (time: string) => `до ${time}`,
  room: (room: string) => `Каб. ${room}`,
  classes: 'Группы',
  noClasses: 'Пока нет групп',
  noClassesBody: 'Когда офис добавит ребёнка в группу, она появится здесь вместе с расписанием.',
  loadFailed: 'Не удалось загрузить',
  tryAgain: 'Повторить',

  attendance: 'Посещаемость',
  noLessonsRecorded: 'Занятий пока не отмечено',
  attendedOf: (a: number, n: number) => `посещено ${a} из ${n} занятий`,
  lateCount: (n: number) => `опозданий: ${n}`,
  absentCount: (n: number) => `пропусков: ${n}`,
  attendedLine: (a: number, n: number) => `посещено — ${a} из ${n} занятий`,
  present: 'Присутствие',
  late: 'Опоздание',
  absent: 'Пропуск',
  presentTile: 'Посещено',
  lateTile: 'Опозданий',
  absentTile: 'Пропусков',
  noLessons: 'Пока нет занятий',
  noLessonsBody: 'Занятия в этой группе появятся здесь, когда пройдут.',
  attendanceSource: 'Если что-то не так, сообщите в офис.',

  report: 'Сообщить о проблеме',
  reportTitle: 'Сообщение в офис',
  reportIntro: 'Сообщение получит администрация филиала. Ответ появится здесь.',
  aboutClass: 'О какой группе? (необязательно)',
  general: 'Общее',
  message: 'Сообщение',
  messagePlaceholder: 'Например: неверно отмечена посещаемость 12 октября',
  messageTooLong: 'Сообщение слишком длинное (не больше 2000 знаков).',
  send: 'Отправить',
  sent: 'Отправлено. Ответ офиса появится здесь.',
  sentReports: 'Отправленные сообщения',
  open: 'На рассмотрении',
  handled: 'Рассмотрено',
  answer: 'Ответ',

  settings: 'Настройки',
  privacy: 'Политика конфиденциальности',
  language: 'Язык',
  remove: 'Выйти',
  removeTitle: (name: string) => `Убрать ${name}?`,
  removeBody: 'Чтобы добавить снова, понадобится код.',
  removeConfirm: 'Убрать',
  cancel: 'Отмена',
  theme: 'Тема',
  themeSystem: 'Системная',
  themeLight: 'Светлая',
  themeDark: 'Тёмная',

  errNetwork: 'Нет соединения с интернетом. Проверьте подключение и попробуйте ещё раз.',
  errTimeout: 'Сервер не ответил. Попробуйте ещё раз.',
  errRateLimited: 'Слишком много попыток. Попробуйте через 15 минут.',
  errServer: 'Проблема на сервере. Попробуйте чуть позже.',
  errOther: 'Что-то пошло не так. Попробуйте ещё раз.',

  today: 'Сегодня',
  tomorrow: 'Завтра',

  // The teachers' rating and term grades (the API's specs 29 and 30); the page's own words are in ratingWords.ts.
  ratingTitle: 'Оценки',
  ratingRow: 'Оценки и результаты экзаменов',
  ratingIntro: 'Как учителя оценивают уроки вашего ребёнка, месяц за месяцем, и результаты экзаменов.',
  retry: 'Повторить',

  // Notifications (the API's spec 39.6).
  notifications: 'Уведомления',
  noNotifications: 'Уведомлений пока нет',
  noNotificationsBody: 'Здесь появится, если ребёнок пропустит урок или опоздает, не сделает домашнее задание, получит оценку, выйдет результат экзамена или офис ответит вам.',
  // The child's homework checks (spec 43.3).
  homework: 'Домашнее задание',
  homeworkIntro: 'В начале урока помощник учителя проверяет домашнее задание. Итоги за последние два месяца:',
  homeworkDone: 'Выполнено',
  homeworkNotDone: 'Не выполнено',
  homeworkNone: 'Проверок пока не было',
  homeworkNoneBody: 'Когда домашнее задание проверят, итог появится здесь.',
  homeworkWatchTitle: 'Пожалуйста, проконтролируйте',
  homeworkWatch: 'Ребёнок должен приходить на каждый урок с выполненным домашним заданием.',
  homeworkAsk: 'Написать в офис',
  subjectMath: 'Математика',
  subjectEnglish: 'Английский язык',
  courseLesson: (n: number, title: string) => `Урок ${n}: ${title}`,
  notificationSettings: 'Настройки уведомлений',
  notifyAbout: 'О чём сообщать',
  catAttendance: 'Посещаемость',
  catAttendanceAbout: 'Если ребёнок пропустил урок или опоздал.',
  catRating: 'Оценки за урок',
  catRatingAbout: 'Когда учитель оценил урок.',
  catExams: 'Экзамены',
  catExamsAbout: 'Результаты промежуточных и итоговых экзаменов.',
  catHomework: 'Домашнее задание',
  catHomeworkAbout: 'Если в начале урока оказалось, что задание не выполнено.',
  catOffice: 'Ответы офиса',
  catOfficeAbout: 'Когда офис ответил на ваше сообщение.',
  quietHours: 'Не беспокоить ночью',
  quietHoursAbout: 'Сообщения с 22:00 до 07:00 придут утром.',
  pushOfferTitle: 'Включите уведомления',
  pushOfferBody: 'Сразу сообщим, если ребёнок пропустит урок, опоздает или получит оценку.',
  pushAllow: 'Включить',
  pushNotNow: 'Не сейчас',
  pushOn: 'Уведомления включены',
  pushDenied: 'Уведомления отключены в настройках телефона.',
  pushOpenSettings: 'Открыть настройки телефона',
  pushUnavailable: 'Эта версия приложения не может присылать уведомления. Обновите приложение.',
};

export const STRINGS: Record<Lang, Strings> = { uz, ru };

/** The words for an error, for a parent. */
export function describeParentError(t: Strings, error: unknown): string {
  if (!(error instanceof ApiError)) return t.errOther;
  if (error.code === 'network') return t.errNetwork;
  if (error.code === 'timeout') return t.errTimeout;
  if (error.code === 'rate_limited') return t.errRateLimited;
  if (error.status >= 500) return t.errServer;
  return error.requestId ? `${t.errOther} (${error.requestId})` : t.errOther;
}

// ---- Dates and weekdays ----

const SHORT: Record<Lang, Record<Weekday, string>> = {
  uz: { mon: 'Du', tue: 'Se', wed: 'Ch', thu: 'Pa', fri: 'Ju', sat: 'Sh', sun: 'Ya' },
  ru: { mon: 'Пн', tue: 'Вт', wed: 'Ср', thu: 'Чт', fri: 'Пт', sat: 'Сб', sun: 'Вс' },
};
const LONG: Record<Lang, Record<Weekday, string>> = {
  uz: {
    mon: 'Dushanba', tue: 'Seshanba', wed: 'Chorshanba', thu: 'Payshanba', fri: 'Juma', sat: 'Shanba', sun: 'Yakshanba',
  },
  ru: {
    mon: 'Понедельник', tue: 'Вторник', wed: 'Среда', thu: 'Четверг', fri: 'Пятница', sat: 'Суббота', sun: 'Воскресенье',
  },
};
// Month on its own (a heading), and in a date ("12 октября", "12-oktabr").
const MONTH: Record<Lang, string[]> = {
  uz: ['Yanvar', 'Fevral', 'Mart', 'Aprel', 'May', 'Iyun', 'Iyul', 'Avgust', 'Sentabr', 'Oktabr', 'Noyabr', 'Dekabr'],
  ru: ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'],
};
const MONTH_IN_DATE: Record<Lang, string[]> = {
  uz: MONTH.uz.map((m) => m.toLowerCase()),
  ru: ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'],
};
const WEEKDAYS: Weekday[] = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
const ORDER: Record<Weekday, number> = { mon: 0, tue: 1, wed: 2, thu: 3, fri: 4, sat: 5, sun: 6 };
const SCHOOL_UTC_OFFSET_MS = 5 * 60 * 60 * 1000; // Tashkent, as in lib/schedule
const DAY_MS = 24 * 60 * 60 * 1000;

export function weekdaysIn(lang: Lang, days: Weekday[]): string {
  return [...days].sort((a, b) => ORDER[a] - ORDER[b]).map((d) => SHORT[lang][d]).join(' · ');
}

/** "Du, 12-oktabr" / "Пн, 12 октября" for a "YYYY-MM-DD" date. */
export function dateIn(lang: Lang, date: string): string {
  const d = new Date(`${date}T00:00:00Z`);
  const day = SHORT[lang][WEEKDAYS[d.getUTCDay()]];
  const month = MONTH_IN_DATE[lang][d.getUTCMonth()];
  return lang === 'uz' ? `${day}, ${d.getUTCDate()}-${month}` : `${day}, ${d.getUTCDate()} ${month}`;
}

/** "4–10-yanvar", "28-dekabr – 3-yanvar" / "4–10 января", "28 декабря – 3 января": a week by its first and last day. */
export function weekIn(lang: Lang, week: string, until: string): string {
  const a = new Date(`${week}T00:00:00Z`);
  const b = new Date(`${until}T00:00:00Z`);
  const day = (d: Date) => `${d.getUTCDate()}${lang === 'uz' ? '-' : ' '}${MONTH_IN_DATE[lang][d.getUTCMonth()]}`;
  return a.getUTCMonth() === b.getUTCMonth() ? `${a.getUTCDate()}–${day(b)}` : `${day(a)} – ${day(b)}`;
}

/** "Oktabr 2026" / "Октябрь 2026" for a "YYYY-MM-DD" date. */
export function monthIn(lang: Lang, date: string): string {
  return `${MONTH[lang][Number(date.slice(5, 7)) - 1]} ${date.slice(0, 4)}`;
}

/** "12-oktabr, 14:05" / "12 октября, 14:05" at the school, for an instant. */
export function dateTimeIn(lang: Lang, iso: string): string {
  const d = new Date(Date.parse(iso) + SCHOOL_UTC_OFFSET_MS);
  const month = MONTH_IN_DATE[lang][d.getUTCMonth()];
  const time = `${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}`;
  return lang === 'uz' ? `${d.getUTCDate()}-${month}, ${time}` : `${d.getUTCDate()} ${month}, ${time}`;
}

/** "Bugun", "Ertaga" or the weekday, for a class starting at `start`. */
export function dayIn(t: Strings, lang: Lang, start: number, now: number): string {
  const midnight = (x: number) => {
    const local = x + SCHOOL_UTC_OFFSET_MS;
    return local - (local % DAY_MS);
  };
  const days = Math.round((midnight(start) - midnight(now)) / DAY_MS);
  if (days === 0) return t.today;
  if (days === 1) return t.tomorrow;
  return LONG[lang][WEEKDAYS[new Date(start + SCHOOL_UTC_OFFSET_MS).getUTCDay()]];
}
