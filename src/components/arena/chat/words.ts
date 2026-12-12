// The chat's words about time and about a message taken down (the web's
// screens/arena/Chat.tsx).

/** Why a message was taken down, in words (the check's categories). */
export const REMOVED_FOR: Record<string, string> = {
  insult: 'insulting someone',
  harassment: 'harassing someone',
  hate: 'hateful words',
  sexual: 'sexual content',
  violence: 'threats or violence',
  profanity: 'swearing',
  drugs: 'drugs, alcohol or betting',
  spam: 'advertising or spam',
  personal_info: 'contact details in a public chat',
  cheating: 'sharing test answers',
  impersonation: 'pretending to be staff',
};

const two = (n: number) => String(n).padStart(2, '0');
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** A moment's time of day on this phone's clock: "15:40". */
export function timeText(iso: string): string {
  const t = new Date(iso);
  return `${two(t.getHours())}:${two(t.getMinutes())}`;
}

/** When a mute ends, for a sentence: "15:40", or "Sat 6 Dec, 15:40". */
export function untilText(iso: string, now: number): string {
  const t = new Date(iso);
  const time = timeText(iso);
  return t.toDateString() === new Date(now).toDateString() ? time : `${DAYS[t.getDay()]} ${t.getDate()} ${MONTHS[t.getMonth()]}, ${time}`;
}
