import { currentLang, messages } from './i18n';

export type Role = 'STUDENT' | 'PROFESSOR' | 'ADMIN';

export interface User {
  id: string;
  email: string;
  fullName: string;
  role: Role;
}

export type RubricStatus = 'draft' | 'active' | 'archived';
export type Scope = 'ALL' | 'SELECTED';
export type Phase = 'submission' | 'review' | 'disputes' | 'closed';

export interface LevelInput {
  score: number;
  descriptor: string;
}

export interface CriterionInput {
  title: string;
  weight: number;
  levels: LevelInput[];
}

export interface Rubric {
  id: string;
  title: string;
  status: RubricStatus;
  createdAt: string;
  lockedAt: string | null;
  archivedAt: string | null;
  criteria: StoredCriterion[];
}

export interface StoredCriterion {
  id: string;
  title: string;
  weight: number;
  position: number;
  levels: (LevelInput & { id: string })[];
}

export interface RubricSummary {
  id: string;
  title: string;
  status: RubricStatus;
  criteriaCount: number;
  createdAt: string;
}

export interface Deadlines {
  submissionDeadline: string;
  reviewDeadline: string;
  disputeDeadline: string;
}

export interface AssignmentSummary extends Deadlines {
  id: string;
  title: string;
  description: string | null;
  k: number;
  appliesTo: Scope;
  classId: string;
  className: string;
  rubricId: string;
  rubricTitle: string;
  rubricArchived: boolean;
  evaluatedTeamCount: number;
  reviewsSubmitted: number;
  reviewsExpected: number;
  phase: Phase;
}

export interface AssignmentDetail extends AssignmentSummary {
  rubric: Rubric;
  archivableFrom: string;
  joinUrl: string;
  /** D-041: the weight, in percent, of a student's reviewer grade in their final grade. */
  reviewerWeight: number;
  teams: {
    id: string;
    name: string;
    memberNames: string;
    evaluated: boolean;
    submitted: boolean;
    reviewsReceived: number;
    reviewsExcluded: number;
    submissionId: string | null;
    link: string | null;
    description: string | null;
    fileUrl: string | null;
  }[];
}

/** D-032: a link, a file or both; the missing one is null. */
export interface Submission {
  id: string;
  link: string | null;
  description: string | null;
  fileType: 'pdf' | 'docx' | 'pptx' | 'odt' | 'odp' | 'zip' | null;
  fileUrl: string | null;
  submittedAt: string;
  updatedAt: string;
}

/** D-038: a team member's surname found in the submitted file; `page` in a PDF, `file` in a ZIP, neither for a whole document. */
export interface NameMatch {
  surname: string;
  page?: number;
  file?: string;
}

/** D-040: an assignment where the student's team is evaluated, with the team's submission. */
export interface MyAssignment extends Deadlines {
  id: string;
  title: string;
  description: string | null;
  className: string;
  teamName: string;
  phase: Phase;
  /** D-038: the name warning reaches only the team. */
  submission: (Submission & { nameWarning: NameMatch[] | null }) | null;
  /** D-040: the student has reviews in this assignment, on "De evaluat". */
  hasReviews: boolean;
}

/** D-040: an assignment the student reviews in, on "De evaluat". */
export interface MyReviewAssignment extends Deadlines {
  id: string;
  title: string;
  className: string;
  /** null for a reviewer only: joined through the assignment link, or in a team not evaluated (D-022, Q-011). */
  teamName: string | null;
  phase: Phase;
  withdrawn: boolean;
  canWithdraw: boolean;
  /** My reviews for this assignment, numbered; never the team (D-023). */
  reviews: { id: string; number: number; status: ReviewStatus }[];
  /** D-028: my reviewer grade, after the dispute deadline; null before it or without reviews. */
  reviewerGrade: ReviewerGrade | null;
}

/** D-028: a student's own reviewer grade, each review under its number in their list. */
export interface ReviewerGrade {
  grade: number | null;
  provisional: boolean;
  reviews: { number: number; sent: boolean; accuracy: number | null; rating: number | null; grade: number | null; counted: boolean; excluded?: true }[];
}

export type ReviewStatus = 'ALLOCATED' | 'SUBMITTED';

/** A notification as the server tells it; never a team or a colleague (D-024). */
export interface AppNotification {
  id: string;
  kind: 'REVIEWS_ALLOCATED' | 'REVIEW_REMINDER' | 'SUBMISSION_REMINDER' | 'DISPUTE_DECIDED';
  assignmentId: string;
  title: string;
  text: string;
  createdAt: string;
  read: boolean;
}

export interface ScoreInput {
  criterionId: string;
  levelId: string;
  feedback: string;
}

/** One review as its reviewer sees it: the submission and the rubric, never the team (D-023). */
export interface MyReview {
  id: string;
  number: number;
  assignmentTitle: string;
  reviewDeadline: string;
  status: ReviewStatus;
  submittedAt: string | null;
  canSend: boolean;
  submission: Submission;
  criteria: StoredCriterion[];
  scores: ScoreInput[];
}

/** D-025: the professor's calibration of one submission, shaped like a review plus the team. */
export interface Calibration extends Omit<MyReview, 'id' | 'number'> {
  assignmentId: string;
  teamName: string;
}

export interface Grades {
  allocated: boolean;
  provisional: boolean;
  submissions: {
    teamId: string;
    teamName: string;
    grade: number | null;
    reviewsCounted: number;
    calibrated: boolean;
    disputes: { open: number; upheld: number; rejected: number };
  }[];
  reviewers: {
    number: number;
    reliability: number;
    flagged: boolean;
    measured: boolean;
    reviewsSent: number;
    reviewerGrade: number | null;
  }[];
  /** D-039: the teams whose reviewers disagree; absent before allocation. */
  disagreements?: string[];
  /** D-042: the teams whose grade the professor overrode, with the computed grade; absent before allocation. */
  overridden?: { teamId: string; computedGrade: number | null }[];
}

/** D-026: one line of the student's results list. */
export interface ResultSummary {
  assignmentId: string;
  title: string;
  className: string;
  teamName: string;
  reviewDeadline: string;
  available: boolean;
  grade: number | null;
}

/** D-026: every step of a team's grade; reviewers only as numbers. */
export interface Results {
  assignmentId: string;
  title: string;
  teamName: string;
  reviewDeadline: string;
  provisional: boolean;
  disputeDeadline: string;
  canDispute: boolean;
  /** D-042: the grade that counts, the professor's override when active. */
  grade: number | null;
  computedGrade: number | null;
  override: GradeOverride | null;
  overrides: GradeOverrideEntry[];
  /** D-041: only on the student's own results, after the dispute deadline, when the weight is above 0. */
  finalGrade?: { weight: number; projectGrade: number; reviewerGrade: number | null; grade: number } | null;
  reviewers: { number: number; weight: number; excluded: Exclusion | null }[];
  criteria: {
    position: number;
    title: string;
    weight: number;
    lowest: number;
    highest: number;
    mean: number | null;
    scaled: number | null;
    levels: { number: number; score: number; descriptor: string; feedback: string; dispute: DisputeHistory | null }[];
  }[];
}

/** D-028: the professor's view adds the feedback rating of each review; their calibration is not rateable. */
export interface TeamResults extends Omit<Results, 'reviewers'> {
  canRate: boolean;
  reviewers: { number: number; weight: number; excluded: Exclusion | null; rating: number | null; rateable: boolean }[];
}

/** D-042: the professor's active override of a team's grade; never who set it, always the professor. */
export interface GradeOverride {
  grade: number;
  reason: string;
  at: string;
}

/** D-042: one row of the override history; a null grade is a cancellation. */
export interface GradeOverrideEntry {
  grade: number | null;
  reason: string;
  at: string;
}

/** D-039: the professor's exclusion of a review, as its team sees it; never who wrote the review. */
export interface Exclusion {
  reason: string;
  at: string;
}

export type DisputeStatus = 'OPEN' | 'UPHELD' | 'REJECTED';

/** D-027: a dispute as its team sees it; never who filed it. */
export interface DisputeHistory {
  status: DisputeStatus;
  argument: string;
  createdAt: string;
  decision: string | null;
  decidedAt: string | null;
  newScore: number | null;
  newDescriptor: string | null;
}

/** D-027: a dispute as the professor sees it; never who filed it or who reviewed. */
export interface Dispute {
  id: string;
  teamName: string;
  reviewer: number;
  criterion: { position: number; title: string; levels: { id: string; score: number; descriptor: string }[] };
  level: { score: number; descriptor: string };
  feedback: string;
  argument: string;
  status: DisputeStatus;
  createdAt: string;
  decision: string | null;
  decidedAt: string | null;
  newLevel: { score: number; descriptor: string } | null;
}

export interface ClassSummary {
  id: string;
  name: string;
  teamCount: number;
  assignmentCount: number;
}

export interface Team {
  id: string;
  name: string;
  memberNames: string;
  joinCode: string;
  joinedCount: number;
}

export interface ClassDetail {
  id: string;
  name: string;
  assignmentCount: number;
  teams: Team[];
}

export interface Professor {
  id: string;
  fullName: string;
  email: string;
  draftCount: number;
  activeCount: number;
}

export interface SendRubricInput extends Deadlines {
  classId: string;
  title: string;
  k: number;
  appliesTo: Scope;
  teamIds: string[];
}

/** D-029: the download address of an assignment's note.csv or evaluatori.csv. */
export function exportUrl(assignmentId: string, file: 'note' | 'evaluatori'): string {
  return `/api/assignments/${assignmentId}/export/${file}.csv`;
}

/** The network error in the interface's language (D-037). */
const networkError = () => messages().common.networkError;

/** D-037: every request names the interface's language, and the server answers in it. */
async function call(path: string, init?: RequestInit): Promise<Response> {
  const headers = new Headers(init?.headers);
  headers.set('Accept-Language', currentLang());
  try {
    return await fetch(`/api${path}`, { ...init, headers });
  } catch {
    throw new Error(networkError());
  }
}

/** An error from the API, with its HTTP status so a page can react to it (403: unconfirmed). */
export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

/** The server's message, in the request's language, when there is one, as an error to throw. */
async function failure(response: Response): Promise<ApiError> {
  const body = await response.json().catch(() => null);
  const message = Array.isArray(body?.message) ? body.message[0] : body?.message;
  return new ApiError(typeof message === 'string' ? message : networkError(), response.status);
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const response = await call(path, {
    method,
    headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!response.ok) {
    throw await failure(response);
  }
  return response.status === 204 ? (undefined as T) : response.json();
}

/** Returns the signed-in user, or null when there is no session. */
export async function fetchCurrentUser(): Promise<User | null> {
  const response = await call('/auth/me');
  if (response.status === 401) {
    return null;
  }
  if (!response.ok) {
    throw new Error(networkError());
  }
  return response.json();
}

export async function login(email: string, password: string): Promise<User> {
  const response = await call('/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  if (!response.ok) {
    throw await failure(response);
  }
  return response.json();
}

export async function logout(): Promise<void> {
  const response = await call('/auth/logout', { method: 'POST' });
  if (!response.ok && response.status !== 401) {
    throw new Error(networkError());
  }
}

/** Uploads a team's link, description and file (D-016); multipart, so not through request(). */
/** D-032: without a file, a replacement keeps the file already submitted. */
export async function submitProject(assignmentId: string, link: string, description: string, file: File | null): Promise<MyAssignment> {
  const form = new FormData();
  form.append('link', link);
  form.append('description', description);
  if (file) {
    form.append('file', file);
  }
  const response = await call(`/my/assignments/${assignmentId}/submission`, { method: 'PUT', body: form });
  if (!response.ok) {
    throw await failure(response);
  }
  return response.json();
}

export const account = {
  register: (email: string, password: string, joinCode?: string) =>
    request<{ message: string }>('POST', '/auth/register', { email, password, joinCode }),
  verify: (token: string) => request<{ message: string; assignmentTitle: string | null }>('POST', '/auth/verify', { token }),
  resendVerification: (email: string) => request<{ message: string }>('POST', '/auth/resend-verification', { email }),
  forgotPassword: (email: string) => request<{ message: string }>('POST', '/auth/forgot-password', { email }),
  resetPassword: (token: string, password: string) =>
    request<{ message: string }>('POST', '/auth/reset-password', { token, password }),
  joinInfo: (code: string) => request<{ assignmentTitle: string; className: string }>('GET', `/join/${code}`),
  join: (code: string) => request<{ assignmentTitle: string }>('POST', `/join/${code}`),
};

export const api = {
  myAssignments: () => request<MyAssignment[]>('GET', '/my/assignments'),
  myReviews: () => request<MyReviewAssignment[]>('GET', '/my/reviews'),
  withdraw: (assignmentId: string) => request<{ withdrawn: true }>('POST', `/my/assignments/${assignmentId}/withdraw`),
  review: (id: string) => request<MyReview>('GET', `/my/reviews/${id}`),
  sendReview: (id: string, scores: ScoreInput[]) => request<MyReview>('POST', `/my/reviews/${id}`, { scores }),
  notifications: () => request<{ unread: number; notifications: AppNotification[] }>('GET', '/my/notifications'),
  markNotificationsRead: () => request<void>('POST', '/my/notifications/read'),
  drafts: () => request<RubricSummary[]>('GET', '/rubrics'),
  rubric: (id: string) => request<Rubric>('GET', `/rubrics/${id}`),
  createRubric: (title: string, criteria: CriterionInput[]) => request<Rubric>('POST', '/rubrics', { title, criteria }),
  saveRubric: (id: string, title: string, criteria: CriterionInput[]) =>
    request<Rubric>('PUT', `/rubrics/${id}`, { title, criteria }),
  deleteRubric: (id: string) => request<void>('DELETE', `/rubrics/${id}`),
  copyRubric: (id: string) => request<Rubric>('POST', `/rubrics/${id}/copy`),
  archiveRubric: (id: string) => request<Rubric>('POST', `/rubrics/${id}/archive`),
  sendRubric: (id: string, input: SendRubricInput) => request<AssignmentDetail>('POST', `/rubrics/${id}/send`, input),

  assignments: (archived: boolean) => request<AssignmentSummary[]>('GET', `/assignments${archived ? '?archived=true' : ''}`),
  assignment: (id: string) => request<AssignmentDetail>('GET', `/assignments/${id}`),
  updateAssignment: (id: string, changes: Partial<Deadlines> & { reviewerWeight?: number }) =>
    request<AssignmentDetail>('PATCH', `/assignments/${id}`, changes),
  grades: (id: string) => request<Grades>('GET', `/assignments/${id}/grades`),
  teamResults: (id: string, teamId: string) => request<TeamResults>('GET', `/assignments/${id}/teams/${teamId}/results`),
  rateReview: (id: string, teamId: string, number: number, rating: number) =>
    request<TeamResults>('PUT', `/assignments/${id}/teams/${teamId}/reviews/${number}/rating`, { rating }),
  excludeReview: (id: string, teamId: string, number: number, reason: string) =>
    request<TeamResults>('POST', `/assignments/${id}/teams/${teamId}/reviews/${number}/exclusion`, { reason }),
  /** D-042: `grade` null cancels the override; text the field could not read is sent as typed, for the server's message. */
  overrideGrade: (id: string, teamId: string, grade: number | string | null, reason: string) =>
    request<TeamResults>('POST', `/assignments/${id}/teams/${teamId}/grade-overrides`, { grade, reason }),
  myResults: () => request<ResultSummary[]>('GET', '/my/results'),
  myResult: (id: string) => request<Results>('GET', `/my/results/${id}`),
  fileDispute: (id: string, reviewer: number, criterion: number, argument: string) =>
    request<Results>('POST', `/my/results/${id}/disputes`, { reviewer, criterion, argument }),
  disputes: (id: string) => request<Dispute[]>('GET', `/assignments/${id}/disputes`),
  decideDispute: (id: string, disputeId: string, upheld: boolean, levelId: string | null, decision: string) =>
    request<Dispute>('POST', `/assignments/${id}/disputes/${disputeId}/decision`, {
      upheld,
      ...(upheld && levelId ? { levelId } : {}),
      decision,
    }),
  calibration: (id: string, submissionId: string) =>
    request<Calibration>('GET', `/assignments/${id}/submissions/${submissionId}/calibration`),
  sendCalibration: (id: string, submissionId: string, scores: ScoreInput[]) =>
    request<Calibration>('POST', `/assignments/${id}/submissions/${submissionId}/calibration`, { scores }),

  classes: () => request<ClassSummary[]>('GET', '/classes'),
  klass: (id: string) => request<ClassDetail>('GET', `/classes/${id}`),
  createClass: (name: string) => request<ClassDetail>('POST', '/classes', { name }),
  renameClass: (id: string, name: string) => request<ClassDetail>('PATCH', `/classes/${id}`, { name }),
  deleteClass: (id: string) => request<void>('DELETE', `/classes/${id}`),
  addTeam: (classId: string, name: string, memberNames: string) =>
    request<Team>('POST', `/classes/${classId}/teams`, { name, memberNames }),
  updateTeam: (id: string, name: string, memberNames: string) =>
    request<Team>('PATCH', `/teams/${id}`, { name, memberNames }),
  deleteTeam: (id: string) => request<void>('DELETE', `/teams/${id}`),
  newTeamCode: (id: string) => request<Team>('POST', `/teams/${id}/code`),
  joinTeam: (code: string) => request<{ className: string; teamName: string }>('POST', '/teams/join', { code }),

  professors: () => request<Professor[]>('GET', '/admin/professors'),
  addProfessor: (email: string, fullName: string) => request<User>('POST', '/admin/professors', { email, fullName }),
  deleteProfessor: (id: string) => request<void>('DELETE', `/admin/professors/${id}`),
  professorRubrics: (id: string) => request<RubricSummary[]>('GET', `/admin/professors/${id}/rubrics`),
  adminRubric: (id: string) => request<Rubric>('GET', `/admin/rubrics/${id}`),
  users: () => request<{ staff: User[]; studentCount: number }>('GET', '/users'),
  addAdmin: (email: string, fullName: string) => request<User>('POST', '/admin/admins', { email, fullName }),
};
