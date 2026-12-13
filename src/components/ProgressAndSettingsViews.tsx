import React, { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Share2,
  Shield,
  Trash2,
  Trophy,
} from 'lucide-react';
import { CHAPTERS, CHAPTER_MAP, TARGET_EXAMS } from '../constants/taxonomy.ts';
import type {
  ChapterId,
  DailyActivityLog,
  Language,
  LeaderboardEntry,
  McqItem,
  NotesReadingMode,
  QuizAttempt,
  TargetExamId,
  ThemeMode,
  UserProfile,
  UserSettings,
} from '../types/vijeta.ts';
import { computeStreakDays, getTodayDateKey } from '../utils/storage.ts';
import { SegmentedControl } from './Primitives.tsx';

export const ProgressDashboardView: React.FC<{
  lang: Language;
  attempts: QuizAttempt[];
  mcqs: McqItem[];
  dailyActivity: DailyActivityLog[];
  leaderboard: LeaderboardEntry[];
  leaderboardOptIn: boolean;
  onOpenAttemptReview: (attempt: QuizAttempt) => void;
}> = ({
  lang,
  attempts,
  mcqs,
  dailyActivity,
  leaderboard,
  leaderboardOptIn,
  onOpenAttemptReview,
}) => {
  const [reportPeriod, setReportPeriod] = useState<'weekly' | 'monthly'>('weekly');
  const completed = attempts.filter((a) => a.status === 'COMPLETED');
  const totalSolved = completed.reduce((acc, a) => acc + a.correctCount + a.incorrectCount, 0);
  const totalCorrect = completed.reduce((acc, a) => acc + a.correctCount, 0);
  const totalIncorrect = completed.reduce((acc, a) => acc + a.incorrectCount, 0);
  const totalOptionE = completed.reduce((acc, a) => acc + a.optionECount, 0);
  const totalMinutes = Math.round(
    completed.reduce((acc, a) => acc + a.timeConsumedSeconds, 0) / 60
  );
  const overallAccuracy = totalSolved > 0 ? (totalCorrect / totalSolved) * 100 : 0;
  const streak = computeStreakDays(dailyActivity);

  // 14-day consistency strip (Blueprint §39.3)
  const fourteenDays = useMemo(() => {
    const map = new Map(dailyActivity.map((d) => [d.date, d.questionsSolved]));
    const days: Array<{ date: string; label: string; count: number }> = [];
    for (let i = 13; i >= 0; i--) {
      const dt = new Date();
      dt.setDate(dt.getDate() - i);
      const key = getTodayDateKey(dt);
      days.push({
        date: key,
        label: String(dt.getDate()),
        count: map.get(key) ?? 0,
      });
    }
    return days;
  }, [dailyActivity]);

  // Period report (Mon-Sun weekly or 30-day monthly)
  const periodSolved = useMemo(() => {
    const cutoff = new Date();
    if (reportPeriod === 'weekly') {
      const day = cutoff.getDay(); // 0=Sun..6=Sat
      const diffToMonday = (day + 6) % 7;
      cutoff.setDate(cutoff.getDate() - diffToMonday);
    } else {
      cutoff.setDate(cutoff.getDate() - 29);
    }
    const cutoffKey = getTodayDateKey(cutoff);
    return dailyActivity
      .filter((d) => d.date >= cutoffKey)
      .reduce((acc, d) => acc + d.questionsSolved, 0);
  }, [dailyActivity, reportPeriod]);

  // Chapter performance
  const mcqMap = new Map(mcqs.map((m) => [m.id, m]));
  const chapterPerf = useMemo(() => {
    const stats = new Map<ChapterId, { solved: number; correct: number }>();
    for (const att of completed) {
      for (const qId of att.questionIds) {
        const m = mcqMap.get(qId);
        const ans = att.answers[qId];
        if (!m || ans === null || ans === undefined || ans === 4) continue;
        const prev = stats.get(m.chapterId) ?? { solved: 0, correct: 0 };
        prev.solved++;
        if (ans === m.correctIndex) prev.correct++;
        stats.set(m.chapterId, prev);
      }
    }
    return CHAPTERS.map((ch) => {
      const st = stats.get(ch.id) ?? { solved: 0, correct: 0 };
      const acc = st.solved > 0 ? Math.round((st.correct / st.solved) * 100) : 0;
      return { ch, ...st, acc };
    });
  }, [completed, mcqMap]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            {lang === 'hi' ? 'प्रगति, रिपोर्ट एवं टेस्ट इतिहास' : 'Progress, Reports & History'}
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {lang === 'hi'
              ? 'कोई भ्रामक XP पॉइंट्स नहीं — केवल सटीकता, गति और निरंतरता के वास्तविक आँकड़े।'
              : 'Simple, meaningful accuracy, pace, and consistency analytics (no XP gimmicks).'}
          </p>
        </div>
        <SegmentedControl<'weekly' | 'monthly'>
          value={reportPeriod}
          onChange={setReportPeriod}
          options={[
            { value: 'weekly', label: lang === 'hi' ? 'साप्ताहिक (सोम–रवि)' : 'Weekly (Mon–Sun)' },
            { value: 'monthly', label: lang === 'hi' ? 'मासिक (30 दिन)' : 'Monthly (30d)' },
          ]}
        />
      </div>

      {/* Top Metrics */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs text-slate-500 dark:text-slate-400">{lang === 'hi' ? 'कुल हल प्रश्न' : 'Total Solved'}</p>
          <p className="mt-1 font-mono text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
            {totalSolved}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500 tabular-nums">
            {reportPeriod === 'weekly' ? (lang === 'hi' ? 'इस सप्ताह' : 'This week') : (lang === 'hi' ? '30 दिन' : '30 days')}: {periodSolved} Q
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs text-slate-500 dark:text-slate-400">{lang === 'hi' ? 'सटीकता' : 'Accuracy'}</p>
          <p className="mt-1 font-mono text-2xl font-bold text-blue-600 dark:text-blue-400 tabular-nums">
            {overallAccuracy.toFixed(1)}%
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500 tabular-nums">
            {totalCorrect} ✓ · {totalIncorrect} ✗ · {totalOptionE} E
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs text-slate-500 dark:text-slate-400">{lang === 'hi' ? 'अध्ययन समय' : 'Time Spent'}</p>
          <p className="mt-1 font-mono text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
            {totalMinutes}m
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500 tabular-nums">{completed.length} {lang === 'hi' ? 'टेस्ट पूर्ण' : 'tests'}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs text-slate-500 dark:text-slate-400">{lang === 'hi' ? 'स्ट्रीक (≥10/दिन)' : 'Streak (≥10/day)'}</p>
          <p className="mt-1 font-mono text-2xl font-bold text-amber-600 dark:text-amber-400 tabular-nums">
            {streak}d
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">{lang === 'hi' ? 'नियमित अभ्यास' : 'Daily rule'}</p>
        </div>
      </div>

      {/* 14-day Consistency Grid */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            {lang === 'hi' ? 'पिछले 14 दिनों की निरंतरता' : '14-Day Consistency View'}
          </h2>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            {lang === 'hi' ? 'नीला = 10+ प्रश्न पूर्ण' : 'Blue = 10+ questions solved'}
          </span>
        </div>
        <div className="mt-4 grid grid-cols-7 gap-2 sm:grid-cols-14">
          {fourteenDays.map((d) => {
            const active = d.count >= 10;
            const partial = d.count > 0 && d.count < 10;
            return (
              <div
                key={d.date}
                title={`${d.date}: ${d.count} Q`}
                className={`flex h-11 flex-col items-center justify-center rounded-xl border font-mono text-xs tabular-nums ${
                  active
                    ? 'border-blue-600 bg-blue-600 text-white'
                    : partial
                    ? 'border-blue-300 bg-blue-50 text-blue-700 dark:border-blue-800 dark:bg-blue-950/40 dark:text-blue-300'
                    : 'border-slate-200 bg-slate-50 text-slate-500 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400'
                }`}
              >
                <span className="font-semibold">{d.label}</span>
                <span className="text-[10px] opacity-85">{d.count}</span>
              </div>
            );
          })}
        </div>
      </section>

      {/* Chapter-wise Accuracy + Optional Leaderboard */}
      <div className="grid gap-5 lg:grid-cols-12">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 lg:col-span-6">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            {lang === 'hi' ? 'अध्यायवार प्रदर्शन' : 'Chapter Performance'}
          </h2>
          <div className="mt-4 space-y-3">
            {chapterPerf.map((row) => (
              <div key={row.ch.id} className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="font-medium text-slate-800 dark:text-slate-200">
                    {lang === 'hi' ? row.ch.shortHi : row.ch.shortEn}
                  </span>
                  <span className="font-mono text-slate-500 tabular-nums">
                    {row.solved > 0 ? `${row.acc}% (${row.correct}/${row.solved})` : '—'}
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                  <div className="h-full rounded-full bg-blue-600" style={{ width: `${row.acc}%` }} />
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 lg:col-span-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Trophy className="h-4 w-4 text-amber-500" />
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                {lang === 'hi' ? 'वैकल्पिक लीडरबोर्ड (सटीकता आधारित)' : 'Optional Accuracy Leaderboard'}
              </h2>
            </div>
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              {leaderboardOptIn
                ? lang === 'hi'
                  ? 'भागीदारी सक्रिय'
                  : 'Opted-in'
                : lang === 'hi'
                ? 'निजी मोड'
                : 'Private'}
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {lang === 'hi'
              ? 'न्यूनतम 10 प्रश्न हल करने वाले सहभागी ही रैंक में दिखते हैं। केवल नाम व रैंक सार्वजनिक है।'
              : 'Requires ≥10 valid questions solved. Only name and accuracy rank are visible.'}
          </p>

          {leaderboard.length === 0 ? (
            <p className="mt-4 text-xs text-slate-500 dark:text-slate-400">
              {lang === 'hi'
                ? 'पर्याप्त तुलनात्मक प्रयास जुड़ने पर रैंकिंग यहाँ प्रदर्शित होगी।'
                : 'Rankings will appear once enough eligible attempts (≥10 Q) are recorded.'}
            </p>
          ) : (
            <div className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
              {leaderboard.slice(0, 8).map((entry) => (
                <div
                  key={`${entry.rank}_${entry.displayName}`}
                  className="flex items-center justify-between py-2.5 text-xs"
                >
                  <div className="flex items-center gap-3">
                    <span className="w-6 font-mono font-bold text-slate-500 tabular-nums">#{entry.rank}</span>
                    <span className="flex h-7 w-7 items-center justify-center rounded-full bg-blue-100 font-semibold text-blue-700 dark:bg-blue-950 dark:text-blue-300">
                      {entry.photoInitials}
                    </span>
                    <span className="font-medium text-slate-900 dark:text-slate-100">
                      {entry.displayName} {entry.isCurrentUser ? '(आप)' : ''}
                    </span>
                  </div>
                  <span className="font-mono font-semibold text-blue-600 dark:text-blue-400 tabular-nums">
                    {entry.accuracy}% · {entry.totalSolved} Q
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Test History */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="text-sm font-bold text-slate-900 dark:text-white">
          {lang === 'hi' ? 'टेस्ट इतिहास (Reproducible Marking Snapshots)' : 'Test History'}
        </h2>
        {completed.length === 0 ? (
          <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">
            {lang === 'hi' ? 'अभी तक कोई टेस्ट पूर्ण नहीं हुआ है।' : 'No completed tests yet.'}
          </p>
        ) : (
          <div className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
            {completed.map((att) => (
              <div
                key={att.id}
                className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
              >
                <div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {lang === 'hi' ? att.titleHi : att.titleEn}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    +{att.markingSnapshot.positiveMarks} / −{att.markingSnapshot.negativeDeduction.toFixed(2)} ·{' '}
                    {att.correctCount}✓ {att.incorrectCount}✗ {att.optionECount}E
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-mono text-sm font-bold text-slate-900 dark:text-white tabular-nums">
                    {att.score.toFixed(2)} / {att.maxScore.toFixed(0)}
                  </span>
                  <button
                    type="button"
                    onClick={() => onOpenAttemptReview(att)}
                    className="min-h-[36px] rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-blue-600 hover:bg-blue-50 dark:border-slate-700 dark:text-blue-400"
                  >
                    {lang === 'hi' ? 'समीक्षा' : 'Review'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};

export const ReferVijetaView: React.FC<{ lang: Language; profile: UserProfile }> = ({ lang, profile }) => {
  const [copied, setCopied] = useState(false);
  const inviteLink = `https://vijeta-gk.app/invite/${profile.uid.slice(0, 8)}`;
  const shareMessage =
    lang === 'hi'
      ? `मैं राजस्थान GK (RPSC RAS, CET, पटवार, REET) की तैयारी के लिए VIJETA ऐप उपयोग कर रहा हूँ। आप भी जुड़ें: ${inviteLink}`
      : `Join me on VIJETA for disciplined Rajasthan GK preparation: ${inviteLink}`;

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-3">
          <Share2 className="h-5 w-5 text-blue-600 dark:text-blue-400" />
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">
            {lang === 'hi' ? 'VIJETA साझा करें (Invite Friends)' : 'Refer VIJETA (Invite Friends)'}
          </h1>
        </div>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
          {lang === 'hi'
            ? 'अपने सहपाठियों के साथ VIJETA साझा करें। यह एक स्वच्छ अध्ययन आमंत्रण है — इसमें कोई कैश, कॉइन या रिवॉर्ड प्रोग्राम नहीं है।'
            : 'Share VIJETA with fellow Rajasthan exam aspirants. Clean invitation only — no points or reward schemes.'}
        </p>

        <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3.5 font-mono text-xs text-slate-700 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300">
          {shareMessage}
        </div>

        <button
          type="button"
          onClick={() => {
            navigator.clipboard?.writeText(shareMessage);
            setCopied(true);
          }}
          className="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-blue-700"
        >
          {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
          <span>{copied ? (lang === 'hi' ? 'आमंत्रण कॉपी हो गया' : 'Copied Invite') : (lang === 'hi' ? 'आमंत्रण संदेश कॉपी करें' : 'Copy Invite Link')}</span>
        </button>
      </div>
    </div>
  );
};

export const SettingsView: React.FC<{
  profile: UserProfile;
  settings: UserSettings;
  onUpdateProfile: (p: UserProfile) => void;
  onUpdateSettings: (s: UserSettings) => void;
  onDeleteAccount: () => void;
}> = ({ profile, settings, onUpdateProfile, onUpdateSettings, onDeleteAccount }) => {
  const lang = settings.language;
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  const toggleExam = (id: TargetExamId) => {
    const next = profile.targetExams.includes(id)
      ? profile.targetExams.length > 1
        ? profile.targetExams.filter((x) => x !== id)
        : profile.targetExams
      : [...profile.targetExams, id];
    onUpdateProfile({ ...profile, targetExams: next });
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
          {lang === 'hi' ? 'सेटिंग्स एवं गोपनीयता' : 'Settings & Privacy'}
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          {lang === 'hi'
            ? 'भाषा, थीम, अंकन योजना, रिमाइंडर और खाता नियंत्रण।'
            : 'Customize language, system theme, marking scheme, reminders, and privacy controls.'}
        </p>
      </div>

      {/* Language & Theme */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-slate-900 dark:text-white">
              {lang === 'hi' ? 'भाषा (Language)' : 'Interface Language'}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {lang === 'hi' ? 'हिन्दी डिफ़ॉल्ट है; एक टैप में बदलें।' : 'Hindi-first default with one-tap English.'}
            </p>
          </div>
          <SegmentedControl<Language>
            value={settings.language}
            onChange={(l) => onUpdateSettings({ ...settings, language: l })}
            options={[
              { value: 'hi', label: 'हिन्दी' },
              { value: 'en', label: 'English' },
            ]}
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
          <div>
            <p className="text-sm font-semibold text-slate-900 dark:text-white">
              {lang === 'hi' ? 'थीम (Theme)' : 'Appearance Theme'}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {lang === 'hi' ? 'डिफ़ॉल्ट सिस्टम थीम का अनुसरण करता है।' : 'Follows system appearance by default.'}
            </p>
          </div>
          <SegmentedControl<ThemeMode>
            value={settings.themeMode}
            onChange={(t) => onUpdateSettings({ ...settings, themeMode: t })}
            options={[
              { value: 'system', label: lang === 'hi' ? 'सिस्टम' : 'System' },
              { value: 'light', label: lang === 'hi' ? 'लाइट' : 'Light' },
              { value: 'dark', label: lang === 'hi' ? 'डार्क' : 'Dark' },
            ]}
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
          <div>
            <p className="text-sm font-semibold text-slate-900 dark:text-white">
              {lang === 'hi' ? 'फ़ॉन्ट आकार व नोट्स पठन मोड' : 'Font Size & Notes Mode'}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {settings.fontSizePx}px
            </p>
          </div>
          <div className="flex items-center gap-3">
            <input
              type="range"
              min={13}
              max={24}
              value={settings.fontSizePx}
              onChange={(e) => onUpdateSettings({ ...settings, fontSizePx: Number(e.target.value) })}
              className="w-28 accent-blue-600"
            />
            <SegmentedControl<NotesReadingMode>
              value={settings.notesReadingMode}
              onChange={(m) => onUpdateSettings({ ...settings, notesReadingMode: m })}
              options={[
                { value: 'normal', label: lang === 'hi' ? 'सामान्य' : 'Normal' },
                { value: 'comfortable', label: lang === 'hi' ? 'सहज' : 'Comfortable' },
              ]}
            />
          </div>
        </div>
      </section>

      {/* Marking Scheme & Daily Target */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-5 dark:border-slate-800 dark:bg-slate-900">
        <div>
          <p className="text-sm font-semibold text-slate-900 dark:text-white">
            {lang === 'hi' ? 'अंकन योजना (Marking Scheme)' : 'Configurable Marking Scheme'}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {lang === 'hi'
              ? 'डिफ़ॉल्ट +2 / −0.67 (−2/3) / 0 है। हर टेस्ट अपने समय की अंकन योजना सुरक्षित रखता है।'
              : 'Default is +2 / −2/3 / 0. Every attempt stores a snapshot so past results never mutate.'}
          </p>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <div>
              <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                {lang === 'hi' ? 'सही उत्तर अंक (+)' : 'Positive Marks (+)'}
              </label>
              <input
                type="number"
                step="0.5"
                min="0.5"
                max="10"
                value={settings.positiveMarks}
                onChange={(e) =>
                  onUpdateSettings({
                    ...settings,
                    positiveMarks: Math.max(0.5, Number(e.target.value) || 2),
                  })
                }
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-sm dark:border-slate-800 dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                {lang === 'hi' ? 'गलत उत्तर कटौती (−)' : 'Negative Deduction (−)'}
              </label>
              <input
                type="number"
                step="0.05"
                min="0"
                max="5"
                value={Number(settings.negativeDeduction.toFixed(2))}
                onChange={(e) =>
                  onUpdateSettings({
                    ...settings,
                    negativeDeduction: Math.max(0, Number(e.target.value) || 0),
                  })
                }
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-sm dark:border-slate-800 dark:bg-slate-950"
              />
            </div>
          </div>
          <button
            type="button"
            onClick={() =>
              onUpdateSettings({
                ...settings,
                positiveMarks: 2,
                negativeDeduction: Number((2 / 3).toFixed(4)),
              })
            }
            className="mt-2 text-xs font-medium text-blue-600 hover:underline dark:text-blue-400"
          >
            {lang === 'hi' ? 'RPSC मानक (+2 / −⅔) पर रीसेट करें' : 'Reset to RPSC Standard (+2 / −2/3)'}
          </button>
        </div>

        <div className="border-t border-slate-100 pt-4 dark:border-slate-800">
          <p className="text-sm font-semibold text-slate-900 dark:text-white">
            {lang === 'hi' ? 'दैनिक प्रश्न लक्ष्य एवं परीक्षाएँ' : 'Daily Target & Target Exams'}
          </p>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {([15, 25, 50, 100] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => onUpdateProfile({ ...profile, dailyTarget: t })}
                className={`min-h-[38px] rounded-xl border px-3.5 py-1.5 font-mono text-xs font-semibold tabular-nums ${
                  profile.dailyTarget === t
                    ? 'border-blue-600 bg-blue-600 text-white'
                    : 'border-slate-200 bg-white text-slate-700 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300'
                }`}
              >
                {t} Q
              </button>
            ))}
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {TARGET_EXAMS.map((e) => {
              const active = profile.targetExams.includes(e.id);
              return (
                <button
                  key={e.id}
                  type="button"
                  onClick={() => toggleExam(e.id)}
                  className={`min-h-[36px] rounded-lg border px-3 py-1.5 text-xs font-medium ${
                    active
                      ? 'border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300'
                      : 'border-slate-200 text-slate-600 dark:border-slate-800 dark:text-slate-400'
                  }`}
                >
                  {lang === 'hi' ? e.labelHi : e.labelEn}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Reminders, Leaderboard Privacy, Active Session & Self-Service Deletion */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4 dark:border-slate-800 dark:bg-slate-900">
        <label className="flex items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-slate-900 dark:text-white">
              {lang === 'hi' ? 'दैनिक अध्ययन रिमाइंडर' : 'Daily Study Reminder'}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {lang === 'hi' ? 'दैनिक लक्ष्य पूर्ण होने के बाद दोहरा रिमाइंडर नहीं।' : 'Muted automatically once daily target is met.'}
            </p>
          </div>
          <input
            type="checkbox"
            checked={settings.remindersEnabled}
            onChange={(e) => onUpdateSettings({ ...settings, remindersEnabled: e.target.checked })}
            className="h-5 w-5 accent-blue-600"
          />
        </label>

        <label className="flex items-center justify-between gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
          <div>
            <p className="text-sm font-semibold text-slate-900 dark:text-white">
              {lang === 'hi' ? 'लीडरबोर्ड भागीदारी (वैकल्पिक)' : 'Leaderboard Participation (Optional)'}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {lang === 'hi' ? 'केवल नाम और सटीकता रैंक दिखती है; ईमेल/फ़ोन निजी रहते हैं।' : 'Only name and rank are shared; email/phone stay private.'}
            </p>
          </div>
          <input
            type="checkbox"
            checked={settings.leaderboardOptIn}
            onChange={(e) => onUpdateSettings({ ...settings, leaderboardOptIn: e.target.checked })}
            className="h-5 w-5 accent-blue-600"
          />
        </label>

        <div className="flex items-center justify-between gap-3 border-t border-slate-100 pt-4 text-xs dark:border-slate-800">
          <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
            <Shield className="h-4 w-4 text-blue-600" />
            <span>
              {lang === 'hi' ? 'सक्रिय डिवाइस सत्र (One-device policy):' : 'Active Device Session:'}{' '}
              <span className="font-mono">{profile.deviceSessionId}</span>
            </span>
          </div>
        </div>

        <div className="border-t border-slate-100 pt-4 dark:border-slate-800">
          <button
            type="button"
            onClick={() => setConfirmDeleteOpen(true)}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-rose-300 bg-rose-50 px-4 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-300"
          >
            <Trash2 className="h-4 w-4" />
            <span>{lang === 'hi' ? 'मेरा खाता और प्रगति डेटा हटाएँ' : 'Delete Account & Progress Data'}</span>
          </button>
        </div>
      </section>

      {confirmDeleteOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              {lang === 'hi' ? 'खाता हटाने की पुष्टि करें' : 'Confirm Account Deletion'}
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              {lang === 'hi'
                ? 'यह क्रिया आपकी प्रोफ़ाइल, बुकमार्क, मिस्टेक बुक और स्थानीय टेस्ट इतिहास को स्थायी रूप से हटा देगी।'
                : 'This permanently deletes your profile, bookmarks, mistake book, and local test history.'}
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteOpen(false)}
                className="rounded-xl px-4 py-2 text-xs font-medium text-slate-600 dark:text-slate-300"
              >
                {lang === 'hi' ? 'रद्द करें' : 'Cancel'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmDeleteOpen(false);
                  onDeleteAccount();
                }}
                className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700"
              >
                {lang === 'hi' ? 'स्थायी रूप से हटाएँ' : 'Delete Permanently'}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
};
