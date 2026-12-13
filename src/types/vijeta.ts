export type Language = 'hi' | 'en';
export type ThemeMode = 'system' | 'light' | 'dark';
export type NotesReadingMode = 'normal' | 'comfortable';
export type DifficultyLevel = 'easy' | 'medium' | 'hard';
export type AdminRole = 'SUPER_ADMIN' | 'CONTENT_ADMIN' | 'REVIEWER';

export type ChapterId =
  | 'itihas'
  | 'bhugol'
  | 'kala_sanskriti'
  | 'rajvyavastha'
  | 'arthvyavastha'
  | 'samanya_gyan';

export type TargetExamId =
  | 'ras'
  | 'cet'
  | 'patwar'
  | 'reet'
  | 'grade3'
  | 'police'
  | 'first_grade';

export interface ChapterMeta {
  id: ChapterId;
  order: number;
  titleHi: string;
  titleEn: string;
  shortHi: string;
  shortEn: string;
  subtitleHi: string;
  subtitleEn: string;
}

export interface TargetExamOption {
  id: TargetExamId;
  labelHi: string;
  labelEn: string;
  chapterWeights: Record<ChapterId, number>;
}

export interface MarkingSchemeSnapshot {
  schemeId: string;
  positiveMarks: number;
  negativeDeduction: number;
  unattemptedMarks: number;
}

export interface McqItem {
  id: string;
  chapterId: ChapterId;
  topicHi: string;
  topicEn: string;
  questionHi: string;
  questionEn: string;
  optionsHi: [string, string, string, string];
  optionsEn: [string, string, string, string];
  correctIndex: number; // 0..3
  explanationHi: string;
  explanationEn: string;
  importantFactHi: string;
  difficulty: DifficultyLevel;
  examRelevance: string[];
  pyqFrequencyWeight: number; // 1..5
  version: number;
  updatedAt: string;
}

export interface NoteItem {
  id: string;
  chapterId: ChapterId;
  topicHi: string;
  topicEn: string;
  titleHi: string;
  titleEn: string;
  contentHi: string;
  contentEn: string;
  format: 'revision' | 'oneliner' | 'timeline' | 'comparison';
  updatedAt: string;
}

export interface FlashcardItem {
  id: string;
  chapterId: ChapterId;
  topicHi: string;
  frontHi: string;
  backHi: string;
  frontEn: string;
  backEn: string;
  updatedAt: string;
}

export interface AnnouncementItem {
  id: string;
  titleHi: string;
  titleEn: string;
  bodyHi: string;
  bodyEn: string;
  publishedAt: string;
}

export interface ChapterPackSummary {
  chapterId: ChapterId;
  titleHi: string;
  titleEn: string;
  version: number;
  sha256: string;
  notesCount: number;
  flashcardsCount: number;
  mcqsCount: number;
  topics: string[];
  updatedAt: string;
}

export interface ContentManifest {
  manifestVersion: number;
  generatedAt: string;
  chapters: ChapterPackSummary[];
  announcements: AnnouncementItem[];
}

export interface ChapterPackPayload {
  chapterId: ChapterId;
  version: number;
  sha256: string;
  notes: NoteItem[];
  flashcards: FlashcardItem[];
  mcqs: McqItem[];
  updatedAt: string;
}

export type QuizMode = 'daily' | 'topic' | 'mock' | 'custom' | 'mistakes' | 'bookmarks';

// 0..3 = Option A..D, 4 = Option E (Not Attempted), null = Unanswered
export type AnswerValue = 0 | 1 | 2 | 3 | 4 | null;

export interface QuizAttempt {
  id: string;
  mode: QuizMode;
  titleHi: string;
  titleEn: string;
  chapterId: ChapterId | 'mixed';
  topicHi: string;
  questionIds: string[];
  questionVersions: Record<string, number>;
  answers: Record<string, AnswerValue>;
  markedIds: string[];
  visitedIds: string[];
  currentIndex: number;
  durationSeconds: number;
  remainingSeconds: number;
  paused: boolean;
  status: 'IN_PROGRESS' | 'COMPLETED';
  markingSnapshot: MarkingSchemeSnapshot;
  score: number;
  maxScore: number;
  positiveEarned: number;
  negativeDeducted: number;
  marksProtectedByE: number;
  correctCount: number;
  incorrectCount: number;
  optionECount: number;
  unansweredCount: number;
  timeConsumedSeconds: number;
  createdAt: string;
  completedAt: string | null;
  percentile: number | null;
  cohortSize: number;
  syncStatus: 'PENDING' | 'SYNCED';
}

export interface MistakeRecord {
  mcqId: string;
  chapterId: ChapterId;
  topicHi: string;
  wrongCount: number;
  resolved: boolean;
  lastWrongAt: string;
  resolvedAt: string | null;
}

export interface BookmarkRecord {
  mcqId: string;
  chapterId: ChapterId;
  topicHi: string;
  previewHi: string;
  createdAt: string;
}

export interface FlashcardSelfRating {
  cardId: string;
  chapterId: ChapterId;
  rating: 'easy' | 'medium' | 'hard';
  ratedAt: string;
}

export interface DailyActivityLog {
  date: string; // YYYY-MM-DD
  questionsSolved: number;
  correctCount: number;
  flashcardsReviewed: number;
  minutesSpent: number;
}

export interface UserProfile {
  signedIn: boolean;
  uid: string;
  displayName: string;
  email: string;
  photoInitials: string;
  state: string;
  targetExams: TargetExamId[];
  dailyTarget: 15 | 25 | 50 | 100;
  focusGoalName: string;
  onboardingCompleted: boolean;
  deviceSessionId: string;
}

export interface UserSettings {
  language: Language;
  themeMode: ThemeMode;
  fontSizePx: number;
  notesReadingMode: NotesReadingMode;
  positiveMarks: number;
  negativeDeduction: number;
  remindersEnabled: boolean;
  reminderTime: string;
  leaderboardOptIn: boolean;
  showNegativeMarkingTip: boolean;
}

export interface LeaderboardEntry {
  rank: number;
  displayName: string;
  photoInitials: string;
  accuracy: number;
  totalSolved: number;
  isCurrentUser: boolean;
}

export interface StagingCitation {
  title: string;
  url: string;
}

export interface AdminStagingItem {
  id: string;
  itemType: 'MCQ' | 'FLASHCARD';
  status: 'PENDING_REVIEW' | 'APPROVED' | 'REJECTED';
  chapterId: ChapterId;
  topicHi: string;
  topicEn: string;
  questionHi?: string;
  questionEn?: string;
  optionsHi?: [string, string, string, string];
  optionsEn?: [string, string, string, string];
  correctIndex?: number;
  explanationHi?: string;
  explanationEn?: string;
  importantFactHi?: string;
  frontHi?: string;
  backHi?: string;
  frontEn?: string;
  backEn?: string;
  difficulty: DifficultyLevel;
  examRelevance: string[];
  sourceBook: string;
  webAdditionNote: string;
  citations: StagingCitation[];
  duplicateWarning: string | null;
  similarityScore: number;
  uncertain: boolean;
  createdAt: string;
  reviewedBy: string | null;
  reviewedAt: string | null;
}

export interface PyqPatternBlueprint {
  id: string;
  examName: string;
  analyzedAt: string;
  totalQuestionsAnalyzed: number;
  topicDistribution: Array<{ topic: string; percentage: number }>;
  formatMix: Array<{ format: string; percentage: number }>;
  difficultyMix: { easy: number; medium: number; hard: number };
  recurringConcepts: string[];
  generationGuidance: string;
}

export interface QuestionReport {
  id: string;
  mcqId: string;
  mcqVersion: number;
  chapterId: ChapterId;
  category: 'WRONG_ANSWER' | 'WRONG_EXPLANATION' | 'OUTDATED' | 'LANGUAGE_ISSUE' | 'OTHER';
  note: string;
  status: 'PENDING' | 'RESOLVED' | 'DISMISSED';
  createdAt: string;
  resolvedAt: string | null;
  resolvedBy: string | null;
  resolutionNote: string | null;
}

export interface AuditLogEntry {
  id: string;
  actorRole: AdminRole;
  action: string;
  targetId: string;
  summary: string;
  createdAt: string;
}
