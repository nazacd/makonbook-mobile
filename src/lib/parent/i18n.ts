import { ApiError } from '@/lib/api/client';

// Parents use the app in Uzbek (Latin) or Russian, as they choose; the rest
// of the app is in English. Everything a parent reads comes from here.
export type Lang = 'uz' | 'ru';

export const LANG_NAME: Record<Lang, string> = { uz: 'O‘zbekcha', ru: 'Русский' };

const uz = {
  forParents: 'Ota-onalar uchun',
  codeTitle: 'Farzandingiz kodi',
  codeIntro:
    'Farzandingizning 5 xonali ota-ona kodini kiriting. Farzandingiz uni ilovadagi «Me» bo‘limida ko‘radi, yoki kodni maktabdan so‘rashingiz mumkin.',
  codeLabel: 'Kod',
  enter: 'Kirish',
  wrongCode: 'Bu kod bilan o‘quvchi topilmadi. Raqamlarni tekshiring.',
  tooManyChildren: 'Bitta telefonga ko‘pi bilan 5 nafar farzand qo‘shish mumkin.',
  addChild: 'Boshqa farzandni qo‘shish',
  addChildTitle: 'Farzand qo‘shish',

  loadFailed: 'Yuklab bo‘lmadi',
  tryAgain: 'Qayta urinish',


  // The bottom bar and the four pages (their sentences are in ./words).
  tabHome: 'Asosiy',
  tabGrades: 'Baholar',
  tabDiary: 'Kundalik',
  tabTeachers: 'O‘qituvchilar',
  chooseChild: 'Farzandni tanlash',
  notFresh: 'Yangi ma’lumotni yuklab bo‘lmadi. Oxirgi yuklangani ko‘rsatilyapti.',
  introTitle: 'Bu yerda nima bor?',
  introGrades: 'Baholar: har bir fandan qanday o‘qiyapti.',
  introDiary: 'Kundalik: darsga keldimi, uy vazifasini bajardimi.',
  introTeachers: 'O‘qituvchilar: qo‘ng‘iroq qilish yoki yozish.',
  introOk: 'Tushunarli',
  nextLesson: 'Keyingi dars',
  noNextLesson: 'Keyingi dars vaqti hali ma’lum emas.',
  watchTitle: 'E’tibor bering',
  watch: 'Iltimos, nazorat qiling.',
  news: 'So‘nggi yangiliklar',
  noNews: 'Oxirgi kunlarda yangilik yo‘q.',
  courseGrade: 'Kurs bahosi',
  soFar: 'Kurs hali tugamagan, baho o‘zgarishi mumkin.',
  noCourse: 'Hali baho yo‘q',
  outOf5: 'Eng yuqori baho 5.',
  whatFrom: 'Nimadan tuzilgan?',
  weeklyGrades: 'Haftalik baholar',
  noWeekly: 'Haftalik baho hali qo‘yilmagan.',
  noScore: 'baho yo‘q',
  teacherSays: (name: string) => `${name} yozdi:`,
  fromLessons: 'Darslardagi baholardan hisoblangan.',
  exams: 'Imtihonlar',
  notCounted: 'Bu eng past natija. U kurs bahosiga qo‘shilmagan.',
  earlierCourse: (until: string) => `Oldingi kurs, ${until} gacha`,
  earlierGroup: 'Oldingi guruh',
  showAll: (n: number) => `Hammasini ko‘rsatish (${n})`,
  showLess: 'Kamroq ko‘rsatish',
  schoolPlace: 'Maktab reytingi',
  noGrades: 'Hali baholar yo‘q',
  noGradesBody: 'O‘qituvchilar baho qo‘yganda, shu yerda ko‘rinadi.',
  homeworkIsDone: 'Uy vazifasi bajarilgan',
  homeworkIsNotDone: 'Uy vazifasi bajarilmagan',
  comingLessons: 'Keyingi darslar',
  pastLessons: 'O‘tgan darslar',
  mistake: 'Xato bormi? Maktabga yozing.',
  call: 'Qo‘ng‘iroq qilish',
  telegram: 'Telegram',
  supportTeacher: 'Yordamchi o‘qituvchi',
  supportDoes: 'Dars oldidan uy vazifasini tekshiradi va qiynalgan o‘quvchilarga yordam beradi.',
  school: 'Maktab',
  callSchool: 'Maktabga qo‘ng‘iroq qilish',
  writeSchool: 'Maktabga yozish',
  newAnswer: 'Yangi javob bor',
  noTeachers: 'Hozircha o‘qituvchi yo‘q',
  noTeachersBody: 'Farzandingiz guruhga qo‘shilganda, o‘qituvchisi shu yerda ko‘rinadi.',
  children: 'Farzandlar',

  reportTitle: 'Maktabga yozish',
  reportIntro: 'Xabaringizni maktab o‘qiydi. Javob shu yerda ko‘rinadi.',
  aboutClass: 'Qaysi guruh haqida? (ixtiyoriy)',
  general: 'Umumiy',
  message: 'Xabar',
  messagePlaceholder: 'Masalan: 12-oktabrda darsda edi, lekin kelmadi deb yozilgan',
  messageTooLong: 'Xabar juda uzun (ko‘pi bilan 2000 belgi).',
  send: 'Yuborish',
  sent: 'Yuborildi. Maktab javobini shu yerda ko‘rasiz.',
  sentReports: 'Yuborilgan xabarlar',
  open: 'Ko‘rib chiqilmoqda',
  handled: 'Ko‘rib chiqildi',
  answer: 'Javob',

  settings: 'Sozlamalar',
  privacy: 'Maxfiylik siyosati',
  language: 'Til',
  removeTitle: (name: string) => `${name} olib tashlansinmi?`,
  removeBody: 'Qayta qo‘shish uchun kod yana kerak bo‘ladi.',
  removeConfirm: 'Olib tashlash',
  cancel: 'Bekor qilish',
  theme: 'Ilova ko‘rinishi',
  themeSystem: 'Telefondagi kabi',
  themeLight: 'Yorug‘',
  themeDark: 'Qorong‘i',

  errNetwork: 'Internet aloqasi yo‘q. Ulanishni tekshirib, qayta urinib ko‘ring.',
  errTimeout: 'Server javob bermadi. Qayta urinib ko‘ring.',
  errPaused: (until: string | null) => `Hozir yangi telefondan kirib bo‘lmaydi. Iltimos, ${until ? `${dateTimeIn('uz', until)} dan keyin` : 'birozdan keyin'} qayta urinib ko‘ring yoki maktabga qo‘ng‘iroq qiling.`,
  errRateLimited: (min: number) => `Juda ko‘p urinish. ${min} daqiqadan keyin qayta urinib ko‘ring.`,
  errServer: 'Serverda muammo. Birozdan keyin qayta urinib ko‘ring.',
  errOther: 'Nimadir xato ketdi. Qayta urinib ko‘ring.',


  // The teachers' rating and term grades (the API's specs 29 and 30); the page's own words are in ratingWords.ts.

  // Notifications (the API's spec 39.6).
  notifications: 'Bildirishnomalar',
  noNotifications: 'Hozircha bildirishnoma yo‘q',
  noNotificationsBody: 'Farzandingiz darsga kelmasa yoki kechiksa, uy vazifasini bajarmasa, baho olsa, imtihon natijasi chiqsa yoki maktab javob bersa, shu yerda ko‘rinadi.',
  // The child's homework checks (spec 43.3).
  notificationSettings: 'Bildirishnoma sozlamalari',
  notifyAbout: 'Nimalar haqida xabar berilsin',
  catAttendance: 'Davomat',
  catAttendanceAbout: 'Farzandingiz darsga kelmasa yoki kechiksa.',
  catRating: 'Baholar',
  catRatingAbout: 'O‘qituvchi haftalik baho qo‘yganda.',
  catExams: 'Imtihonlar',
  catExamsAbout: 'Oraliq va yakuniy imtihon natijalari.',
  catHomework: 'Uy vazifasi',
  catHomeworkAbout: 'Dars boshida uy vazifasi bajarilmagani ma’lum bo‘lsa.',
  catOffice: 'Maktab javoblari',
  catOfficeAbout: 'Maktab sizning xabaringizga javob berganda.',
  quietHours: 'Tunda bezovta qilinmasin',
  quietHoursAbout: 'Soat 22:00 dan 07:00 gacha kelgan xabarlar ertalab ko‘rsatiladi.',
  pushOfferTitle: 'Bildirishnomalarni yoqing',
  pushOfferBody: 'Farzandingiz darsga kelmasa, kechiksa yoki baho olsa, darhol xabar beramiz.',
  pushAllow: 'Yoqish',
  pushNotNow: 'Hozir emas',
  pushDenied: 'Bildirishnomalar telefon sozlamalarida o‘chirilgan.',
  pushOpenSettings: 'Telefon sozlamalarini ochish',
  pushUnavailable: 'Ilovaning bu versiyasi bildirishnoma yubora olmaydi. Ilovani yangilang.',
};

export type Strings = typeof uz;

const ru: Strings = {
  forParents: 'Для родителей',
  codeTitle: 'Код ребёнка',
  codeIntro:
    'Введите 5-значный родительский код вашего ребёнка. Ребёнок видит его в приложении в разделе «Me», или код можно узнать в школе.',
  codeLabel: 'Код',
  enter: 'Войти',
  wrongCode: 'Ученик с таким кодом не найден. Проверьте цифры.',
  tooManyChildren: 'На один телефон можно добавить не больше 5 детей.',
  addChild: 'Добавить другого ребёнка',
  addChildTitle: 'Добавить ребёнка',

  loadFailed: 'Не удалось загрузить',
  tryAgain: 'Повторить',


  // The bottom bar and the four pages (their sentences are in ./words).
  tabHome: 'Главная',
  tabGrades: 'Оценки',
  tabDiary: 'Дневник',
  tabTeachers: 'Учителя',
  chooseChild: 'Выбрать ребёнка',
  notFresh: 'Не удалось загрузить новое. Показано то, что загружено раньше.',
  introTitle: 'Что здесь есть?',
  introGrades: 'Оценки: как идёт учёба по каждому предмету.',
  introDiary: 'Дневник: был ли ребёнок на уроке, сделал ли домашнее задание.',
  introTeachers: 'Учителя: позвонить или написать.',
  introOk: 'Понятно',
  nextLesson: 'Следующий урок',
  noNextLesson: 'Время следующего урока пока неизвестно.',
  watchTitle: 'Обратите внимание',
  watch: 'Пожалуйста, проконтролируйте.',
  news: 'Последние новости',
  noNews: 'За последние дни новостей нет.',
  courseGrade: 'Оценка за курс',
  soFar: 'Курс ещё идёт, оценка может измениться.',
  noCourse: 'Оценки пока нет',
  outOf5: 'Самая высокая оценка 5.',
  whatFrom: 'Из чего складывается?',
  weeklyGrades: 'Оценки за неделю',
  noWeekly: 'Оценок за неделю пока нет.',
  noScore: 'оценки нет',
  teacherSays: (name: string) => `Пишет ${name}:`,
  fromLessons: 'Посчитано по оценкам за уроки.',
  exams: 'Экзамены',
  notCounted: 'Это самый низкий результат. В оценку за курс он не входит.',
  earlierCourse: (until: string) => `Прошлый курс, до ${until}`,
  earlierGroup: 'Прошлая группа',
  showAll: (n: number) => `Показать все (${n})`,
  showLess: 'Показать меньше',
  schoolPlace: 'Рейтинг школы',
  noGrades: 'Оценок пока нет',
  noGradesBody: 'Когда учителя поставят оценки, они появятся здесь.',
  homeworkIsDone: 'Домашнее задание выполнено',
  homeworkIsNotDone: 'Домашнее задание не выполнено',
  comingLessons: 'Следующие уроки',
  pastLessons: 'Прошедшие уроки',
  mistake: 'Есть ошибка? Напишите в школу.',
  call: 'Позвонить',
  telegram: 'Telegram',
  supportTeacher: 'Помощник учителя',
  supportDoes: 'Проверяет домашнее задание перед уроком и помогает ученикам, которым трудно.',
  school: 'Школа',
  callSchool: 'Позвонить в школу',
  writeSchool: 'Написать в школу',
  newAnswer: 'Есть новый ответ',
  noTeachers: 'Учителей пока нет',
  noTeachersBody: 'Когда ребёнок будет в группе, его учитель появится здесь.',
  children: 'Дети',

  reportTitle: 'Написать в школу',
  reportIntro: 'Ваше сообщение прочитают в школе. Ответ появится здесь.',
  aboutClass: 'О какой группе? (необязательно)',
  general: 'Общее',
  message: 'Сообщение',
  messagePlaceholder: 'Например: 12 октября ребёнок был на уроке, но отмечено, что не пришёл',
  messageTooLong: 'Сообщение слишком длинное (не больше 2000 знаков).',
  send: 'Отправить',
  sent: 'Отправлено. Ответ школы появится здесь.',
  sentReports: 'Отправленные сообщения',
  open: 'На рассмотрении',
  handled: 'Рассмотрено',
  answer: 'Ответ',

  settings: 'Настройки',
  privacy: 'Политика конфиденциальности',
  language: 'Язык',
  removeTitle: (name: string) => `Убрать ${name}?`,
  removeBody: 'Чтобы добавить снова, понадобится код.',
  removeConfirm: 'Убрать',
  cancel: 'Отмена',
  theme: 'Вид приложения',
  themeSystem: 'Как в телефоне',
  themeLight: 'Светлый',
  themeDark: 'Тёмный',

  errNetwork: 'Нет соединения с интернетом. Проверьте подключение и попробуйте ещё раз.',
  errTimeout: 'Сервер не ответил. Попробуйте ещё раз.',
  errPaused: (until: string | null) => `Сейчас нельзя войти с нового телефона. Пожалуйста, попробуйте ещё раз ${until ? `после ${dateTimeIn('ru', until)}` : 'немного позже'} или позвоните в школу.`,
  errRateLimited: (min: number) => `Слишком много попыток. Попробуйте ещё раз через ${min} мин.`,
  errServer: 'Проблема на сервере. Попробуйте чуть позже.',
  errOther: 'Что-то пошло не так. Попробуйте ещё раз.',


  // The teachers' rating and term grades (the API's specs 29 and 30); the page's own words are in ratingWords.ts.

  // Notifications (the API's spec 39.6).
  notifications: 'Уведомления',
  noNotifications: 'Уведомлений пока нет',
  noNotificationsBody: 'Здесь появится, если ребёнок пропустит урок или опоздает, не сделает домашнее задание, получит оценку, выйдет результат экзамена или школа ответит вам.',
  // The child's homework checks (spec 43.3).
  notificationSettings: 'Настройки уведомлений',
  notifyAbout: 'О чём сообщать',
  catAttendance: 'Посещаемость',
  catAttendanceAbout: 'Если ребёнок пропустил урок или опоздал.',
  catRating: 'Оценки',
  catRatingAbout: 'Когда учитель поставил оценку за неделю.',
  catExams: 'Экзамены',
  catExamsAbout: 'Результаты промежуточных и итоговых экзаменов.',
  catHomework: 'Домашнее задание',
  catHomeworkAbout: 'Если в начале урока оказалось, что задание не выполнено.',
  catOffice: 'Ответы школы',
  catOfficeAbout: 'Когда школа ответила на ваше сообщение.',
  quietHours: 'Не беспокоить ночью',
  quietHoursAbout: 'Сообщения с 22:00 до 07:00 придут утром.',
  pushOfferTitle: 'Включите уведомления',
  pushOfferBody: 'Сразу сообщим, если ребёнок пропустит урок, опоздает или получит оценку.',
  pushAllow: 'Включить',
  pushNotNow: 'Не сейчас',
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
  if (error.code === 'rate_limited') return t.errRateLimited(Math.max(1, Math.ceil((error.retryAfter ?? 900) / 60)));
  // The office lets only phones and networks used before sign in, for some hours.
  if (error.code === 'parent_sign_in_paused') return t.errPaused((error.body as { error?: { until?: string } } | undefined)?.error?.until ?? null);
  if (error.status >= 500) return t.errServer;
  return error.requestId ? `${t.errOther} (${error.requestId})` : t.errOther;
}

// ---- Dates and weekdays: always whole words ----

const WEEKDAY: Record<Lang, string[]> = {
  uz: ['Yakshanba', 'Dushanba', 'Seshanba', 'Chorshanba', 'Payshanba', 'Juma', 'Shanba'],
  ru: ['Воскресенье', 'Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота'],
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
const SCHOOL_UTC_OFFSET_MS = 5 * 60 * 60 * 1000; // Tashkent, as in lib/schedule

/** "Seshanba" / "Вторник" for a "YYYY-MM-DD" date. */
export const longWeekday = (lang: Lang, date: string) => WEEKDAY[lang][new Date(`${date}T00:00:00Z`).getUTCDay()]!;

/** "12-oktabr" / "12 октября" for a "YYYY-MM-DD" date. */
export const dayMonth = (lang: Lang, date: string) => `${Number(date.slice(8, 10))}${lang === 'uz' ? '-' : ' '}${MONTH_IN_DATE[lang][Number(date.slice(5, 7)) - 1]}`;

/** "Oktabr" / "Октябрь" for "YYYY-MM". */
export const monthName = (lang: Lang, month: string) => MONTH[lang][Number(month.slice(5, 7)) - 1]!;

/** "4–10-yanvar", "28-dekabr – 3-yanvar" / "4–10 января", "28 декабря – 3 января": a week by its first and last day. */
export function weekIn(lang: Lang, week: string, until: string): string {
  return week.slice(0, 7) === until.slice(0, 7) ? `${Number(week.slice(8, 10))}–${dayMonth(lang, until)}` : `${dayMonth(lang, week)} – ${dayMonth(lang, until)}`;
}

/** "12-oktabr, 14:05" / "12 октября, 14:05" at the school, for an instant. */
export function dateTimeIn(lang: Lang, iso: string): string {
  const local = new Date(Date.parse(iso) + SCHOOL_UTC_OFFSET_MS).toISOString();
  return `${dayMonth(lang, local.slice(0, 10))}, ${local.slice(11, 16)}`;
}
