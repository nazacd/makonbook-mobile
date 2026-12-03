import { ApiError } from './client';

function minutes(seconds: number | undefined): string {
  const m = Math.max(1, Math.ceil((seconds ?? 60) / 60));
  if (m < 60) return m === 1 ? '1 minute' : `${m} minutes`;
  const h = Math.ceil(m / 60);
  return h === 1 ? '1 hour' : `${h} hours`;
}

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

    default:
      if (error.status >= 500) return 'SATMAKON is having a problem right now. Please try again in a moment.';
      return error.requestId
        ? `Something went wrong. If it keeps happening, tell the office this code: ${error.requestId}`
        : 'Something went wrong. Please try again.';
  }
}
