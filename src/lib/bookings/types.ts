import type { Subject } from '@/lib/api/support';

// A teacher books a support session for their own students (the API's section
// on bookings). Written by hand from the settled contract until its branch is
// in api/openapi.yaml.

export type Person = { id: number; name: string };
export type TopicRef = { id: number | null; subject: Subject; name: string };
export type BookingTopic = { id: number; subject: Subject; name: string; description: string; minutes: number; capacity: number };

/** What keeps a student from a time. */
export type Busy = { kind: 'lesson' | 'support'; name: string; starts_at: string; ends_at: string };
export type BookingStudent = Person & { photo_url: string | null; chosen: boolean; busy: Busy[] };
/** A free time. `busy`: every student of the list who can't then, ticked or not. */
export type Slot = { starts_at: string; ends_at: string; suits: boolean; busy: number[] };
/** A session the support teacher planned that these students may join. */
export type JoinSlot = { session_id: string; topic: TopicRef; starts_at: string; ends_at: string; room: string; places: number; taken: number; same_topic: boolean; suits: boolean; busy: number[] };

export type WhyNot = 'no_support_teacher' | 'support_off' | 'no_hours' | 'no_free_time';
export type AttachedTeacher = Person & { photo_url: string | null; headline: string; subjects: Subject[]; languages: string; room: string; online: boolean; notice_hours: number };

/** GET …/options: everything for the booking page in one call. */
export type BookingOptions = {
  support_teacher: AttachedTeacher | null;
  why_not: WhyNot | null;
  message: string | null;
  /** Null: the topic says it, or own words must. */
  subject: Subject | null;
  topics: BookingTopic[];
  /** The three booked last; one in the teacher's own words has no id. */
  recent: (Omit<BookingTopic, 'id'> & { id: number | null })[];
  topic: number | null;
  minutes: number;
  until: string;
  students: BookingStudent[];
  slots: Slot[];
  join: JoinSlot[];
};

export type Problem = { code: 'lesson' | 'support_lesson' | 'homework_check' | 'hours' | 'support_off' | 'detached'; message: string; students: Person[] };
export type Canceller = 'student' | 'support_teacher' | 'teacher' | 'office';

/** One teacher's students in one support session. */
export type Booking = {
  id: string;
  status: 'booked' | 'held' | 'cancelled';
  session_id: string | null;
  starts_at: string;
  ends_at: string;
  topic: TopicRef;
  support_teacher: Person;
  room: string;
  meeting_link: string;
  /** For the support teacher only. */
  note: string;
  /** The support teacher's, for the students. */
  session_note: string;
  only_mine: boolean;
  students: (Person & { status: 'booked' | 'done' | 'missed' | 'cancelled'; cancelled_by: Canceller | null; cancel_reason: string })[];
  /** Students of other people in the same session. */
  others: number;
  can_change: boolean;
  can_cancel: boolean;
  /** Something changed after the booking; the lesson still stands until somebody moves or cancels it. */
  problem: Problem | null;
  cancelled_by: Canceller | null;
  cancel_reason: string;
  created_at: string;
};
export type Bookings = { support_teacher: AttachedTeacher | null; why_not: WhyNot | null; message: string | null; coming: Booking[]; past: Booking[] };

type TopicInput = { topic_id?: number; topic_text?: string; subject?: Subject };
export type BookInput = TopicInput & { key: string; student_ids: number[]; starts_at?: string; session_id?: string; note: string; only_mine: boolean };
/** Only what changes. */
export type BookingChange = TopicInput & { student_ids?: number[]; starts_at?: string; session_id?: string; note?: string; reason?: string };

/** What a refused booking brings along. */
export type Refused = { nearest?: Slot[]; clashes?: { student: Person; busy: Busy }[]; places?: number };

/** The support teacher moves a session of theirs in one step. */
export type MoveOptions = { minutes: number; until: string; students: BookingStudent[]; slots: Slot[] };

// What the support lessons' own answers have since; an older API sends none of it.
/** On a student's request. */
export type RequestExtras = { booked_by?: Person | null; cancelled_by_who?: Canceller | null };
/** On a support teacher's card, for a student. */
export type CardExtras = { yours?: boolean; yours_with?: Person[] };
/** On a session in the support teacher's planner. */
export type SessionExtras = { bookings?: { id: string; teacher: Person; note: string; problem: Problem | null }[] };
/** On a student of such a session. */
export type SessionStudentExtras = { booked_by?: Person | null };
