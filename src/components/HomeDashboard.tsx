import React from 'react';
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  CalendarCheck,
  Flame,
  Layers,
  Megaphone,
  Play,
  Target,
} from 'lucide-react';
import { CHAPTER_MAP, TARGET_EXAMS } from '../constants/taxonomy.ts';
import type {
  AnnouncementItem,
  ChapterId,
  DailyActivityLog,
  Language,
  McqItem,
  MistakeRecord,
  QuizAttempt,
  UserProfile,
} from '../types/vijeta.ts';
import { computeStreakDays, getTodayDateKey, type LastStudiedState } from '../utils/storage.ts';
import { AdMobBannerSlot, ProgressRing } from './Primitives.tsx';

interface HomeDashboardProps {
  profile: UserProfile;
  lang: Language;
  isOffline: boolean;
  mcqs: McqItem[];
  attempts: QuizAttempt[];
  activeAttempt: QuizAttempt | null;
  mistakes: MistakeRecord[];
  dailyActivity: DailyActivityLog[];
  lastStudied: LastStudiedState | null;
  announcements: AnnouncementItem[];
  onStartDailyQuiz: () => void;
  onResumeActiveQuiz: () => void;
  onStartTopicDrill: (chapterId: ChapterId, topicHi?: string) => void;
  onNavigate: (tab: 'practice' | 'flashcards' | 'mistakes' | 'notes' | 'progress') => void;
}

export const HomeDashboard: React.FC<HomeDashboardProps> = ({
  profile,
  lang,
  isOffline,
  mcqs,
  attempts,
  activeAttempt,
  mistakes,
  dailyActivity,
  lastStudied,
  announcements,
  onStartDailyQuiz,
  onResumeActiveQuiz,
  onStartTopicDrill,
  onNavigate,
}) => {
  const hour = new Date().getHours();
  const greeting =
    lang === 'hi'
      ? hour < 12
        ? 'सुप्रभात'
        : hour < 17
        ? 'नमस्ते'
        : 'शुभ संध्या'
      : hour < 12
      ? 'Good Morning'
      : hour < 17
      ? 'Namaste'
      : 'Good Evening';

  const todayKey = getTodayDateKey();
  const todaySolved = dailyActivity.find((d) => d.date === todayKey)?.questionsSolved ?? 0;
  const streakDays = computeStreakDays(dailyActivity);
  const activeMistakes = mistakes.filter((m) => !m.resolved);

  // Real weak-topic detection from completed attempts
  const topicStats = new Map<string, { chapterId: ChapterId; topicHi: string; solved: number; correct: number }>();
  const mcqMap = new Map(mcqs.map((m) => [m.id, m]));
  for (const att of attempts) {
    if (att.status !== 'COMPLETED') continue;
    for (const qId of att.questionIds) {
      const m = mcqMap.get(qId);
      const ans = att.answers[qId];
      if (!m || ans === null || ans === undefined || ans === 4) continue;
      const key = `${m.chapterId}::${m.topicHi}`;
      const prev = topicStats.get(key) ?? {
        chapterId: m.chapterId,
        topicHi: m.topicHi,
        solved: 0,
        correct: 0,
      };
      prev.solved++;
      if (ans === m.correctIndex) prev.correct++;
      topicStats.set(key, prev);
    }
  }

  const weakTopics = Array.from(topicStats.values())
    .filter((t) => t.solved >= 2 && t.correct / t.solved < 0.7)
    .sort((a, b) => a.correct / a.solved - b.correct / b.solved)
    .slice(0, 3);

  const recommendedChapterId: ChapterId =
    weakTopics[0]?.chapterId ?? lastStudied?.chapterId ?? 'bhugol';
  const recommendedTopic = weakTopics[0]?.topicHi;
  const recommendedChapter = CHAPTER_MAP[recommendedChapterId];

  const examLabels = TARGET_EXAMS.filter((e) => profile.targetExams.includes(e.id))
    .map((e) => (lang === 'hi' ? e.labelHi : e.labelEn))
    .slice(0, 3)
    .join(' · ');

  return (
    <div className="space-y-6">
      {/* Greeting + Identity Line */}
      <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-medium text-blue-600 dark:text-blue-400">
            {examLabels || 'RPSC RAS · RSSB CET'}
            {profile.focusGoalName ? ` · ${profile.focusGoalName}` : ''}
          </p>
          <h1 className="font-devanagari mt-1 text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
            {greeting}, {profile.displayName}
          </h1>
        </div>
        <div className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 self-start sm:self-auto">
          <Flame className="h-4 w-4 text-amber-500" />
          <span className="tabular-nums">
            {lang === 'hi' ? `${streakDays} दिन स्ट्रीक (≥10 प्रश्न/दिन)` : `${streakDays}d Streak (≥10 Q/day)`}
          </span>
        </div>
      </section>

      {/* Primary Row: Daily Target Card + Today's One Task */}
      <section className="grid gap-5 lg:grid-cols-12">
        <div className="flex items-center justify-between gap-5 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900 lg:col-span-5">
          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {lang === 'hi' ? 'आज का दैनिक लक्ष्य' : 'Daily Question Target'}
            </p>
            <p className="mt-1.5 text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
              {todaySolved} / {profile.dailyTarget}
            </p>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
              {todaySolved >= profile.dailyTarget
                ? lang === 'hi'
                  ? 'दैनिक लक्ष्य पूर्ण — निरंतरता बनी हुई है।'
                  : 'Daily target reached. Consistency maintained.'
                : todaySolved >= 10
                ? lang === 'hi'
                  ? 'आज की स्ट्रीक सुरक्षित (10+ प्रश्न पूर्ण)।'
                  : 'Today’s 10-question streak goal is secured.'
                : lang === 'hi'
                ? `स्ट्रीक के लिए ${10 - todaySolved} और प्रश्न हल करें।`
                : `Solve ${10 - todaySolved} more questions to count today’s streak.`}
            </p>
          </div>
          <ProgressRing
            value={todaySolved}
            max={profile.dailyTarget}
            size={92}
            strokeWidth={8}
            label={`${Math.min(100, Math.round((todaySolved / Math.max(1, profile.dailyTarget)) * 100))}%`}
            sublabel={`${todaySolved}/${profile.dailyTarget}`}
          />
        </div>

        {/* Today's Recommended Single Action ("आज का एक कार्य") */}
        <div className="flex flex-col justify-between rounded-2xl border border-blue-200 bg-gradient-to-br from-blue-600 to-blue-700 p-5 text-white sm:p-6 dark:border-blue-800 lg:col-span-7">
          <div className="flex items-start justify-between gap-4">
            <div>
              <span className="text-xs font-medium text-blue-100">
                {lang === 'hi' ? 'आज का एक कार्य' : "Today's Focus Task"}
              </span>
              <h2 className="font-devanagari mt-1.5 text-xl font-bold leading-snug">
                {activeAttempt
                  ? lang === 'hi'
                    ? `अधूरा टेस्ट जारी रखें: ${activeAttempt.titleHi}`
                    : `Resume In-Progress Test: ${activeAttempt.titleEn}`
                  : recommendedTopic
                  ? `${recommendedChapter.titleHi} · ${recommendedTopic}`
                  : lang === 'hi'
                  ? 'दैनिक राजस्थान GK प्रश्नोत्तरी (10 प्रश्न)'
                  : 'Daily Rajasthan GK Quiz (10 Questions)'}
              </h2>
              <p className="mt-1.5 text-xs text-blue-100">
                {activeAttempt
                  ? lang === 'hi'
                    ? `${activeAttempt.questionIds.length} में से प्रश्न ${activeAttempt.currentIndex + 1} पर सुरक्षित`
                    : `Saved at question ${activeAttempt.currentIndex + 1} of ${activeAttempt.questionIds.length}`
                  : lang === 'hi'
                  ? '10 प्रश्न · 15 मिनट · RPSC +2 / −⅔ अंक प्रणाली'
                  : '10 Questions · 15 mins · +2 / −2/3 marking'}
              </p>
            </div>
            <Target className="h-6 w-6 text-blue-100 shrink-0" />
          </div>
          <div className="mt-5">
            {activeAttempt ? (
              <button
                type="button"
                onClick={onResumeActiveQuiz}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-white px-5 py-2.5 text-sm font-semibold text-blue-700 hover:bg-blue-50 transition-colors"
              >
                <Play className="h-4 w-4" />
                <span>{lang === 'hi' ? 'टेस्ट पुनः शुरू करें' : 'Resume Test'}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() =>
                  recommendedTopic
                    ? onStartTopicDrill(recommendedChapterId, recommendedTopic)
                    : onStartDailyQuiz()
                }
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-white px-5 py-2.5 text-sm font-semibold text-blue-700 hover:bg-blue-50 transition-colors"
              >
                <span>{lang === 'hi' ? 'अभ्यास प्रारंभ करें' : 'Start Practice'}</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Quick Practice Shortcuts (NO PYQ shortcut per v2 spec) */}
      <section>
        <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
          {lang === 'hi' ? 'त्वरित अभ्यास' : 'Quick Practice'}
        </h2>
        <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <button
            type="button"
            onClick={onStartDailyQuiz}
            className="flex flex-col items-start rounded-2xl border border-slate-200 bg-white p-4 text-left hover:border-blue-400 transition-colors dark:border-slate-800 dark:bg-slate-900"
          >
            <CalendarCheck className="h-5 w-5 text-blue-600 dark:text-blue-400" />
            <span className="mt-3 text-sm font-semibold text-slate-900 dark:text-white">
              {lang === 'hi' ? 'दैनिक क्विज़' : 'Daily Quiz'}
            </span>
            <span className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              {lang === 'hi' ? '10 प्रश्न · 15 मिनट' : '10 Q · 15 min'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('practice')}
            className="flex flex-col items-start rounded-2xl border border-slate-200 bg-white p-4 text-left hover:border-blue-400 transition-colors dark:border-slate-800 dark:bg-slate-900"
          >
            <BookOpen className="h-5 w-5 text-blue-600 dark:text-blue-400" />
            <span className="mt-3 text-sm font-semibold text-slate-900 dark:text-white">
              {lang === 'hi' ? 'विषयवार अभ्यास' : 'Topic Practice'}
            </span>
            <span className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              {lang === 'hi' ? 'अध्याय व टॉपिक चुनें' : 'Chapter → Topic'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('flashcards')}
            className="flex flex-col items-start rounded-2xl border border-slate-200 bg-white p-4 text-left hover:border-blue-400 transition-colors dark:border-slate-800 dark:bg-slate-900"
          >
            <Layers className="h-5 w-5 text-blue-600 dark:text-blue-400" />
            <span className="mt-3 text-sm font-semibold text-slate-900 dark:text-white">
              {lang === 'hi' ? 'फ्लैशकार्ड्स' : 'Flashcards'}
            </span>
            <span className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              {lang === 'hi' ? '20 कार्ड/दिन लक्ष्य' : '20 cards/day'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('mistakes')}
            className="flex flex-col items-start rounded-2xl border border-slate-200 bg-white p-4 text-left hover:border-blue-400 transition-colors dark:border-slate-800 dark:bg-slate-900"
          >
            <AlertCircle className="h-5 w-5 text-amber-600 dark:text-amber-400" />
            <span className="mt-3 text-sm font-semibold text-slate-900 dark:text-white">
              {lang === 'hi' ? 'मिस्टेक बुक' : 'Mistake Book'}
            </span>
            <span className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {lang === 'hi' ? `${activeMistakes.length} सक्रिय त्रुटियाँ` : `${activeMistakes.length} active`}
            </span>
          </button>
        </div>
      </section>

      {/* Continue Learning + Weak-Topic Recommendations */}
      <section className="grid gap-5 lg:grid-cols-12">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 lg:col-span-5">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
            {lang === 'hi' ? 'अध्ययन जारी रखें' : 'Continue Learning'}
          </h2>
          {lastStudied ? (
            <div className="mt-3">
              <p className="font-devanagari text-base font-semibold text-slate-900 dark:text-slate-100">
                {CHAPTER_MAP[lastStudied.chapterId].titleHi}
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {lastStudied.topicHi || CHAPTER_MAP[lastStudied.chapterId].subtitleHi}
              </p>
              <button
                type="button"
                onClick={() =>
                  lastStudied.type === 'notes'
                    ? onNavigate('notes')
                    : lastStudied.type === 'flashcards'
                    ? onNavigate('flashcards')
                    : onStartTopicDrill(lastStudied.chapterId, lastStudied.topicHi)
                }
                className="mt-4 inline-flex min-h-[40px] items-center gap-1.5 text-xs font-semibold text-blue-600 hover:underline dark:text-blue-400"
              >
                <span>{lang === 'hi' ? 'वहीं से आगे बढ़ें' : 'Resume from where you left'}</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            <div className="mt-3">
              <p className="font-devanagari text-base font-semibold text-slate-900 dark:text-slate-100">
                {CHAPTER_MAP.bhugol.titleHi}
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {lang === 'hi'
                  ? 'राजस्थान के संभाग, भौतिक प्रदेश व नदियों के प्रमाणित नोट्स पढ़ें।'
                  : 'Start with verified notes on Rajasthan divisions, physiography & rivers.'}
              </p>
              <button
                type="button"
                onClick={() => onNavigate('notes')}
                className="mt-4 inline-flex min-h-[40px] items-center gap-1.5 text-xs font-semibold text-blue-600 hover:underline dark:text-blue-400"
              >
                <span>{lang === 'hi' ? 'नोट्स खोलें' : 'Open Notes'}</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 lg:col-span-7">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              {lang === 'hi' ? 'कमजोर विषय सुझाव' : 'Weak-Topic Recommendations'}
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('progress')}
              className="text-xs font-medium text-blue-600 hover:underline dark:text-blue-400"
            >
              {lang === 'hi' ? 'पूर्ण प्रगति देखें' : 'View Progress'}
            </button>
          </div>
          {weakTopics.length > 0 ? (
            <div className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
              {weakTopics.map((wt) => {
                const pct = Math.round((wt.correct / wt.solved) * 100);
                return (
                  <div
                    key={`${wt.chapterId}_${wt.topicHi}`}
                    className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                  >
                    <div className="min-w-0">
                      <p className="font-devanagari truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                        {wt.topicHi}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                        {CHAPTER_MAP[wt.chapterId].shortHi} · {pct}% {lang === 'hi' ? 'सटीकता' : 'accuracy'} ({wt.solved} Q)
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onStartTopicDrill(wt.chapterId, wt.topicHi)}
                      className="min-h-[36px] shrink-0 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-blue-600 hover:bg-blue-50 dark:border-slate-700 dark:text-blue-400 dark:hover:bg-slate-800"
                    >
                      {lang === 'hi' ? 'अभ्यास करें' : 'Practice'}
                    </button>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">
              {lang === 'hi'
                ? 'कुछ क्विज़ हल करने के बाद आपके कमजोर टॉपिक स्वतः यहाँ दिखाई देंगे।'
                : 'Complete a couple of quizzes to see personalized weak-topic recommendations here.'}
            </p>
          )}
        </div>
      </section>

      {/* Admin Announcements */}
      {announcements.length > 0 ? (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
            <Megaphone className="h-4 w-4 text-blue-600 dark:text-blue-400" />
            <span>{lang === 'hi' ? 'घोषणाएँ एवं अपडेट' : 'Announcements'}</span>
          </div>
          <div className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
            {announcements.map((ann) => (
              <div key={ann.id} className="py-2.5 first:pt-0 last:pb-0">
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {lang === 'hi' ? ann.titleHi : ann.titleEn}
                </p>
                <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                  {lang === 'hi' ? ann.bodyHi : ann.bodyEn}
                </p>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      <AdMobBannerSlot surface="home" lang={lang} isOffline={isOffline} />
    </div>
  );
};
