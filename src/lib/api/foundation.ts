import { useMutationState, useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';

import { api, ApiError } from './client';
import type { components } from './schema';

// The Foundation Math course (makonbook-api docs/platform-spec.md, section
// 41): 36 lessons in 12 units, each unit a university stop, written as steps
// of blocks with worked examples, "your turn" exercises and mistake boxes.
// The web's api/foundation.ts, line for line (here the client answers the
// data itself, so there is no `call()`): the map, the lesson reader, answers
// typed in the line syntax and marked on the server (the phone never marks),
// "your turn" checks, practice attempts (own pace or tests), progress and
// lesson order, and the extra stops of the student's group (spec 42.5). For
// teachers the phone has the group's lesson flow (spec 42.3: Start learning,
// Confirm done, Add extra stop, Undo), on Today and the group's page; the
// rest of the teacher's view of the course is the web's.
// The API filters on the server: a student gets no teacher notes and no
// answers but those of worked examples (and, in an attempt, of exercises
// that are final); "your turn" hints and solutions come one item at a time
// from the reveal endpoint. While the server's FOUNDATION_V2 is off (or
// nothing is imported) every call answers 404, and the app shows nothing of
// the course: the old roadmap is there as before. An API from before the flow
// sends no `extra_stops` or `group_state` and answers 404 to the flow's
// calls: those parts are then simply not shown.

type Schemas = components['schemas'];

export type FoundationMap = Schemas['FoundationMap'];
export type FoundationUnit = Schemas['FoundationUnit'];
export type FoundationLessonEntry = Schemas['FoundationLessonEntry'];
export type CheckProgress = Schemas['FoundationCheckProgress'];
export type FoundationTest = Schemas['FoundationTest'];
export type FoundationCountry = Schemas['FoundationCountry'];
export type FoundationStop = Schemas['FoundationStop'];
export type LessonDetail = Schemas['FoundationLessonDetail'];
export type LessonPlan = Schemas['FoundationLessonPlan'];
export type LessonContent = Schemas['FoundationLessonContent'];
export type Block = Schemas['FoundationBlock'];
export type ExampleLine = Extract<Block, { type: 'example' }>['lines'][number];
export type FoundationItem = Schemas['FoundationItem'];
export type FoundationSet = Schemas['FoundationSet'];
export type Help = Schemas['FoundationHelp'];
export type SolutionLine = Help['solution'][number];
export type Reveal = Schemas['FoundationReveal'];
export type TeacherNotes = Schemas['FoundationTeacherNotes'];
export type Macros = Schemas['FoundationMacros'];
export type InputKind = Schemas['FoundationInputKind'];
export type AnswerForm = Schemas['FoundationForm'];
export type InputPart = Schemas['FoundationInput']['parts'][number];
export type Reading = Schemas['FoundationReading'];
export type MarkPart = Schemas['FoundationMarkPart'];
export type MarkResult = Schemas['FoundationResult'];
export type TryResult = Schemas['FoundationTryResult'];
export type PracticeKind = Schemas['FoundationKind'];
export type Attempt = Schemas['FoundationAttempt'];
export type AttemptItem = Attempt['items'][number];
export type ItemState = Schemas['FoundationItemState'];
export type AttemptBrief = Schemas['FoundationAttemptBrief'];
export type LessonProgress = Schemas['FoundationLessonProgress'];
export type PracticeStatus = Schemas['FoundationPracticeStatus'];
export type Position = Schemas['FoundationPosition'];
export type GroupFoundation = Schemas['FoundationGroup'];
export type DueDate = Schemas['FoundationDueDate'];
export type DueKind = DueDate['kind'];
export type StudentWork = Schemas['FoundationStudentWork'];
export type Lock = NonNullable<Schemas['FoundationLock']>;
export type FlowState = Schemas['FoundationFlowState'];
export type ExtraStopEntry = Schemas['FoundationExtraStopEntry'];
export type StudentExtraStop = Schemas['FoundationStudentExtraStop'];
export type ExtraStop = Schemas['FoundationExtraStop'];
export type Flow = Schemas['FoundationFlow'];
export type FlowPlace = Schemas['FoundationPlace'];
export type FlowAction = Schemas['FoundationFlowAction'];
export type LessonChange = Schemas['FoundationLessonChange'];
export type Snapshot = Schemas['FoundationSnapshot'];
export type LessonHomework = Schemas['FoundationHomework'];
export type HomeworkProgress = Schemas['FoundationHomeworkProgress'];
export type Mistake = Schemas['FoundationMistake'];
export type MistakeSolution = Schemas['FoundationMistakeSolution'];
export type Explained = Schemas['FoundationExplained'];
/** An extra stop's three parts, as attempts (spec 42.5). */
export type StopKind = Extract<PracticeKind, 'stop_review' | 'stop_fresh' | 'stop_level_check'>;

/** The course's id in the API (the old roadmap is `math-foundation`). */
export const FOUNDATION_ID = 'math-foundation-v2';
/** The old Foundation Math roadmap, which the course replaces while it is on (spec 41.5). */
export const OLD_FOUNDATION_ID = 'math-foundation';

const key = ['foundation'] as const;

/**
 * The course is not there for this person: the server has it off, nothing
 * is imported, or (no phone yet) it isn't open to them. The app then shows
 * no entry and no error.
 */
export function isAbsent(error: unknown): boolean {
  return error instanceof ApiError && (error.status === 404 || error.code === 'phone_required');
}

/** The course as a route: months, stops, lessons, checkpoints and month tests. */
export function useFoundationMap(enabled = true) {
  return useQuery({
    queryKey: key,
    enabled,
    staleTime: 5 * 60_000,
    // A 404 is an answer (the course is off), never retried; a dropped connection is, once.
    retry: (n, e) => n < 1 && e instanceof ApiError && e.transient,
    queryFn: () => api.GET('/v1/me/foundation'),
  });
}

/** The map fetched afresh (after onboarding, whose choice may make the course the student's: `yours`). */
export function fetchFoundationMap(qc: QueryClient) {
  return qc.fetchQuery({ queryKey: key, staleTime: 0, retry: false, queryFn: () => api.GET('/v1/me/foundation') });
}

const lessonKey = (lessonId: string) => [...key, 'lesson', lessonId] as const;

/** A lesson as a student reads it. */
export function useFoundationLesson(lessonId: string) {
  return useQuery({
    queryKey: lessonKey(lessonId),
    retry: false,
    staleTime: 5 * 60_000,
    queryFn: () => api.GET('/v1/me/foundation/lessons/{lessonId}', { params: { path: { lessonId } } }),
  });
}

/** A lesson as a teacher reads it: the teacher's notes, every hint, solution and answer. Not used on the phone (the teacher's view is the web's). */
export function useTeacherFoundationLesson(lessonId: string) {
  return useQuery({
    queryKey: [...key, 'teacher', lessonId],
    retry: false,
    staleTime: 5 * 60_000,
    queryFn: () => api.GET('/v1/teacher/foundation/lessons/{lessonId}', { params: { path: { lessonId } } }),
  });
}

/**
 * A "your turn" exercise's hint, solution and answer, asked for once when the
 * student first opens the hint or the solution (enabled), then kept.
 */
export function useReveal(lessonId: string, itemId: string, enabled: boolean) {
  return useQuery({
    queryKey: [...key, 'reveal', lessonId, itemId],
    enabled,
    retry: false,
    staleTime: Infinity,
    queryFn: () => api.GET('/v1/me/foundation/lessons/{lessonId}/items/{itemId}/reveal', { params: { path: { lessonId, itemId } } }),
  });
}

const stopKey = (stopId: string) => [...key, 'extra-stop', stopId] as const;

/** One of the student's group's extra stops: its lesson, its three parts' sizes, whether it is open, the student's progress. */
export function useExtraStop(stopId: string) {
  return useQuery({
    queryKey: stopKey(stopId),
    retry: (n, e) => n < 1 && e instanceof ApiError && e.transient,
    queryFn: () => api.GET('/v1/me/foundation/extra-stops/{stopId}', { params: { path: { stopId } } }),
  });
}

/** Where a lesson stands on the map: its unit, its number of the course's, and the total. */
export function lessonOnMap(map: FoundationMap | undefined, lessonId: string) {
  if (!map) return null;
  const total = map.units.reduce((n, u) => n + u.lessons.length, 0);
  for (const [i, u] of map.units.entries()) {
    const entry = u.lessons.find((l) => l.id === lessonId);
    if (entry) {
      const country = map.countries.find((c) => c.units.includes(u.id)) ?? null;
      return { unit: u, entry, total, unitIndex: i, country, countryIndex: country ? map.countries.indexOf(country) : 0 };
    }
  }
  return null;
}

/** A lesson's extra stops on the student's map (none from an API before the flow, or without a group). */
export const extraStopsOf = (l: FoundationLessonEntry): ExtraStopEntry[] => l.extra_stops ?? [];

/** An extra stop on the map, with its lesson and unit. */
export function stopOnMap(map: FoundationMap | undefined, stopId: string) {
  for (const u of map?.units ?? []) for (const l of u.lessons) for (const s of extraStopsOf(l)) if (s.id === stopId) return { stop: s, lesson: l, unit: u };
  return null;
}

/**
 * Where a student stands in the course: lessons done of the total, the next
 * place to open (the first open lesson or extra stop not done, in the
 * course's order) with its unit, and whether every lesson is done. A teacher
 * (no progress) has no next place.
 */
export function courseStanding(map: FoundationMap) {
  const lessons = map.units.flatMap((u, unitIndex) => u.lessons.map((l) => ({ lesson: l, unit: u, unitIndex })));
  const total = lessons.length;
  const done = map.done_lessons ?? lessons.filter((x) => x.lesson.state === 'done').length;
  type Next = (typeof lessons)[number] & { stop: ExtraStopEntry | null };
  let next: Next | null = null;
  if (map.done_lessons != null)
    for (const x of lessons) {
      // A lesson the group was taught before the app owes nothing: Continue goes past it.
      if (x.lesson.state === 'open' && !x.lesson.taught_outside) {
        next = { ...x, stop: null };
        break;
      }
      const stop = extraStopsOf(x.lesson).find((s) => s.state === 'open');
      if (stop) {
        next = { ...x, stop };
        break;
      }
    }
  const country = next ? Math.max(0, map.countries.findIndex((c) => c.units.includes(next.unit.id))) : 0;
  return { total, done, next: next ? { ...next, country } : null, complete: map.done_lessons != null && total > 0 && done >= total };
}

/** Every lesson of the map by id (number and title), for links between lessons. */
export function lessonsById(map: FoundationMap | undefined): Map<string, FoundationLessonEntry> {
  return new Map((map?.units ?? []).flatMap((u) => u.lessons.map((l) => [l.id, l] as const)));
}

/** "Students can factor …" becomes "You can factor …". */
export const asGoal = (objective: string) => objective.replace(/^Students can /, 'You can ');

/** Plain words from text with maths, for titles outside the reader. */
export const plainText = (src: string) => src.replace(/\\\(|\\\)|\\\[|\\\]|\*\*/g, '').replace(/\s+/g, ' ').trim();

// --- Answers and practice ---------------------------------------------------

/** The marker is down: nothing typed is lost, nothing is used up; try again in a minute. */
export const isMarkerDown = (e: unknown) => e instanceof ApiError && e.code === 'marker_unavailable';

/**
 * How the server reads a typed answer (the live preview under a field).
 * Debounced by the caller; a 429 or 503 is thrown like any error and the
 * field just shows no preview. (The phone's client takes no abort signal: the
 * caller drops an answer that comes for text typed over since.)
 */
export function previewAnswer(kind: InputKind, text: string): Promise<Reading> {
  return api.POST('/v1/me/foundation/preview', { body: { kind, text } });
}

/** Checks a "your turn" exercise: any number of tries, nothing counts. */
export function checkTry(lessonId: string, itemId: string, parts: string[]): Promise<TryResult> {
  return api.POST('/v1/me/foundation/lessons/{lessonId}/items/{itemId}/check', { params: { path: { lessonId, itemId } }, body: { parts } });
}

export const attemptKey = (id: string) => ['foundation-attempt', id] as const;

/** A finished attempt changes the map, the lesson's progress and the XP. */
function afterFinish(qc: QueryClient, a: Attempt) {
  if (!a.finished_at) return;
  void qc.invalidateQueries({ queryKey: key });
  void qc.invalidateQueries({ queryKey: ['gamification'] });
}

/** One of the student's attempts. */
export function useAttempt(id: string) {
  return useQuery({
    queryKey: attemptKey(id),
    retry: false,
    // The student's own work in progress: never refetched under them.
    staleTime: Infinity,
    queryFn: () => api.GET('/v1/me/foundation/attempts/{attemptId}', { params: { path: { attemptId: id } } }),
  });
}

/** Starts a practice (or returns the open one): a lesson's part, a checkpoint (the unit) or a month test. */
export function useStartAttempt() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ kind, place }: { kind: PracticeKind; place: string }) => api.POST('/v1/me/foundation/attempts', { body: { kind, place } }),
    onSuccess: (a) => {
      qc.setQueryData(attemptKey(a.id), a);
      // The lesson's practice now says "in progress".
      void qc.invalidateQueries({ queryKey: key });
    },
  });
}

/** Every call on an attempt answers the whole attempt: it replaces the copy here. */
export function useAttemptCalls(id: string) {
  const qc = useQueryClient();
  const put = (a: Attempt) => {
    qc.setQueryData(attemptKey(id), a);
    afterFinish(qc, a);
    return a;
  };
  const path = { params: { path: { attemptId: id } } };
  return {
    check: (itemId: string, parts: string[]) => api.POST('/v1/me/foundation/attempts/{attemptId}/items/{itemId}/check', { params: { path: { attemptId: id, itemId } }, body: { parts } }).then(put),
    self: (itemId: string, right: boolean) => api.POST('/v1/me/foundation/attempts/{attemptId}/items/{itemId}/self', { params: { path: { attemptId: id, itemId } }, body: { right } }).then(put),
    /** A test's answers as they go: nothing is marked. Not put in the cache, so typing isn't overwritten. */
    save: (answers: Record<string, string[]>, seconds: Record<string, number>) => api.PUT('/v1/me/foundation/attempts/{attemptId}/answers', { ...path, body: { answers, seconds } }),
    submit: (answers: Record<string, string[]>, seconds: Record<string, number>) => api.POST('/v1/me/foundation/attempts/{attemptId}/submit', { ...path, body: { answers, seconds } }).then(put),
  };
}

// --- Revising the homework's mistakes (spec 43.1) ----------------------------------
//
// A lesson's core homework is done in the app when every exercise is final,
// every mistake (an exercise that ended wrong after its two tries) is revised
// (its solution opened, and gone over with Mako where he is part of it) and
// three similar problems of each are right (or none is left). An API from
// before it sends no `progress.homework` and answers 404: nothing of it shows.

const homeworkKey = (lessonId: string) => [...key, 'homework', lessonId] as const;

/** A lesson's homework with its mistakes, each with where its revision stands. */
export function useLessonHomework(lessonId: string, enabled = true) {
  return useQuery({
    queryKey: homeworkKey(lessonId),
    enabled,
    retry: (n, e) => n < 1 && e instanceof ApiError && e.transient,
    queryFn: () => api.GET('/v1/me/foundation/lessons/{lessonId}/homework', { params: { path: { lessonId } } }),
  });
}

/** Mistakes still to revise: 0 when there are none, or the API doesn't know them. */
export const mistakesLeft = (p: HomeworkProgress | null | undefined): number => (p ? Math.max(0, p.mistakes - (p.done ?? Math.min(p.revised, p.similar_done))) : 0);

/** A mistake as a call has just answered it, put into the homework here; the lesson's and the map's progress follow. */
function putMistake(qc: QueryClient, lessonId: string, m: Mistake) {
  qc.setQueryData<LessonHomework>(homeworkKey(lessonId), (h) => h && { ...h, mistakes: h.mistakes.map((x) => (x.item === m.item ? m : x)) });
  void qc.invalidateQueries({ queryKey: homeworkKey(lessonId) });
  void qc.invalidateQueries({ queryKey: lessonKey(lessonId) });
  void qc.invalidateQueries({ queryKey: key, exact: true });
}

/** A mistake's solution, asked for when the student opens it (the first time counts towards its revision), then kept. */
export function useMistakeSolution(lessonId: string, itemId: string, enabled: boolean) {
  const qc = useQueryClient();
  return useQuery({
    queryKey: ['foundation-solution', lessonId, itemId],
    enabled,
    retry: false,
    staleTime: Infinity,
    queryFn: async () => {
      const s = await api.POST('/v1/me/foundation/lessons/{lessonId}/homework/mistakes/{itemId}/solution', { params: { path: { lessonId, itemId } } });
      putMistake(qc, lessonId, s.mistake);
      return s;
    },
  });
}

/** Mako may take a minute: the server's own limit, and a little over it. */
const MAKO_TIMEOUT_MS = 65_000;
const makoKey = (lessonId: string, itemId: string) => ['foundation-mako', lessonId, itemId] as const;

/**
 * Mako going over a mistake: an explanation, kept by the server (asked again
 * it comes back free), or null with why (the solution is then enough).
 * `asking` is true wherever the question was sent from, also after leaving
 * the screen and coming back, so it is never sent twice at once.
 */
export function useMakoOnMistake(lessonId: string, itemId: string) {
  const qc = useQueryClient();
  const mutationKey = makoKey(lessonId, itemId);
  // The last question about this mistake, whichever screen or card asked it: closed and opened again, it still waits, or still says what went wrong.
  const last = useMutationState({ filters: { mutationKey, exact: true }, select: (x) => x.state }).at(-1);
  const asking = last?.status === 'pending';
  const kept = useQuery<Explained>({ queryKey: mutationKey, enabled: false, staleTime: Infinity, gcTime: Infinity, queryFn: () => Promise.reject(new Error('asked with ask()')) });
  const m = useMutation({
    mutationKey,
    mutationFn: () => api.POST('/v1/me/foundation/lessons/{lessonId}/homework/mistakes/{itemId}/mako', { params: { path: { lessonId, itemId } }, timeoutMs: MAKO_TIMEOUT_MS }),
    // Here and not at the call: it must also land when the screen was left meanwhile.
    onSuccess: (e) => {
      qc.setQueryData(mutationKey, e);
      putMistake(qc, lessonId, e.mistake);
    },
    // The day's messages are used up for every mistake, not only this one.
    onError: (e) => {
      const next = e instanceof ApiError && e.code === 'tutor_limit' ? extrasOf(e).next_at : undefined;
      if (next) qc.setQueryData<LessonHomework>(homeworkKey(lessonId), (h) => h && { ...h, mako_next_at: next });
    },
  });
  const ask = () => {
    if (qc.isMutating({ mutationKey, exact: true }) === 0) m.mutate();
  };
  return { answer: kept.data ?? null, asking, error: last?.status === 'error' ? last.error : null, ask };
}

/** A mistake's next similar problem, as an attempt (or the one open); attempt null: none is left. */
export function useSimilarProblem(lessonId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (itemId: string) => api.POST('/v1/me/foundation/lessons/{lessonId}/homework/mistakes/{itemId}/similar', { params: { path: { lessonId, itemId } } }),
    onSuccess: (r) => {
      if (r.attempt) qc.setQueryData(attemptKey(r.attempt.id), r.attempt);
      putMistake(qc, lessonId, r.mistake);
    },
    onError: (e) => {
      // Three are right already (done on another phone): show it as it is.
      if (e instanceof ApiError && e.code === 'similar_done') void qc.invalidateQueries({ queryKey: homeworkKey(lessonId) });
    },
  });
}

/** What some error answers carry beside their code (`next_at`, the practice to finish first, how many are unmarked). */
export type ErrorExtras = { next_at?: string; unmarked?: number; attempt_id?: string; kind?: string; place?: string };
export const extrasOf = (e: unknown): ErrorExtras => (e instanceof ApiError ? ((e.body as { error?: ErrorExtras } | undefined)?.error ?? {}) : {});

/** A similar problem's place, `<lesson>/<mistake>`, in its two halves. */
export function similarPlace(place: string): { lessonId: string; itemId: string } {
  const at = place.indexOf('/');
  return at < 0 ? { lessonId: place, itemId: '' } : { lessonId: place.slice(0, at), itemId: place.slice(at + 1) };
}

// --- Teachers (Today and the group's page use these; kept in step with the web) ---

const teacherKey = ['foundation-teacher'] as const;

/** The teacher's Foundation groups with a lesson today, with their lesson ("Today: lesson 7"). */
export function useFoundationToday(enabled = true) {
  return useQuery({
    queryKey: [...teacherKey, 'today'],
    enabled,
    retry: false,
    staleTime: 60_000,
    queryFn: () => api.GET('/v1/teacher/foundation/today'),
  });
}

/** A group's place in the course, its students × lessons, and its due dates (409 not_foundation_group for other groups). */
export function useFoundationGroup(groupId: number, enabled = true) {
  return useQuery({
    queryKey: [...teacherKey, 'group', groupId],
    enabled,
    retry: false,
    queryFn: () => api.GET('/v1/teacher/groups/{groupId}/foundation', { params: { path: { groupId } } }),
  });
}

// --- The group's lesson flow (spec 42.3) ----------------------------------------

const flowKey = (groupId: number) => [...teacherKey, 'flow', groupId] as const;

/**
 * The group's places in the course (each lesson, then the extra stops added
 * after it), each not yet, learning or done; what each action applies to now
 * (`next`); and the log. A 404 (an API before the flow, or the course off)
 * or a 409 (another course's group) is an answer: the screens then show no
 * flow.
 */
export function useGroupFlow(groupId: number, enabled = true) {
  return useQuery({
    queryKey: flowKey(groupId),
    enabled,
    retry: (n, e) => n < 1 && e instanceof ApiError && e.transient,
    staleTime: 30_000,
    queryFn: () => api.GET('/v1/teacher/groups/{groupId}/foundation/flow', { params: { path: { groupId } } }),
  });
}

/** Why a lesson is locked, from a 403's `fields.lock` (the API's own word), else the map's. */
export function lockOf(e: unknown, fallback?: Lock | null): Lock | null {
  const l = e instanceof ApiError ? e.fields?.lock : undefined;
  return l === 'not_started' || l === 'previous_lesson' || l === 'enrolled_only' ? l : (fallback ?? null);
}

/** The flow isn't there for this group: an older API, the course off, or another course's group. */
export const isNoFlow = (e: unknown) => e instanceof ApiError && (e.status === 404 || e.status === 405 || e.code === 'not_foundation_group' || e.code === 'not_course_group');

/** Someone (another teacher, a second tap) moved the flow since it was shown: the action was refused, nothing changed. */
export const isFlowMoved = (e: unknown) => e instanceof ApiError && (e.code === 'place_not_ready' || e.code === 'place_not_learning' || e.code === 'extra_stop_not_here' || e.code === 'nothing_to_undo' || e.code === 'flow_changed');

export type FlowAct = { act: 'set'; lesson: string; reason?: string } | { act: 'start'; place: string } | { act: 'done'; place: string } | { act: 'extra_stop'; after: string } | { act: 'undo'; action: number };

/**
 * The teacher's four actions. Each names what the teacher saw (the place, or
 * the action to undo), so a double tap or another teacher's action in between
 * is refused and changes nothing; the flow is then fetched again. Every answer
 * is the flow after it, which replaces the copy here; the group's page and
 * Today follow.
 */
export function useFlowAction(groupId: number) {
  const qc = useQueryClient();
  const path = { params: { path: { groupId } } };
  return useMutation({
    mutationFn: async (a: FlowAct): Promise<{ flow: Flow; extraStop: ExtraStop | null; change?: LessonChange }> => {
      switch (a.act) {
        case 'start':
          return { flow: await api.POST('/v1/teacher/groups/{groupId}/foundation/flow/start', { ...path, body: { place: a.place } }), extraStop: null };
        case 'done':
          return { flow: await api.POST('/v1/teacher/groups/{groupId}/foundation/flow/done', { ...path, body: { place: a.place } }), extraStop: null };
        case 'extra_stop': {
          const r = await api.POST('/v1/teacher/groups/{groupId}/foundation/flow/extra-stops', { ...path, body: { after: a.after } });
          return { flow: r.flow, extraStop: r.extra_stop };
        }
        case 'undo':
          return { flow: await api.POST('/v1/teacher/groups/{groupId}/foundation/flow/undo', { ...path, body: { action: a.action } }), extraStop: null };
        case 'set': {
          const r = await api.POST('/v1/teacher/groups/{groupId}/foundation/flow/lesson', { ...path, body: { lesson: a.lesson, ...(a.reason ? { reason: a.reason } : {}) } });
          return { flow: r.flow!, extraStop: null, change: r };
        }
      }
    },
    onSuccess: ({ flow }) => {
      qc.setQueryData(flowKey(groupId), flow);
      void qc.invalidateQueries({ queryKey: [...teacherKey, 'group', groupId] });
      void qc.invalidateQueries({ queryKey: [...teacherKey, 'today'] });
    },
    onError: (e) => {
      if (isFlowMoved(e)) void qc.invalidateQueries({ queryKey: flowKey(groupId) });
    },
  });
}

/**
 * What setting the group's lesson would do, changing nothing (spec 42.3):
 * the places taught outside the app, those reopened, the students told, the
 * course's ends before and after, and whether a reason is needed. Asked
 * again for each lesson picked.
 */
export function useLessonPreview(groupId: number, lesson: string | null) {
  return useQuery({
    queryKey: [...flowKey(groupId), 'preview', lesson],
    enabled: !!lesson,
    retry: false,
    staleTime: 0,
    gcTime: 0,
    queryFn: () => api.POST('/v1/teacher/groups/{groupId}/foundation/flow/lesson/preview', { params: { path: { groupId } }, body: { lesson: lesson! } }),
  });
}

/** Whether the group has been set up ("Where is your group?"): an API before setups always counts as set up. */
export const isSetUp = (flow: Flow) => flow.setup?.done !== false;

/** What a practice is called, for titles and lists. */
export const KIND_NAME: Record<PracticeKind, string> = {
  warm_up: 'Warm-up',
  classwork: 'Class work',
  homework_core: 'Homework',
  homework_extra: 'Extra homework',
  level_check: 'Level check',
  extra_practice: 'More practice',
  checkpoint: 'Stop checkpoint',
  month_test: 'Month test',
  stop_review: 'Review',
  stop_fresh: 'Fresh set',
  stop_level_check: 'New level check',
  homework_similar: 'Similar problem',
};

/** A level check: a lesson's own, or an extra stop's new one (both need the pass mark; a wrong answer links to its step). */
export const isLevelCheck = (k: PracticeKind) => k === 'level_check' || k === 'stop_level_check';
/** A practice of an extra stop: its place is the stop's id. */
export const isStopKind = (k: PracticeKind): k is StopKind => k === 'stop_review' || k === 'stop_fresh' || k === 'stop_level_check';
