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

/** Every code the server can answer with: the contract's list, and two it sends that the list lacks. */
export type ServerErrorCode = components['schemas']['Error']['error']['code'] | 'invalid_room_item' | 'room_item_locked';

/** Server codes, plus what can go wrong before a response arrives. */
export type ErrorCode = ServerErrorCode | 'network' | 'timeout' | 'unknown';

// --- Attendance --------------------------------------------------------------

export type TeacherLesson = Schemas['Lesson'];
export type AttendanceSession = Schemas['AttendanceSession'];
export type AttendanceMark = AttendanceSession['marks'][number];
export type MarkState = AttendanceMark['state'];

export type MyAttendance = ResponseOf<'/v1/me/attendance', 'get'>;
export type GroupAttendance = MyAttendance['groups'][number];
