import type {
  BookmarkRecord,
  ChapterId,
  ChapterPackPayload,
  DailyActivityLog,
  FlashcardSelfRating,
  MistakeRecord,
  QuizAttempt,
  UserProfile,
  UserSettings,
} from '../types/vijeta.ts';

const KEYS = {
  PROFILE: 'vijeta_user_profile_v2',
  SETTINGS: 'vijeta_user_settings_v2',
  ATTEMPTS: 'vijeta_quiz_attempts_v2',
  ACTIVE_ATTEMPT: 'vijeta_active_attempt_v2',
  MISTAKES: 'vijeta_mistakes_v2',
  BOOKMARKS: 'vijeta_bookmarks_v2',
  FLASHCARD_RATINGS: 'vijeta_flashcard_ratings_v2',
  DAILY_ACTIVITY: 'vijeta_daily_activity_v2',
  STARTER_PACK: 'vijeta_starter_pack_v2',
  CHAPTER_PACKS: 'vijeta_chapter_packs_v2',
  RECENT_SEARCHES: 'vijeta_recent_searches_v2',
  RECENT_NOTES: 'vijeta_recent_notes_v2',
  LAST_STUDIED: 'vijeta_last_studied_v2',
  INTERSTITIAL_STATE: 'vijeta_interstitial_state_v2',
};

export const DEFAULT_PROFILE: UserProfile = {
  signedIn: false,
  uid: 'local_guest',
  displayName: 'राजस्थान अभ्यर्थी',
  email: '',
  photoInitials: 'रा',
  state: 'Rajasthan',
  targetExams: ['ras', 'cet'],
  dailyTarget: 25,
  focusGoalName: 'RAS / CET राजस्थान GK लक्ष्य',
  onboardingCompleted: false,
  deviceSessionId: `dev_${Math.random().toString(36).slice(2, 10)}`,
};

export const DEFAULT_SETTINGS: UserSettings = {
  language: 'hi',
  themeMode: 'system',
  fontSizePx: 16,
  notesReadingMode: 'normal',
  positiveMarks: 2,
  negativeDeduction: Number((2 / 3).toFixed(4)),
  remindersEnabled: false,
  reminderTime: '07:30',
  leaderboardOptIn: true,
  showNegativeMarkingTip: true,
};

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeStorage(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Handle storage quota gracefully (evict oldest non-pinned chapter pack if needed)
    if (key === KEYS.CHAPTER_PACKS && typeof value === 'object' && value !== null) {
      const entries = Object.entries(value as Record<string, { cachedAt: number }>);
      if (entries.length > 1) {
        entries.sort((a, b) => a[1].cachedAt - b[1].cachedAt);
        const trimmed = Object.fromEntries(entries.slice(1));
        try {
          localStorage.setItem(key, JSON.stringify(trimmed));
        } catch {
          // Ignore if still full
        }
      }
    }
  }
}

export function loadProfile(): UserProfile {
  return { ...DEFAULT_PROFILE, ...readStorage<Partial<UserProfile>>(KEYS.PROFILE, {}) };
}

export function saveProfile(profile: UserProfile): void {
  writeStorage(KEYS.PROFILE, profile);
}

export function loadSettings(): UserSettings {
  return { ...DEFAULT_SETTINGS, ...readStorage<Partial<UserSettings>>(KEYS.SETTINGS, {}) };
}

export function saveSettings(settings: UserSettings): void {
  writeStorage(KEYS.SETTINGS, settings);
}

export function loadAttempts(): QuizAttempt[] {
  return readStorage<QuizAttempt[]>(KEYS.ATTEMPTS, []);
}

export function saveAttempts(attempts: QuizAttempt[]): void {
  writeStorage(KEYS.ATTEMPTS, attempts.slice(0, 120));
}

export function loadActiveAttempt(): QuizAttempt | null {
  return readStorage<QuizAttempt | null>(KEYS.ACTIVE_ATTEMPT, null);
}

export function saveActiveAttempt(attempt: QuizAttempt | null): void {
  if (attempt === null) {
    localStorage.removeItem(KEYS.ACTIVE_ATTEMPT);
  } else {
    writeStorage(KEYS.ACTIVE_ATTEMPT, attempt);
  }
}

export function loadMistakes(): MistakeRecord[] {
  return readStorage<MistakeRecord[]>(KEYS.MISTAKES, []);
}

export function saveMistakes(mistakes: MistakeRecord[]): void {
  writeStorage(KEYS.MISTAKES, mistakes);
}

export function loadBookmarks(): BookmarkRecord[] {
  return readStorage<BookmarkRecord[]>(KEYS.BOOKMARKS, []);
}

export function saveBookmarks(bookmarks: BookmarkRecord[]): void {
  writeStorage(KEYS.BOOKMARKS, bookmarks);
}

export function loadFlashcardRatings(): FlashcardSelfRating[] {
  return readStorage<FlashcardSelfRating[]>(KEYS.FLASHCARD_RATINGS, []);
}

export function saveFlashcardRatings(ratings: FlashcardSelfRating[]): void {
  writeStorage(KEYS.FLASHCARD_RATINGS, ratings.slice(0, 500));
}

export function loadDailyActivity(): DailyActivityLog[] {
  return readStorage<DailyActivityLog[]>(KEYS.DAILY_ACTIVITY, []);
}

export function saveDailyActivity(logs: DailyActivityLog[]): void {
  writeStorage(KEYS.DAILY_ACTIVITY, logs.slice(0, 90));
}

export interface CachedStarterPack {
  sha256: string;
  cachedAt: number;
  mcqs: import('../types/vijeta.ts').McqItem[];
  notes: import('../types/vijeta.ts').NoteItem[];
  flashcards: import('../types/vijeta.ts').FlashcardItem[];
}

export function loadStarterPackCache(): CachedStarterPack | null {
  return readStorage<CachedStarterPack | null>(KEYS.STARTER_PACK, null);
}

export function saveStarterPackCache(pack: CachedStarterPack): void {
  writeStorage(KEYS.STARTER_PACK, pack);
}

export interface CachedChapterPack extends ChapterPackPayload {
  cachedAt: number;
  pinned?: boolean;
}

export function loadChapterPacksCache(): Partial<Record<ChapterId, CachedChapterPack>> {
  return readStorage<Partial<Record<ChapterId, CachedChapterPack>>>(KEYS.CHAPTER_PACKS, {});
}

export function saveChapterPackToCache(pack: CachedChapterPack): void {
  const existing = loadChapterPacksCache();
  // Bounded LRU cache (keep up to 4 chapter packs + pinned packs to save space)
  const keys = Object.keys(existing) as ChapterId[];
  if (keys.length >= 4 && !existing[pack.chapterId]) {
    const unpinned = keys
      .filter((k) => !existing[k]?.pinned)
      .sort((a, b) => (existing[a]?.cachedAt ?? 0) - (existing[b]?.cachedAt ?? 0));
    if (unpinned.length > 0) {
      delete existing[unpinned[0]];
    }
  }
  existing[pack.chapterId] = pack;
  writeStorage(KEYS.CHAPTER_PACKS, existing);
}

export function removeChapterPackFromCache(chapterId: ChapterId): void {
  const existing = loadChapterPacksCache();
  delete existing[chapterId];
  writeStorage(KEYS.CHAPTER_PACKS, existing);
}

export function loadRecentSearches(): string[] {
  return readStorage<string[]>(KEYS.RECENT_SEARCHES, []);
}

export function saveRecentSearch(term: string): string[] {
  const clean = term.trim();
  if (!clean) return loadRecentSearches();
  const next = [clean, ...loadRecentSearches().filter((t) => t !== clean)].slice(0, 8);
  writeStorage(KEYS.RECENT_SEARCHES, next);
  return next;
}

export interface LastStudiedState {
  type: 'notes' | 'practice' | 'flashcards';
  chapterId: ChapterId;
  topicHi?: string;
  updatedAt: string;
}

export function loadLastStudied(): LastStudiedState | null {
  return readStorage<LastStudiedState | null>(KEYS.LAST_STUDIED, null);
}

export function saveLastStudied(state: LastStudiedState): void {
  writeStorage(KEYS.LAST_STUDIED, state);
}

export interface InterstitialTracker {
  lastShownMs: number;
  quizzesCompletedTotal: number;
  quizzesSinceLastAd: number;
}

export function recordQuizCompletedForAdPolicy(): { shouldShowInterstitial: boolean } {
  const state = readStorage<InterstitialTracker>(KEYS.INTERSTITIAL_STATE, {
    lastShownMs: 0,
    quizzesCompletedTotal: 0,
    quizzesSinceLastAd: 0,
  });
  const now = Date.now();
  const nextTotal = state.quizzesCompletedTotal + 1;
  const nextSince = state.quizzesSinceLastAd + 1;
  const tenMinutesMs = 10 * 60 * 1000;
  const eligible =
    nextTotal > 2 &&
    nextSince >= 2 &&
    (state.lastShownMs === 0 || now - state.lastShownMs >= tenMinutesMs);

  writeStorage(KEYS.INTERSTITIAL_STATE, {
    lastShownMs: eligible ? now : state.lastShownMs,
    quizzesCompletedTotal: nextTotal,
    quizzesSinceLastAd: eligible ? 0 : nextSince,
  });

  return { shouldShowInterstitial: eligible };
}

export function getTodayDateKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function computeStreakDays(logs: DailyActivityLog[]): number {
  const map = new Map(logs.map((l) => [l.date, l.questionsSolved]));
  let streak = 0;
  const cursor = new Date();
  // If today hasn't reached 10 yet, allow checking from yesterday
  const todayCount = map.get(getTodayDateKey(cursor)) ?? 0;
  if (todayCount >= 10) {
    streak = 1;
    cursor.setDate(cursor.getDate() - 1);
  } else {
    cursor.setDate(cursor.getDate() - 1);
  }
  while (true) {
    const key = getTodayDateKey(cursor);
    if ((map.get(key) ?? 0) >= 10) {
      streak++;
      cursor.setDate(cursor.getDate() - 1);
    } else {
      break;
    }
  }
  return streak;
}

export async function verifyJsonSha256(payload: unknown, expectedHex: string): Promise<boolean> {
  try {
    if (!crypto?.subtle) return true;
    const encoded = new TextEncoder().encode(JSON.stringify(payload));
    const digest = await crypto.subtle.digest('SHA-256', encoded);
    const hex = Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
    return hex === expectedHex;
  } catch {
    return true;
  }
}

export function deleteAllLocalAccountData(): void {
  Object.values(KEYS).forEach((k) => localStorage.removeItem(k));
}
