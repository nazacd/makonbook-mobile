// Request and response shapes of the MakonBook API. The contract is
// api/openapi.yaml (copied from the makonbook-api repo, see api/SOURCE), and
// schema.d.ts is generated from it (`npm run api:types`). New code takes its
// types from there (`Schemas['Goals']`, `ResponseOf<path, method>`); the older
// shapes below are written by hand and must be kept in step with it.

import type { ResponseOf } from './client';
import type { components } from './schema';

export type Schemas = components['schemas'];

export type Profile = Schemas['Profile'];
export type Group = Schemas['Group'];
export type Slot = Schemas['Slot'];
export type Weekday = Slot['weekdays'][number];
export type LoginResponse = Schemas['LoginResponse'];
export type AppConfig = Schemas['AppConfig'];

/** Every code the server can answer with: the contract's list, and those it sends that the list lacks (the web's client reads a code as any string; here each is named, so a screen can branch on it). */
export type ServerErrorCode =
  | components['schemas']['Error']['error']['code']
  | 'invalid_room_item'
  | 'room_item_locked'
  // Term exams, the teachers' rating, support lessons (the API's specs 29, 35, 36).
  | 'appeal_answered' | 'appeal_closed' | 'exam_not_over' | 'exam_not_published' | 'exam_published' | 'invalid_exam'
  | 'not_lesson_day' | 'rating_closed'
  | 'invalid_support' | 'not_support_teacher' | 'support_clash' | 'support_closed' | 'support_requested' | 'support_too_late' | 'support_too_many'
  // The Arena (spec 32) and its moderation (33).
  | 'already_answered' | 'blocked' | 'cup_full' | 'cup_started' | 'in_match' | 'invalid_arena' | 'muted' | 'no_cup' | 'no_questions' | 'no_room'
  | 'not_accepting' | 'not_cup_creator' | 'not_friends' | 'not_judged' | 'not_your_match' | 'question_closed' | 'slow_down' | 'too_many_cups' | 'wrong_password'
  | 'name_not_allowed' | 'phone_required'
  // The courses' lesson flow (spec 42.3): refused teacher actions, the retired one-tap position, another course's group.
  // Teachers' bookings and own homework (the contracts' codes until their branches are in api/openapi.yaml).
  | 'invalid_telegram_username'
  | 'support_slot_taken' | 'support_students_busy' | 'support_full' | 'no_support_teacher' | 'support_not_available'
  | 'invalid_homework' | 'invalid_assignment' | 'import_off' | 'import_day_limit' | 'import_month_limit' | 'parts_missing' | 'same_file' | 'set_used' | 'set_state' | 'set_not_ready' | 'no_lesson' | 'marker_unavailable'
  | 'place_not_ready' | 'place_not_learning' | 'extra_stop_not_here' | 'nothing_to_undo' | 'flow_changed' | 'position_retired' | 'not_course_group';

/** Server codes, plus what can go wrong before a response arrives. */
export type ErrorCode = ServerErrorCode | 'network' | 'timeout' | 'unknown';

// --- Attendance --------------------------------------------------------------

export type TeacherLesson = Schemas['Lesson'];
export type AttendanceSession = Schemas['AttendanceSession'];
export type AttendanceMark = AttendanceSession['marks'][number];
export type MarkState = AttendanceMark['state'];

export type MyAttendance = ResponseOf<'/v1/me/attendance', 'get'>;
export type GroupAttendance = MyAttendance['groups'][number];
