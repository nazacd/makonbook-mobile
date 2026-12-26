import type { AssessmentQuestion } from '@/lib/api/roadmaps';
import type { ResponseOf } from '@/lib/api/client';
import type { Schemas } from '@/lib/api/types';

// Teachers' own homework from a PDF (the API's spec 46): the contract's shapes
// under the names the screens use.

export type AnswerKind = Schemas['AnswerKind'];

/** The two things a question of a teacher's own homework adds to any assessment's. An older server sends neither. */
export type OwnParts = Partial<Pick<AssessmentQuestion, 'answer_kind' | 'own'>>;
export const partsOfOwn = (q: AssessmentQuestion): OwnParts => q;

export type PdfSet = Schemas['HomeworkSet'];
export type Subject = PdfSet['subject'];

export type GiveHomework = Schemas['HomeworkHome'];
export type HomeworkGroup = Schemas['HomeworkGiveGroup'];
/** `on` false: only importing stops, and `why_off` says why (`off`: the office hasn't switched it on; `ai_not_allowed`: this teacher said no to the AI, and is asked again before a PDF is sent). */
export type ImportState = Schemas['HomeworkLimits'];

export type UploadState = Schemas['HomeworkUpload'];

export type SetQuestion = Schemas['HomeworkQuestion'];
export type SetQuestions = ResponseOf<'/v1/teacher/homework/sets/{id}/questions', 'get'>;
export type CheckStep = Schemas['HomeworkCheckStep'];
/** One press at a question; the contract has one shape for all four. */
export type CheckAnswer = { do: 'ok' } | { do: 'answer'; answer: string } | { do: 'leave_out' } | { do: 'undo' };
/** What an edit answers. */
export type QuestionSaved = Schemas['HomeworkQuestionChanged'];
export type QuestionEdit = Schemas['HomeworkQuestionChange'];
export type PageImage = ResponseOf<'/v1/teacher/homework/sets/{id}/pages/{n}', 'get'>;

/** What to give: a saved set, or a homework given before. */
export type GiveInput = Schemas['HomeworkGive'];
export type GiveResult = Schemas['HomeworkGiveResult'];
