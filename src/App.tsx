import React, { Component, type ErrorInfo, type ReactNode, useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Bookmark,
  HelpCircle,
  Home,
  Layers,
  Menu,
  Search,
  Settings,
  Share2,
  Shield,
  Target,
  TrendingUp,
  WifiOff,
  X,
} from 'lucide-react';
import { CHAPTER_MAP, getBlendedChapterWeights } from './constants/taxonomy.ts';
import type {
  AnnouncementItem,
  BookmarkRecord,
  ChapterId,
  ChapterPackPayload,
  ChapterPackSummary,
  ContentManifest,
  DailyActivityLog,
  DifficultyLevel,
  FlashcardItem,
  FlashcardSelfRating,
  Language,
  LeaderboardEntry,
  McqItem,
  MistakeRecord,
  NoteItem,
  QuizAttempt,
  QuizMode,
  UserProfile,
  UserSettings,
} from './types/vijeta.ts';
import {
  DEFAULT_PROFILE,
  DEFAULT_SETTINGS,
  deleteAllLocalAccountData,
  getTodayDateKey,
  loadActiveAttempt,
  loadAttempts,
  loadBookmarks,
  loadChapterPacksCache,
  loadDailyActivity,
  loadFlashcardRatings,
  loadLastStudied,
  loadMistakes,
  loadProfile,
  loadRecentSearches,
  loadSettings,
  loadStarterPackCache,
  recordQuizCompletedForAdPolicy,
  removeChapterPackFromCache,
  saveActiveAttempt,
  saveAttempts,
  saveBookmarks,
  saveChapterPackToCache,
  saveDailyActivity,
  saveFlashcardRatings,
  saveLastStudied,
  saveMistakes,
  saveProfile,
  saveRecentSearch,
  saveSettings,
  saveStarterPackCache,
  verifyJsonSha256,
  type CachedChapterPack,
  type CachedStarterPack,
  type LastStudiedState,
} from './utils/storage.ts';
import { OnboardingFlow } from './components/OnboardingFlow.tsx';
import { HomeDashboard } from './components/HomeDashboard.tsx';
import { PracticeHub } from './components/PracticeHub.tsx';
import { QuizEngine } from './components/QuizEngine.tsx';
import { ResultReviewView } from './components/ResultReviewView.tsx';
import { NotesView } from './components/NotesView.tsx';
import { FlashcardsView } from './components/FlashcardsView.tsx';
import { BookmarksView, MistakeBookView } from './components/MistakeAndBookmarkViews.tsx';
import {
  ProgressDashboardView,
  ReferVijetaView,
  SettingsView,
} from './components/ProgressAndSettingsViews.tsx';
import { GlobalSearchModal } from './components/GlobalSearchModal.tsx';
import { HelpSupportView } from './components/HelpSupportView.tsx';
import { AdminStudioView } from './components/AdminStudioView.tsx';

type AppView =
  | 'home'
  | 'practice'
  | 'quiz'
  | 'result'
  | 'notes'
  | 'flashcards'
  | 'mistakes'
  | 'bookmarks'
  | 'progress'
  | 'refer'
  | 'settings'
  | 'help'
  | 'admin';

class ErrorBoundary extends Component<
  { children: ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error.message };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('VIJETA UI Boundary:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6 dark:bg-slate-950">
          <div className="max-w-md rounded-2xl border border-slate-200 bg-white p-6 text-center dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              कुछ तकनीकी त्रुटि हुई / Unexpected Error
            </h2>
            <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-4 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white"
            >
              पुनः लोड करें / Reload
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function scoreAttemptLocally(attempt: QuizAttempt, mcqs: McqItem[]): QuizAttempt {
  const mcqMap = new Map(mcqs.map((m) => [m.id, m]));
  let correctCount = 0;
  let incorrectCount = 0;
  let optionECount = 0;
  let unansweredCount = 0;

  for (const qId of attempt.questionIds) {
    const mcq = mcqMap.get(qId);
    const ans = attempt.answers[qId];
    if (ans === 4) {
      optionECount++;
    } else if (ans === null || ans === undefined) {
      unansweredCount++;
    } else if (mcq && ans === mcq.correctIndex) {
      correctCount++;
    } else {
      incorrectCount++;
    }
  }

  const pos = attempt.markingSnapshot.positiveMarks;
  const neg = attempt.markingSnapshot.negativeDeduction;
  const positiveEarned = Number((correctCount * pos).toFixed(4));
  const negativeDeducted = Number((incorrectCount * neg).toFixed(4));
  const score = Number((positiveEarned - negativeDeducted).toFixed(2));
  const maxScore = Number((attempt.questionIds.length * pos).toFixed(2));
  const marksProtectedByE = Number((optionECount * neg).toFixed(2));

  return {
    ...attempt,
    status: 'COMPLETED',
    score,
    maxScore,
    positiveEarned,
    negativeDeducted,
    marksProtectedByE,
    correctCount,
    incorrectCount,
    optionECount,
    unansweredCount,
    completedAt: new Date().toISOString(),
    percentile: null,
    cohortSize: 1,
    syncStatus: 'PENDING',
  };
}

function VijetaAppShell() {
  const [profile, setProfile] = useState<UserProfile>(() => loadProfile());
  const [settings, setSettings] = useState<UserSettings>(() => loadSettings());
  const [attempts, setAttempts] = useState<QuizAttempt[]>(() => loadAttempts());
  const [activeAttempt, setActiveAttempt] = useState<QuizAttempt | null>(() => loadActiveAttempt());
  const [mistakes, setMistakes] = useState<MistakeRecord[]>(() => loadMistakes());
  const [bookmarks, setBookmarks] = useState<BookmarkRecord[]>(() => loadBookmarks());
  const [flashcardRatings, setFlashcardRatings] = useState<FlashcardSelfRating[]>(() =>
    loadFlashcardRatings()
  );
  const [dailyActivity, setDailyActivity] = useState<DailyActivityLog[]>(() => loadDailyActivity());
  const [starterPack, setStarterPack] = useState<CachedStarterPack | null>(() =>
    loadStarterPackCache()
  );
  const [cachedPacks, setCachedPacks] = useState<Partial<Record<ChapterId, CachedChapterPack>>>(() =>
    loadChapterPacksCache()
  );
  const [recentSearches, setRecentSearches] = useState<string[]>(() => loadRecentSearches());
  const [lastStudied, setLastStudied] = useState<LastStudiedState | null>(() => loadLastStudied());

  const [manifestChapters, setManifestChapters] = useState<ChapterPackSummary[]>([]);
  const [announcements, setAnnouncements] = useState<AnnouncementItem[]>([]);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);

  const [view, setView] = useState<AppView>(() => (loadActiveAttempt() ? 'home' : 'home'));
  const [reviewAttempt, setReviewAttempt] = useState<QuizAttempt | null>(null);
  const [lastLaunchConfig, setLastLaunchConfig] = useState<{
    mode: QuizMode;
    chapterId: ChapterId | 'mixed';
    topicHi: string;
    difficulty: DifficultyLevel | 'all';
    count: number;
    durationMinutes: number;
  } | null>(null);

  const [downloadingChapter, setDownloadingChapter] = useState<ChapterId | null>(null);
  const [isOffline, setIsOffline] = useState<boolean>(() => !navigator.onLine);
  const [searchOpen, setSearchOpen] = useState(false);
  const [moreDrawerOpen, setMoreDrawerOpen] = useState(false);
  const [interstitialOpen, setInterstitialOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const lang: Language = settings.language;

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 3200);
  }, []);

  // Theme management: System | Light | Dark (never forced dark)
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      const dark =
        settings.themeMode === 'dark' || (settings.themeMode === 'system' && mq.matches);
      document.documentElement.classList.toggle('dark', dark);
    };
    apply();
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, [settings.themeMode]);

  // Network listeners
  useEffect(() => {
    const onOnline = () => setIsOffline(false);
    const onOffline = () => setIsOffline(true);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  // Combined MCQ, Notes & Flashcards pool from starter + on-demand cached packs
  const mergedMcqs = useMemo<McqItem[]>(() => {
    const map = new Map<string, McqItem>();
    starterPack?.mcqs.forEach((m) => map.set(m.id, m));
    Object.values(cachedPacks).forEach((pack) => {
      pack?.mcqs.forEach((m) => map.set(m.id, m));
    });
    return Array.from(map.values());
  }, [starterPack, cachedPacks]);

  const mergedNotes = useMemo<NoteItem[]>(() => {
    const map = new Map<string, NoteItem>();
    starterPack?.notes.forEach((n) => map.set(n.id, n));
    Object.values(cachedPacks).forEach((pack) => {
      pack?.notes.forEach((n) => map.set(n.id, n));
    });
    return Array.from(map.values());
  }, [starterPack, cachedPacks]);

  const performRealSync = useCallback(
    async (onStage?: (stage: string, pct: number) => void) => {
      onStage?.(
        lang === 'hi' ? 'कंटेंट मैनिफेस्ट प्राप्त किया जा रहा है...' : 'Fetching content manifest...',
        35
      );
      const manifestRes = await fetch('/api/content/manifest');
      if (!manifestRes.ok) throw new Error('Manifest request failed.');
      const manifest = (await manifestRes.json()) as ContentManifest;
      setManifestChapters(manifest.chapters);
      setAnnouncements(manifest.announcements);

      onStage?.(
        lang === 'hi' ? 'स्टार्टर पैक डाउनलोड व सत्यापन...' : 'Downloading & verifying starter pack...',
        70
      );
      const starterRes = await fetch('/api/content/starter');
      if (!starterRes.ok) throw new Error('Starter pack download failed.');
      const starterData = (await starterRes.json()) as {
        mcqs: McqItem[];
        notes: NoteItem[];
        flashcards: FlashcardItem[];
        sha256: string;
      };

      const valid = await verifyJsonSha256(
        { mcqs: starterData.mcqs, notes: starterData.notes, flashcards: starterData.flashcards },
        starterData.sha256
      );
      if (!valid) {
        throw new Error('Starter pack SHA-256 checksum mismatch.');
      }

      const cached: CachedStarterPack = {
        sha256: starterData.sha256,
        cachedAt: Date.now(),
        mcqs: starterData.mcqs,
        notes: starterData.notes,
        flashcards: starterData.flashcards,
      };
      saveStarterPackCache(cached);
      setStarterPack(cached);
      onStage?.(lang === 'hi' ? 'तैयारी डैशबोर्ड तैयार है' : 'Workspace ready', 100);

      return {
        manifestVersion: manifest.manifestVersion,
        mcqsCount: starterData.mcqs.length,
        notesCount: starterData.notes.length,
        flashcardsCount: starterData.flashcards.length,
      };
    },
    [lang]
  );

  const refreshManifestAndLeaderboard = useCallback(async () => {
    if (isOffline) return;
    try {
      const [mRes, lRes] = await Promise.all([
        fetch('/api/content/manifest'),
        fetch(`/api/leaderboard?name=${encodeURIComponent(profile.displayName)}`),
      ]);
      if (mRes.ok) {
        const m = (await mRes.json()) as ContentManifest;
        setManifestChapters(m.chapters);
        setAnnouncements(m.announcements);
      }
      if (lRes.ok) {
        const l = (await lRes.json()) as { entries: LeaderboardEntry[] };
        setLeaderboard(l.entries);
      }
      // Also ensure starter pack is refreshed if empty
      if (!loadStarterPackCache()) {
        await performRealSync();
      }
    } catch {
      // Offline-safe silent fallback
    }
  }, [isOffline, profile.displayName, performRealSync]);

  useEffect(() => {
    if (profile.onboardingCompleted) {
      refreshManifestAndLeaderboard();
    }
  }, [profile.onboardingCompleted, refreshManifestAndLeaderboard]);

  const updateProfile = (next: UserProfile) => {
    setProfile(next);
    saveProfile(next);
  };

  const updateSettings = (next: UserSettings) => {
    setSettings(next);
    saveSettings(next);
  };

  const handleDownloadPack = async (chapterId: ChapterId) => {
    if (isOffline) {
      showToast(lang === 'hi' ? 'ऑफ़लाइन होने के कारण डाउनलोड उपलब्ध नहीं।' : 'Cannot download while offline.');
      return;
    }
    setDownloadingChapter(chapterId);
    try {
      const res = await fetch(`/api/content/pack/${chapterId}`);
      if (!res.ok) throw new Error('Failed to fetch chapter pack.');
      const payload = (await res.json()) as ChapterPackPayload;
      const valid = await verifyJsonSha256(
        { notes: payload.notes, flashcards: payload.flashcards, mcqs: payload.mcqs },
        payload.sha256
      );
      if (!valid) throw new Error('Checksum mismatch.');
      const cached: CachedChapterPack = {
        ...payload,
        cachedAt: Date.now(),
        pinned: true,
      };
      saveChapterPackToCache(cached);
      setCachedPacks(loadChapterPacksCache());
      showToast(
        lang === 'hi'
          ? `${CHAPTER_MAP[chapterId].shortHi} पैक ऑफ़लाइन कैश में सहेजा गया।`
          : `${CHAPTER_MAP[chapterId].shortEn} pack cached offline.`
      );
    } catch {
      showToast(lang === 'hi' ? 'अध्याय पैक डाउनलोड करने में त्रुटि।' : 'Failed to download chapter pack.');
    } finally {
      setDownloadingChapter(null);
    }
  };

  const handleRemovePack = (chapterId: ChapterId) => {
    removeChapterPackFromCache(chapterId);
    setCachedPacks(loadChapterPacksCache());
    showToast(
      lang === 'hi'
        ? `${CHAPTER_MAP[chapterId].shortHi} ऑफ़लाइन कैश हटाया गया।`
        : `${CHAPTER_MAP[chapterId].shortEn} cache cleared.`
    );
  };

  const handleLaunchQuiz = (config: {
    mode: QuizMode;
    chapterId: ChapterId | 'mixed';
    topicHi: string;
    difficulty: DifficultyLevel | 'all';
    count: number;
    durationMinutes: number;
    specificQuestionIds?: string[];
  }) => {
    let pool = [...mergedMcqs];
    if (config.specificQuestionIds && config.specificQuestionIds.length > 0) {
      const idSet = new Set(config.specificQuestionIds);
      pool = pool.filter((m) => idSet.has(m.id));
    } else {
      if (config.chapterId !== 'mixed') {
        pool = pool.filter((m) => m.chapterId === config.chapterId);
      }
      if (config.topicHi && !['दैनिक मिश्रित प्रश्नोत्तरी', 'राजस्थान GK फुल मॉक टेस्ट', 'कस्टम मिश्रित टेस्ट'].includes(config.topicHi) && config.chapterId !== 'mixed' && config.topicHi !== CHAPTER_MAP[config.chapterId].titleHi) {
        const topicFiltered = pool.filter((m) => m.topicHi === config.topicHi);
        if (topicFiltered.length > 0) pool = topicFiltered;
      }
      if (config.difficulty !== 'all') {
        const diffFiltered = pool.filter((m) => m.difficulty === config.difficulty);
        if (diffFiltered.length > 0) pool = diffFiltered;
      }
      // Weight by target exams + pyqFrequencyWeight
      const weights = getBlendedChapterWeights(profile.targetExams);
      pool.sort((a, b) => {
        const scoreA = (weights[a.chapterId] ?? 0.16) * a.pyqFrequencyWeight + Math.random() * 0.25;
        const scoreB = (weights[b.chapterId] ?? 0.16) * b.pyqFrequencyWeight + Math.random() * 0.25;
        return scoreB - scoreA;
      });
    }

    const selected = pool.slice(0, Math.max(1, config.count));
    if (selected.length === 0) {
      showToast(lang === 'hi' ? 'चयनित फ़िल्टर के लिए प्रश्न उपलब्ध नहीं हैं।' : 'No questions found.');
      return;
    }

    const questionVersions: Record<string, number> = {};
    selected.forEach((q) => {
      questionVersions[q.id] = q.version;
    });

    const newAttempt: QuizAttempt = {
      id: `att_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      mode: config.mode,
      titleHi: config.topicHi || 'राजस्थान GK अभ्यास टेस्ट',
      titleEn: config.topicHi || 'Rajasthan GK Practice Test',
      chapterId: config.chapterId,
      topicHi: config.topicHi,
      questionIds: selected.map((q) => q.id),
      questionVersions,
      answers: {},
      markedIds: [],
      visitedIds: [selected[0].id],
      currentIndex: 0,
      durationSeconds: config.durationMinutes * 60,
      remainingSeconds: config.durationMinutes * 60,
      paused: false,
      status: 'IN_PROGRESS',
      markingSnapshot: {
        schemeId:
          settings.positiveMarks === 2 && Math.abs(settings.negativeDeduction - 2 / 3) < 0.02
            ? 'rpsc_standard'
            : 'custom',
        positiveMarks: settings.positiveMarks,
        negativeDeduction: settings.negativeDeduction,
        unattemptedMarks: 0,
      },
      score: 0,
      maxScore: selected.length * settings.positiveMarks,
      positiveEarned: 0,
      negativeDeducted: 0,
      marksProtectedByE: 0,
      correctCount: 0,
      incorrectCount: 0,
      optionECount: 0,
      unansweredCount: 0,
      timeConsumedSeconds: 0,
      createdAt: new Date().toISOString(),
      completedAt: null,
      percentile: null,
      cohortSize: 1,
      syncStatus: 'PENDING',
    };

    if (config.chapterId !== 'mixed') {
      const ls: LastStudiedState = {
        type: 'practice',
        chapterId: config.chapterId,
        topicHi: config.topicHi,
        updatedAt: new Date().toISOString(),
      };
      setLastStudied(ls);
      saveLastStudied(ls);
    }

    setLastLaunchConfig({
      mode: config.mode,
      chapterId: config.chapterId,
      topicHi: config.topicHi,
      difficulty: config.difficulty,
      count: config.count,
      durationMinutes: config.durationMinutes,
    });
    setActiveAttempt(newAttempt);
    saveActiveAttempt(newAttempt);
    setView('quiz');
  };

  const handleUpdateAttempt = (updated: QuizAttempt) => {
    setActiveAttempt(updated);
    saveActiveAttempt(updated);
  };

  const handleSubmitAttempt = async (finalDraft: QuizAttempt) => {
    let finalized: QuizAttempt;
    if (!isOffline) {
      try {
        const res = await fetch('/api/quiz/submit', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            attempt: finalDraft,
            displayName: profile.displayName,
            photoInitials: profile.photoInitials,
            leaderboardOptIn: settings.leaderboardOptIn,
          }),
        });
        if (res.ok) {
          const data = (await res.json()) as { attempt: QuizAttempt };
          finalized = data.attempt;
        } else {
          finalized = scoreAttemptLocally(finalDraft, mergedMcqs);
        }
      } catch {
        finalized = scoreAttemptLocally(finalDraft, mergedMcqs);
      }
    } else {
      finalized = scoreAttemptLocally(finalDraft, mergedMcqs);
    }

    // Update Mistake Book (wrong adds/increments, 1 correct answer resolves while keeping history)
    const mcqMap = new Map(mergedMcqs.map((m) => [m.id, m]));
    const nextMistakes = [...mistakes];
    const nowIso = new Date().toISOString();

    for (const qId of finalized.questionIds) {
      const q = mcqMap.get(qId);
      const ans = finalized.answers[qId];
      if (!q || ans === null || ans === undefined || ans === 4) continue;
      const existingIdx = nextMistakes.findIndex((m) => m.mcqId === qId);
      if (ans === q.correctIndex) {
        if (existingIdx !== -1 && !nextMistakes[existingIdx].resolved) {
          nextMistakes[existingIdx] = {
            ...nextMistakes[existingIdx],
            resolved: true,
            resolvedAt: nowIso,
          };
        }
      } else {
        if (existingIdx !== -1) {
          nextMistakes[existingIdx] = {
            ...nextMistakes[existingIdx],
            wrongCount: nextMistakes[existingIdx].wrongCount + 1,
            resolved: false,
            lastWrongAt: nowIso,
            resolvedAt: null,
          };
        } else {
          nextMistakes.unshift({
            mcqId: qId,
            chapterId: q.chapterId,
            topicHi: q.topicHi,
            wrongCount: 1,
            resolved: false,
            lastWrongAt: nowIso,
            resolvedAt: null,
          });
        }
      }
    }
    setMistakes(nextMistakes);
    saveMistakes(nextMistakes);

    // Update Daily Activity Log
    const today = getTodayDateKey();
    const solvedInTest = finalized.correctCount + finalized.incorrectCount;
    const nextLogs = [...dailyActivity];
    const todayIdx = nextLogs.findIndex((l) => l.date === today);
    const addedMinutes = Math.max(1, Math.round(finalized.timeConsumedSeconds / 60));
    if (todayIdx !== -1) {
      nextLogs[todayIdx] = {
        ...nextLogs[todayIdx],
        questionsSolved: nextLogs[todayIdx].questionsSolved + solvedInTest,
        correctCount: nextLogs[todayIdx].correctCount + finalized.correctCount,
        minutesSpent: nextLogs[todayIdx].minutesSpent + addedMinutes,
      };
    } else {
      nextLogs.unshift({
        date: today,
        questionsSolved: solvedInTest,
        correctCount: finalized.correctCount,
        flashcardsReviewed: 0,
        minutesSpent: addedMinutes,
      });
    }
    setDailyActivity(nextLogs);
    saveDailyActivity(nextLogs);

    // Save completed attempt & clear active attempt
    const nextAttempts = [finalized, ...attempts.filter((a) => a.id !== finalized.id)];
    setAttempts(nextAttempts);
    saveAttempts(nextAttempts);
    setActiveAttempt(null);
    saveActiveAttempt(null);

    setReviewAttempt(finalized);
    setView('result');
    refreshManifestAndLeaderboard();

    // Frequency-capped natural-break interstitial (never during active test/reading)
    const { shouldShowInterstitial } = recordQuizCompletedForAdPolicy();
    if (shouldShowInterstitial && !isOffline) {
      setInterstitialOpen(true);
    }
  };

  const handleToggleBookmark = (mcq: McqItem) => {
    const exists = bookmarks.some((b) => b.mcqId === mcq.id);
    const next = exists
      ? bookmarks.filter((b) => b.mcqId !== mcq.id)
      : [
          {
            mcqId: mcq.id,
            chapterId: mcq.chapterId,
            topicHi: mcq.topicHi,
            previewHi: mcq.questionHi,
            createdAt: new Date().toISOString(),
          },
          ...bookmarks,
        ];
    setBookmarks(next);
    saveBookmarks(next);
    showToast(
      exists
        ? lang === 'hi'
          ? 'बुकमार्क हटाया गया'
          : 'Bookmark removed'
        : lang === 'hi'
        ? 'प्रश्न बुकमार्क में सहेजा गया'
        : 'Question bookmarked'
    );
  };

  const handleReportQuestion = async (
    mcq: McqItem,
    category: 'WRONG_ANSWER' | 'WRONG_EXPLANATION' | 'OUTDATED' | 'LANGUAGE_ISSUE' | 'OTHER',
    note: string
  ) => {
    if (isOffline) {
      showToast(lang === 'hi' ? 'ऑफ़लाइन रिपोर्ट नहीं भेजी जा सकी।' : 'Cannot send report offline.');
      return;
    }
    await fetch('/api/reports', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        mcqId: mcq.id,
        mcqVersion: mcq.version,
        chapterId: mcq.chapterId,
        category,
        note,
      }),
    });
  };

  const handleRateFlashcard = (card: FlashcardItem, rating: 'easy' | 'medium' | 'hard') => {
    const nextRatings: FlashcardSelfRating[] = [
      { cardId: card.id, chapterId: card.chapterId, rating, ratedAt: new Date().toISOString() },
      ...flashcardRatings,
    ];
    setFlashcardRatings(nextRatings);
    saveFlashcardRatings(nextRatings);

    const today = getTodayDateKey();
    const nextLogs = [...dailyActivity];
    const idx = nextLogs.findIndex((l) => l.date === today);
    if (idx !== -1) {
      nextLogs[idx] = {
        ...nextLogs[idx],
        flashcardsReviewed: nextLogs[idx].flashcardsReviewed + 1,
      };
    } else {
      nextLogs.unshift({
        date: today,
        questionsSolved: 0,
        correctCount: 0,
        flashcardsReviewed: 1,
        minutesSpent: 1,
      });
    }
    setDailyActivity(nextLogs);
    saveDailyActivity(nextLogs);

    const ls: LastStudiedState = {
      type: 'flashcards',
      chapterId: card.chapterId,
      topicHi: card.topicHi,
      updatedAt: new Date().toISOString(),
    };
    setLastStudied(ls);
    saveLastStudied(ls);
  };

  const handleDeleteAccount = () => {
    deleteAllLocalAccountData();
    setProfile({ ...DEFAULT_PROFILE, onboardingCompleted: false });
    setSettings(DEFAULT_SETTINGS);
    setAttempts([]);
    setActiveAttempt(null);
    setMistakes([]);
    setBookmarks([]);
    setFlashcardRatings([]);
    setDailyActivity([]);
    setStarterPack(null);
    setCachedPacks({});
    setLastStudied(null);
    setView('home');
  };

  if (!profile.onboardingCompleted) {
    return (
      <OnboardingFlow
        profile={profile}
        lang={lang}
        onToggleLanguage={(l) => updateSettings({ ...settings, language: l })}
        onPerformRealSync={performRealSync}
        onCompleteOnboarding={(updatedProfile) => {
          updateProfile(updatedProfile);
          refreshManifestAndLeaderboard();
        }}
      />
    );
  }

  const activeMistakeIds = mistakes.filter((m) => !m.resolved).map((m) => m.mcqId);
  const completedAttempts = attempts.filter((a) => a.status === 'COMPLETED');
  const previousForReview = reviewAttempt
    ? completedAttempts.find((a) => a.id !== reviewAttempt.id) ?? null
    : null;

  const attemptQuestions = (targetAttempt: QuizAttempt) => {
    const map = new Map(mergedMcqs.map((m) => [m.id, m]));
    return targetAttempt.questionIds
      .map((id) => map.get(id))
      .filter((m): m is McqItem => Boolean(m));
  };

  const navigateTo = (nextView: AppView) => {
    setView(nextView);
    setMoreDrawerOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const inActiveQuiz = view === 'quiz';

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100 pb-20 md:pb-10">
      {/* Desktop & Mobile Top Bar (hidden controls inside active test) */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/95">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          {/* Left Zone: Logo + Wordmark */}
          <button
            type="button"
            onClick={() => navigateTo('home')}
            className="flex items-center gap-2.5 text-left"
          >
            <img
              src="/assets/aistudio/1797150669153_bff427e4.png"
              alt="VIJETA logo"
              referrerPolicy="no-referrer"
              className="h-8 w-8 rounded-lg object-cover border border-slate-200 dark:border-slate-800"
            />
            <span className="text-base font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap">
              VIJETA
            </span>
          </button>

          {/* Center Zone: Primary Nav Links (Desktop) */}
          {!inActiveQuiz ? (
            <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-1">
              {[
                { id: 'home' as const, label: lang === 'hi' ? 'होम' : 'Home' },
                { id: 'practice' as const, label: lang === 'hi' ? 'अभ्यास' : 'Practice' },
                { id: 'notes' as const, label: lang === 'hi' ? 'नोट्स' : 'Notes' },
                { id: 'flashcards' as const, label: lang === 'hi' ? 'कार्ड्स' : 'Flashcards' },
                { id: 'progress' as const, label: lang === 'hi' ? 'प्रगति' : 'Progress' },
              ].map((item) => {
                const active = view === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => navigateTo(item.id)}
                    className={`min-h-[38px] rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => setMoreDrawerOpen(true)}
                className={`min-h-[38px] rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                  ['mistakes', 'bookmarks', 'refer', 'settings', 'help'].includes(view)
                    ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                    : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                {lang === 'hi' ? 'अधिक' : 'More'}
              </button>
            </nav>
          ) : (
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {lang === 'hi' ? 'सक्रिय परीक्षा सत्र (विज्ञापन-मुक्त)' : 'Active Test Session'}
            </span>
          )}

          {/* Right Zone: Search, Language Toggle, Admin Studio */}
          <div className="flex items-center gap-2">
            {!inActiveQuiz ? (
              <button
                type="button"
                onClick={() => setSearchOpen(true)}
                aria-label={lang === 'hi' ? 'खोजें' : 'Search'}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300"
              >
                <Search className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{lang === 'hi' ? 'खोजें' : 'Search'}</span>
              </button>
            ) : null}

            <button
              type="button"
              onClick={() =>
                updateSettings({ ...settings, language: lang === 'hi' ? 'en' : 'hi' })
              }
              className="min-h-[38px] rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
            >
              {lang === 'hi' ? 'EN' : 'हिन्दी'}
            </button>

            {!inActiveQuiz ? (
              <button
                type="button"
                onClick={() => navigateTo(view === 'admin' ? 'home' : 'admin')}
                className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  view === 'admin'
                    ? 'border-blue-600 bg-blue-600 text-white'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200'
                }`}
              >
                <Shield className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Admin Studio</span>
              </button>
            ) : null}
          </div>
        </div>
      </header>

      {/* Offline Banner */}
      {isOffline ? (
        <div className="border-b border-amber-200 bg-amber-50 px-4 py-2 text-center text-xs font-medium text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
          <span className="inline-flex items-center gap-1.5">
            <WifiOff className="h-3.5 w-3.5" />
            {lang === 'hi'
              ? 'आप ऑफ़लाइन हैं — कैश किए गए नोट्स, फ्लैशकार्ड्स और अभ्यास क्विज़ उपलब्ध हैं।'
              : 'You are offline — cached notes, flashcards, and practice quizzes remain available.'}
          </span>
        </div>
      ) : null}

      {/* Main Content Container */}
      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
        {view === 'home' ? (
          <HomeDashboard
            profile={profile}
            lang={lang}
            isOffline={isOffline}
            mcqs={mergedMcqs}
            attempts={attempts}
            activeAttempt={activeAttempt}
            mistakes={mistakes}
            dailyActivity={dailyActivity}
            lastStudied={lastStudied}
            announcements={announcements}
            onResumeActiveQuiz={() => setView('quiz')}
            onStartDailyQuiz={() =>
              handleLaunchQuiz({
                mode: 'daily',
                chapterId: 'mixed',
                topicHi: 'दैनिक राजस्थान GK प्रश्नोत्तरी',
                difficulty: 'all',
                count: 10,
                durationMinutes: 15,
              })
            }
            onStartTopicDrill={(chapterId, topicHi) =>
              handleLaunchQuiz({
                mode: 'topic',
                chapterId,
                topicHi: topicHi ?? CHAPTER_MAP[chapterId].titleHi,
                difficulty: 'all',
                count: 10,
                durationMinutes: 15,
              })
            }
            onNavigate={(tab) => navigateTo(tab)}
          />
        ) : null}

        {view === 'practice' ? (
          <PracticeHub
            lang={lang}
            isOffline={isOffline}
            mcqs={mergedMcqs}
            manifestChapters={manifestChapters}
            cachedPacks={cachedPacks}
            downloadingChapter={downloadingChapter}
            onDownloadPack={handleDownloadPack}
            onRemovePack={handleRemovePack}
            onLaunchQuiz={handleLaunchQuiz}
          />
        ) : null}

        {view === 'quiz' && activeAttempt ? (
          <QuizEngine
            attempt={activeAttempt}
            questions={attemptQuestions(activeAttempt)}
            lang={lang}
            fontSizePx={settings.fontSizePx}
            bookmarks={bookmarks}
            showNegativeMarkingTip={settings.showNegativeMarkingTip}
            onDismissTip={() =>
              updateSettings({ ...settings, showNegativeMarkingTip: false })
            }
            onUpdateAttempt={handleUpdateAttempt}
            onToggleBookmark={handleToggleBookmark}
            onReportQuestion={handleReportQuestion}
            onSubmitAttempt={handleSubmitAttempt}
            onExitToDashboard={() => navigateTo('home')}
          />
        ) : null}

        {view === 'result' && reviewAttempt ? (
          <ResultReviewView
            attempt={reviewAttempt}
            previousAttempt={previousForReview}
            questions={attemptQuestions(reviewAttempt)}
            lang={lang}
            bookmarks={bookmarks}
            onToggleBookmark={handleToggleBookmark}
            onRetake={() => {
              if (lastLaunchConfig) {
                handleLaunchQuiz(lastLaunchConfig);
              } else {
                navigateTo('practice');
              }
            }}
            onBack={() => navigateTo('home')}
          />
        ) : null}

        {view === 'notes' ? (
          <NotesView
            lang={lang}
            fontSizePx={settings.fontSizePx}
            readingMode={settings.notesReadingMode}
            starterNotes={starterPack?.notes ?? []}
            cachedPacks={cachedPacks}
            downloadingChapter={downloadingChapter}
            isOffline={isOffline}
            onChangeFontSize={(size) => updateSettings({ ...settings, fontSizePx: size })}
            onChangeReadingMode={(mode) => updateSettings({ ...settings, notesReadingMode: mode })}
            onLoadFullChapter={handleDownloadPack}
            onNoteOpened={(chapterId, topicHi) => {
              const ls: LastStudiedState = {
                type: 'notes',
                chapterId,
                topicHi,
                updatedAt: new Date().toISOString(),
              };
              setLastStudied(ls);
              saveLastStudied(ls);
            }}
          />
        ) : null}

        {view === 'flashcards' ? (
          <FlashcardsView
            lang={lang}
            starterCards={starterPack?.flashcards ?? []}
            cachedPacks={cachedPacks}
            ratings={flashcardRatings}
            downloadingChapter={downloadingChapter}
            isOffline={isOffline}
            onDownloadChapter={handleDownloadPack}
            onRateCard={handleRateFlashcard}
          />
        ) : null}

        {view === 'mistakes' ? (
          <MistakeBookView
            lang={lang}
            mistakes={mistakes}
            mcqs={mergedMcqs}
            onStartMistakeDrill={() =>
              handleLaunchQuiz({
                mode: 'mistakes',
                chapterId: 'mixed',
                topicHi: 'मिस्टेक बुक पुनरावलोकन',
                difficulty: 'all',
                count: Math.min(20, activeMistakeIds.length),
                durationMinutes: Math.max(5, activeMistakeIds.length * 2),
                specificQuestionIds: activeMistakeIds,
              })
            }
            onNavigatePractice={() => navigateTo('practice')}
          />
        ) : null}

        {view === 'bookmarks' ? (
          <BookmarksView
            lang={lang}
            bookmarks={bookmarks}
            mcqs={mergedMcqs}
            onRemoveBookmark={(id) => {
              const next = bookmarks.filter((b) => b.mcqId !== id);
              setBookmarks(next);
              saveBookmarks(next);
            }}
            onPracticeBookmarks={() =>
              handleLaunchQuiz({
                mode: 'bookmarks',
                chapterId: 'mixed',
                topicHi: 'बुकमार्क प्रश्न अभ्यास',
                difficulty: 'all',
                count: Math.min(20, bookmarks.length),
                durationMinutes: Math.max(5, bookmarks.length * 2),
                specificQuestionIds: bookmarks.map((b) => b.mcqId),
              })
            }
            onNavigatePractice={() => navigateTo('practice')}
          />
        ) : null}

        {view === 'progress' ? (
          <ProgressDashboardView
            lang={lang}
            attempts={attempts}
            mcqs={mergedMcqs}
            dailyActivity={dailyActivity}
            leaderboard={leaderboard}
            leaderboardOptIn={settings.leaderboardOptIn}
            onOpenAttemptReview={(att) => {
              setReviewAttempt(att);
              setView('result');
            }}
          />
        ) : null}

        {view === 'refer' ? <ReferVijetaView lang={lang} profile={profile} /> : null}

        {view === 'settings' ? (
          <SettingsView
            profile={profile}
            settings={settings}
            onUpdateProfile={updateProfile}
            onUpdateSettings={updateSettings}
            onDeleteAccount={handleDeleteAccount}
          />
        ) : null}

        {view === 'help' ? (
          <HelpSupportView lang={lang} onOpenSettings={() => navigateTo('settings')} />
        ) : null}

        {view === 'admin' ? (
          <AdminStudioView
            lang={lang}
            onContentPublished={() => {
              performRealSync().catch(() => {});
            }}
          />
        ) : null}
      </main>

      {/* Mobile Bottom Navigation Bar (4 Destinations: Home, Practice, Progress, More) */}
      {!inActiveQuiz ? (
        <nav
          aria-label="Mobile bottom navigation"
          className="fixed bottom-0 left-0 right-0 z-30 border-t border-slate-200 bg-white/95 backdrop-blur-md md:hidden dark:border-slate-800 dark:bg-slate-900/95"
        >
          <div className="grid grid-cols-4">
            {[
              { id: 'home' as const, label: lang === 'hi' ? 'होम' : 'Home', icon: Home },
              { id: 'practice' as const, label: lang === 'hi' ? 'अभ्यास' : 'Practice', icon: Target },
              { id: 'progress' as const, label: lang === 'hi' ? 'प्रगति' : 'Progress', icon: TrendingUp },
            ].map((item) => {
              const Icon = item.icon;
              const active = view === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigateTo(item.id)}
                  className={`flex min-h-[56px] flex-col items-center justify-center gap-1 text-[11px] font-medium ${
                    active
                      ? 'text-blue-600 dark:text-blue-400'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{item.label}</span>
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setMoreDrawerOpen(true)}
              className={`flex min-h-[56px] flex-col items-center justify-center gap-1 text-[11px] font-medium ${
                ['notes', 'flashcards', 'mistakes', 'bookmarks', 'refer', 'settings', 'help', 'admin'].includes(view)
                  ? 'text-blue-600 dark:text-blue-400'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Menu className="h-4 w-4" />
              <span>{lang === 'hi' ? 'अधिक' : 'More'}</span>
            </button>
          </div>
        </nav>
      ) : null}

      {/* More Menu Drawer / Sheet */}
      {moreDrawerOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-xs md:items-center"
          onClick={() => setMoreDrawerOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-t-3xl border border-slate-200 bg-white p-5 md:rounded-2xl dark:border-slate-800 dark:bg-slate-900"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                {lang === 'hi' ? 'अध्ययन एवं मेनू' : 'Study & Menu'}
              </h2>
              <button
                type="button"
                onClick={() => setMoreDrawerOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2.5">
              {[
                { id: 'notes' as const, label: lang === 'hi' ? 'अध्ययन नोट्स' : 'Notes', icon: BookOpen },
                { id: 'flashcards' as const, label: lang === 'hi' ? 'फ्लैशकार्ड्स' : 'Flashcards', icon: Layers },
                { id: 'mistakes' as const, label: lang === 'hi' ? 'मिस्टेक बुक' : 'Mistake Book', icon: AlertCircle },
                { id: 'bookmarks' as const, label: lang === 'hi' ? 'बुकमार्क' : 'Bookmarks', icon: Bookmark },
                { id: 'refer' as const, label: lang === 'hi' ? 'साझा करें' : 'Refer VIJETA', icon: Share2 },
                { id: 'settings' as const, label: lang === 'hi' ? 'सेटिंग्स' : 'Settings', icon: Settings },
                { id: 'help' as const, label: lang === 'hi' ? 'सहायता' : 'Help & Support', icon: HelpCircle },
                { id: 'admin' as const, label: 'Admin Studio', icon: Shield },
              ].map((m) => {
                const Icon = m.icon;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => navigateTo(m.id)}
                    className="flex min-h-[48px] items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-left text-xs font-semibold text-slate-800 hover:border-blue-400 dark:border-slate-800 dark:bg-slate-950/40 dark:text-slate-100"
                  >
                    <Icon className="h-4 w-4 text-blue-600 dark:text-blue-400 shrink-0" />
                    <span>{m.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      ) : null}

      {/* Global Search Modal */}
      <GlobalSearchModal
        open={searchOpen}
        lang={lang}
        isOffline={isOffline}
        localMcqs={mergedMcqs}
        localNotes={mergedNotes}
        recentSearches={recentSearches}
        onClose={() => setSearchOpen(false)}
        onSaveRecentSearch={(term) => setRecentSearches(saveRecentSearch(term))}
        onStartTopicDrill={(chapterId, topicHi) =>
          handleLaunchQuiz({
            mode: 'topic',
            chapterId,
            topicHi: topicHi ?? CHAPTER_MAP[chapterId].titleHi,
            difficulty: 'all',
            count: 10,
            durationMinutes: 15,
          })
        }
        onPracticeSingleQuestion={(mcq) =>
          handleLaunchQuiz({
            mode: 'custom',
            chapterId: mcq.chapterId,
            topicHi: mcq.topicHi,
            difficulty: mcq.difficulty,
            count: 1,
            durationMinutes: 3,
            specificQuestionIds: [mcq.id],
          })
        }
        onOpenNotesChapter={() => {
          navigateTo('notes');
        }}
      />

      {/* Natural-break Interstitial Ad Dialog (Strictly frequency-capped, never during active quiz/reading) */}
      {interstitialOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs">
          <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-5 text-center dark:border-slate-800 dark:bg-slate-900">
            <p className="font-mono text-[11px] uppercase tracking-wider text-slate-400">
              Sponsored Break · AdMob Interstitial
            </p>
            <p className="mt-2 text-sm font-semibold text-slate-900 dark:text-white">
              {lang === 'hi'
                ? 'VIJETA राजस्थान GK को निःशुल्क बनाए रखने के लिए धन्यवाद।'
                : 'Thank you for keeping VIJETA Rajasthan GK free for all aspirants.'}
            </p>
            <button
              type="button"
              onClick={() => setInterstitialOpen(false)}
              className="mt-4 min-h-[40px] w-full rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
            >
              {lang === 'hi' ? 'परिणाम देखें' : 'Continue to Results'}
            </button>
          </div>
        </div>
      ) : null}

      {/* Non-intrusive Snackbar Toast */}
      {toast ? (
        <div
          role="status"
          className="fixed bottom-20 left-1/2 z-50 -translate-x-1/2 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-medium text-white shadow-lg md:bottom-6 dark:bg-slate-100 dark:text-slate-900"
        >
          {toast}
        </div>
      ) : null}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <VijetaAppShell />
    </ErrorBoundary>
  );
}
