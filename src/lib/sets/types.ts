import type { AssessmentQuestion } from '@/lib/api/roadmaps';
import type { ImageLinks } from '@/lib/api/assignments';

// Teachers' own homework from a PDF (the API's section on teachers' homework):
// the sets of questions read from it, the groups, giving. Written by hand from
// the settled contract until its branch is in api/openapi.yaml.

export type AnswerKind = 'choice' | 'number' | 'expression' | 'list' | 'equation' | 'text';
export type Subject = 'math' | 'english';

/** The two things a question of a teacher's own homework adds to any assessment's. An older server sends neither. */
export type OwnParts = { answer_kind?: AnswerKind; own?: boolean };
export const partsOfOwn = (q: AssessmentQuestion): OwnParts => q as AssessmentQuestion & OwnParts;

export type PdfSet = {
  id: string;
  title: string;
  subject: Subject;
  /** Being read; couldn't be read; some questions wait for a look; can be given. */
  state: 'reading' | 'failed' | 'check' | 'ready';
  /** Those that will be given (without the ones left out). */
  questions: number;
  to_check: number;
  left_out: number;
  pictures: number;
  /** What the teacher should know, e.g. fewer questions were read than the PDF seems to have. */
  note?: string | null;
  progress: { step: string; percent: number; text: string } | null;
  problem: { code: string; message: string; what_to_do: string; can_retry: boolean } | null;
  created_at: string;
  updated_at: string;
  archived: boolean;
  given: { times: number; last_at: string | null; groups: { id: number; name: string; times: number; last_at: string }[] };
  file: { name: string; pages: number | null } | null;
};

export type LessonHomework = 'given' | 'course' | 'paper' | 'skipped' | 'none' | 'not_asked';

export type HomeworkGroup = {
  id: number;
  name: string;
  subject: Subject | null;
  /** The last lesson is over and nothing was given for it. */
  needs: boolean;
  lesson: { day: string; starts_at: string; ends_at: string; homework: LessonHomework } | null;
  next_lesson_at: string | null;
  give: { due_at: string; why: 'next_lesson' | 'no_lesson' };
  last_given: { assignment_id: string; set_id: string | null; title: string; questions: number; given_at: string; due_at: string } | null;
  /** With `set_id` asked: when the group had that set, null if never. */
  had_set_at: string | null;
};

export type ImportState = { on: boolean; /** `ai_not_allowed`: this teacher said their text may not go to the AI; they are asked again before a PDF is sent. */ why_off: 'off' | 'ai_not_allowed' | 'day_limit' | 'month_limit' | null; max_bytes: number; max_pages: number; per_day: number; left_today: number };
export type GiveHomework = { import: ImportState; groups: HomeworkGroup[]; sets: PdfSet[] };

export type UploadState = { key: string; part_size: number; parts: number; have: number[]; set: PdfSet | null };

export type Why = { code: string; text: string };
export type Suggestion = { answer: string; from: ('key' | 'solution')[] };
export type SetQuestion = {
  id: string;
  number: number;
  /** `ok`: read without a doubt, or checked. */
  state: 'to_check' | 'ok' | 'left_out';
  type: 'mcq' | 'grid_in';
  answer_kind: AnswerKind;
  passage: string | null;
  stem: string;
  choices: Record<string, string> | null;
  figures: { key: string; alt: string }[];
  correct: string | null;
  accepted: string[] | null;
  /** The answer as it stands: a letter, or what students type. */
  answer: string | null;
  explanation: string | null;
  domain: string;
  skill: string;
  difficulty: 'easy' | 'medium' | 'hard' | null;
  why: Why[];
  suggestions: Suggestion[];
  page: number | null;
  /** The question as printed in the PDF; null when its place wasn't found. */
  cut: { url: string; width: number; height: number } | null;
  edited: boolean;
};

export type CheckStep = { left: number; done: number; state: PdfSet['state']; question: SetQuestion | null; images: ImageLinks; checked?: SetQuestion; marked_again?: number };
export type CheckAnswer = { do: 'ok' } | { do: 'answer'; answer: string } | { do: 'leave_out' } | { do: 'undo' };
export type SetQuestions = { set: PdfSet; questions: SetQuestion[]; images: ImageLinks };
/** What an edit answers. */
export type QuestionSaved = { question: SetQuestion; images: ImageLinks; set: PdfSet; marked_again?: number };
export type QuestionEdit = Partial<Pick<SetQuestion, 'stem' | 'choices' | 'correct' | 'accepted' | 'explanation' | 'figures'>> & { /** "" takes it away. */ passage?: string; left_out?: boolean };
export type PageImage = { page: number; pages: number; image: { url: string; width: number; height: number } };

/** What to give: a saved set, or a homework given before. */
export type GiveInput = {
  key: string;
  set_id?: string;
  assignment_id?: string;
  groups: { id: number; due_at?: string }[];
  question_ids?: string[];
  title?: string;
  instructions?: string;
};
export type GiveResult = {
  group_id: number;
  group_name: string;
  status: 'given' | 'refused';
  assignment_id: string | null;
  due_at: string | null;
  had_before_at: string | null;
  code: string | null;
  message: string | null;
};
