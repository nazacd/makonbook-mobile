import { ApiError } from './client';

function minutes(seconds: number | undefined): string {
  const m = Math.max(1, Math.ceil((seconds ?? 60) / 60));
  if (m < 60) return m === 1 ? '1 minute' : `${m} minutes`;
  const h = Math.ceil(m / 60);
  return h === 1 ? '1 hour' : `${h} hours`;
}

/** The server's own words, as a sentence. */
const sentence = (text: string) => (text ? text.charAt(0).toUpperCase() + text.slice(1) + (/[.!?]$/.test(text) ? '' : '.') : 'Something went wrong. Please try again.');

// Words for errors any screen can hit, the same as the web app's api/errors.ts
// where the two overlap. Screens handle the codes that belong to one of their
// fields (wrong_password next to the password field, and so on) themselves and
// fall back to this. Branch on `code`, never on `message`.
export function describeError(error: unknown): string {
  if (!(error instanceof ApiError)) return 'Something went wrong. Please try again.';
  switch (error.code) {
    case 'network':
      return "Can't reach SATMAKON. Check your internet connection and try again.";
    case 'timeout':
      return 'SATMAKON is taking too long to answer. Please try again.';
    case 'account_locked':
      return `Too many wrong passwords. For your security, try again in ${minutes(error.retryAfter)}.`;
    case 'rate_limited':
      return `Too many attempts. Try again in ${minutes(error.retryAfter)}.`;
    case 'password_change_required':
      return 'Choose your own password first.';
    case 'forbidden':
      return 'This isn’t available for your account.';
    case 'not_found':
      return 'That isn’t here any more.';
    // A name, username or title the server's check refused (the API's spec 33).
    case 'name_not_allowed':
      return 'That name isn’t allowed here. Please choose another.';

    // Attendance
    case 'too_early':
      return `Attendance opens 15 minutes before the lesson (${error.message.replace(/^attendance opens at /, 'at ')}).`;
    case 'lesson_over':
      return 'This lesson is over, so attendance can no longer be started.';
    case 'attendance_disabled':
      return 'One-to-one and online lessons don’t take attendance in the app.';
    case 'set_by_admin':
      return 'The office corrected this mark, so only they can change it.';
    case 'edit_window_closed':
      return 'Marks can only be changed until 24 hours after the lesson. Ask the office to fix it.';

    // Accounts
    case 'sms_unavailable':
      return 'We can’t send text messages right now. Please try again a little later.';
    case 'invalid_phone':
      return 'Enter an Uzbek mobile number, like 90 123 45 67.';
    case 'invalid_code':
      return 'That code isn’t right. Check it and try again.';
    case 'code_expired':
      return 'That code has expired. Ask for a new one.';
    case 'too_many_tries':
      return 'Too many wrong codes. Ask for a new one.';
    case 'invalid_ticket':
      return 'That took too long. Please start again.';
    case 'weak_password':
      return 'Use 8 to 128 characters, and not your phone number.';
    case 'invalid_profile':
      return 'Enter your first name and surname (up to 60 characters each).';
    case 'invalid_email':
      return 'Enter a valid email address.';
    case 'email_unavailable':
      return 'We can’t send emails right now. Please try again a little later.';
    case 'email_taken':
      return 'An account already uses this email. Sign in instead, or reset your password.';
    case 'telegram_unavailable':
      return 'Telegram isn’t available right now. Use another way.';
    case 'telegram_no_phone':
      return 'Telegram didn’t share your phone number. Try again and allow it, or use an SMS code.';
    case 'google_taken':
      return 'That Google account is already linked to another SATMAKON account.';
    case 'google_unavailable':
      return 'Google sign-in isn’t available right now. Use your phone number.';
    case 'apple_unavailable':
      return 'Sign in with Apple isn’t available right now. Use another way.';
    case 'school_account':
      return 'This account is in SATMAKON’s records. Ask the office to remove it.';
    case 'no_account':
      return 'No SATMAKON account has this number.';
    case 'phone_required':
      return 'Prove your phone number first to open this.';
    case 'phone_already_set':
      return 'Your account already has a phone number.';
    case 'photo_too_large':
      return 'That photo is too big. Choose a smaller picture.';
    case 'invalid_photo':
      return 'That file isn’t a picture we can use. Try a JPEG or PNG.';
    case 'enrolled_only':
      return 'This is for SATMAKON students. Enrol at SATMAKON and it opens for you.';

    // Homework: the support teacher's check, and Mako on a mistake
    case 'check_not_open':
      return 'This check isn’t open yet. It opens 15 minutes before the lesson.';
    case 'check_closed':
      return 'This check is over, so it can’t be changed now.';
    case 'ai_not_allowed':
      return 'You chose not to send your text to an AI, so this is off. You can change that in Me.';
    case 'tutor_limit':
      return 'You’ve asked Mako a lot today. He’ll be back tomorrow.';
    case 'tutor_busy':
    case 'tutor_unavailable':
      return 'Mako can’t answer right now. Try again in a minute.';

    // Work and tests
    case 'lesson_locked':
      return 'Finish the lesson before this one first.';
    case 'no_questions':
      return 'There are no questions for that choice yet. Try a wider one.';
    case 'finished':
    case 'assignment_closed':
      return 'This is already finished.';
    case 'not_open':
      return 'This isn’t open yet.';
    case 'time_up':
      return 'Time is up. Your answers up to now were saved.';
    case 'not_live':
      return 'This competition isn’t running right now.';
    case 'already_attempted':
      return 'You have already taken part.';
    case 'too_many_decks':
      return 'You have reached the limit of decks. Delete one to make another.';
    case 'deck_too_small':
      return 'A deck needs more words before it can be shared.';
    case 'room_item_locked':
      return 'That item isn’t unlocked yet.';

    // Teachers' own homework from a PDF
    case 'invalid_homework':
    case 'invalid_assignment':
      return sentence(error.message);
    case 'import_off':
      return 'The school hasn’t switched on importing PDFs. Your saved sets still work.';
    case 'import_day_limit':
      return 'You have sent the most PDFs for one day. Try again tomorrow. Your saved sets still work.';
    case 'import_month_limit':
      // The month is used up, or this file is too long for what is left of it: the server says which.
      return error.message ? sentence(error.message) : 'The school has used up this month’s PDFs. Your saved sets still work.';
    case 'set_used':
      return 'This set was given to a group, so it can’t be deleted. You can archive it.';
    case 'set_state':
      return 'This set is being read right now. Try again when it is ready.';
    case 'set_not_ready':
      return 'Some questions still need a look before you can give it.';
    case 'no_lesson':
      return 'The group had no lesson on that day.';
    case 'marker_unavailable':
      return 'We can’t check typed maths right now. Your answers are saved. Try again in a minute.';

    // Term exams, support lessons, the teachers' rating and the Arena's chat: the web's wording.
    case 'appeal_answered':
      return 'This re-check has been answered already.';
    case 'appeal_closed':
      return 'A re-check is asked for once, within a few days of the results, and this one can’t be asked for now.';
    case 'invalid_telegram_username':
      return 'A Telegram username has 5 to 32 letters, numbers and _.';
    case 'telegram_username_taken':
      return 'Another teacher has this Telegram username. Check the spelling. If it is yours, tell the office.';
    case 'telegram_username_changed':
      return 'Another username was saved a moment ago, maybe on your other phone. Look at it before you confirm.';
    case 'exam_not_over':
      return 'The answer sheet opens when the exam is over.';
    case 'exam_not_published':
      return 'The results aren’t out yet: change the paper on the answer sheet.';
    case 'exam_published':
      return 'The results are out now: correct a paper instead, with a reason.';
    case 'invalid_exam':
      return error.message;
    case 'invalid_support':
      return error.message.charAt(0).toUpperCase() + error.message.slice(1) + (/[.!?]$/.test(error.message) ? '' : '.');
    case 'muted':
      return 'Several of your messages were taken down today, so you can’t write for a while.';
    case 'not_lesson_day':
      return 'The group has no lesson on that day.';
    case 'not_support_teacher':
      return 'This is for the teachers the office made support teachers.';
    case 'rating_closed':
      return 'This lesson’s time to be rated is over.';
    case 'no_support_teacher':
      return 'You don’t have a support teacher yet. Please ask the office.';
    case 'support_not_available':
      return 'This support teacher can’t be booked right now. Please ask the office.';
    case 'support_clash':
      return 'You have another session at that time.';
    case 'support_closed':
      return 'That lesson is over or cancelled, so it can’t be changed now.';
    case 'support_requested':
      return 'You’ve asked this teacher for this topic already.';
    case 'support_too_late':
      return 'It’s too close to the start to cancel here. Tell your teacher if you can’t come.';
    case 'support_too_many':
      return 'You have the most requests open at once. Take one back, or wait until a lesson is over.';
    default:
      if (error.status >= 500) return 'SATMAKON is having a problem right now. Please try again in a moment.';
      return error.requestId
        ? `Something went wrong. If it keeps happening, tell the office this code: ${error.requestId}`
        : 'Something went wrong. Please try again.';
  }
}
