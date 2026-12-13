import React, { useState } from 'react';
import { ArrowRight, Check, CheckCircle2, RefreshCw, ShieldCheck } from 'lucide-react';
import { TARGET_EXAMS } from '../constants/taxonomy.ts';
import type { Language, TargetExamId, UserProfile } from '../types/vijeta.ts';

interface OnboardingFlowProps {
  profile: UserProfile;
  lang: Language;
  onToggleLanguage: (lang: Language) => void;
  onCompleteOnboarding: (
    updated: UserProfile,
    syncResult: {
      manifestVersion: number;
      mcqsCount: number;
      notesCount: number;
      flashcardsCount: number;
    } | null
  ) => void;
  onPerformRealSync: (
    onStage: (stage: string, pct: number) => void
  ) => Promise<{
    manifestVersion: number;
    mcqsCount: number;
    notesCount: number;
    flashcardsCount: number;
  }>;
}

const SAMPLE_QUESTION = {
  topicHi: 'प्रजामंडल एवं एकीकरण',
  questionHi: 'मत्स्य संघ (18 मार्च 1948) का नामकरण किसके सुझाव पर किया गया था?',
  optionsHi: ['सरदार वल्लभभाई पटेल', 'के.एम. मुंशी', 'वी.पी. मेनन', 'एन.वी. गाडगिल', 'अनुत्तरित (Not Attempted)'],
  correctIndex: 1,
};

export const OnboardingFlow: React.FC<OnboardingFlowProps> = ({
  profile,
  lang,
  onToggleLanguage,
  onCompleteOnboarding,
  onPerformRealSync,
}) => {
  const [step, setStep] = useState<'welcome' | 'setup' | 'sync'>('welcome');
  const [previewChoice, setPreviewChoice] = useState<number | null>(null);
  const [showGoogleModal, setShowGoogleModal] = useState(false);
  const [googleName, setGoogleName] = useState(profile.signedIn ? profile.displayName : 'सौरभ शर्मा');
  const [googleEmail, setGoogleEmail] = useState(profile.email || 'saurabh.ras@gmail.com');

  const [selectedExams, setSelectedExams] = useState<TargetExamId[]>(
    profile.targetExams.length > 0 ? profile.targetExams : ['ras', 'cet']
  );
  const [dailyTarget, setDailyTarget] = useState<15 | 25 | 50 | 100>(profile.dailyTarget || 25);
  const [focusGoalName, setFocusGoalName] = useState(
    profile.focusGoalName || 'RAS / CET राजस्थान GK लक्ष्य'
  );
  const [signedIn, setSignedIn] = useState(profile.signedIn);

  const [syncStage, setSyncStage] = useState<string>(
    lang === 'hi' ? 'कंटेंट मैनिफेस्ट जाँच रहा है...' : 'Checking content manifest...'
  );
  const [syncPercent, setSyncPercent] = useState<number>(20);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);

  const toggleExam = (id: TargetExamId) => {
    setSelectedExams((prev) =>
      prev.includes(id)
        ? prev.length > 1
          ? prev.filter((x) => x !== id)
          : prev
        : [...prev, id]
    );
  };

  const buildUpdatedProfile = (goalNameOverride?: string): UserProfile => {
    const cleanName = googleName.trim() || 'राजस्थान अभ्यर्थी';
    const initials = cleanName
      .split(/\s+/)
      .slice(0, 2)
      .map((s) => s[0])
      .join('')
      .toUpperCase();
    return {
      ...profile,
      signedIn,
      uid: signedIn ? `google_${googleEmail.replace(/[^a-z0-9]/gi, '').slice(0, 12)}` : profile.uid,
      displayName: signedIn ? cleanName : profile.displayName,
      email: signedIn ? googleEmail.trim() : '',
      photoInitials: signedIn ? initials || 'VJ' : profile.photoInitials,
      targetExams: selectedExams,
      dailyTarget,
      focusGoalName: goalNameOverride !== undefined ? goalNameOverride : focusGoalName.trim(),
      onboardingCompleted: true,
    };
  };

  const startSyncAndFinish = async (goalOverride?: string) => {
    const updated = buildUpdatedProfile(goalOverride);
    setStep('sync');
    setSyncError(null);
    setIsSyncing(true);
    setSyncPercent(25);
    try {
      const result = await onPerformRealSync((stage, pct) => {
        setSyncStage(stage);
        setSyncPercent(pct);
      });
      setIsSyncing(false);
      onCompleteOnboarding(updated, result);
    } catch (err) {
      setIsSyncing(false);
      setSyncError(
        err instanceof Error
          ? err.message
          : lang === 'hi'
          ? 'इंटरनेट कनेक्शन उपलब्ध नहीं है।'
          : 'Unable to reach content server.'
      );
    }
  };

  const previewScore =
    previewChoice === null
      ? '0.00'
      : previewChoice === 4
      ? '0.00'
      : previewChoice === SAMPLE_QUESTION.correctIndex
      ? '+2.00'
      : '-0.67';

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <header className="mx-auto flex max-w-6xl items-center justify-between gap-6 px-4 py-4 sm:px-6">
        <div className="flex items-center gap-3">
          <img
            src="/assets/aistudio/1797150669153_bff427e4.png"
            alt="VIJETA logo"
            referrerPolicy="no-referrer"
            className="h-9 w-9 rounded-xl object-cover border border-slate-200 dark:border-slate-800"
          />
          <span className="text-lg font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap">
            VIJETA
          </span>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => onToggleLanguage(lang === 'hi' ? 'en' : 'hi')}
            className="min-h-[40px] rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            {lang === 'hi' ? 'English' : 'हिन्दी'}
          </button>
          {step === 'welcome' ? (
            <button
              type="button"
              onClick={() => setShowGoogleModal(true)}
              className="min-h-[40px] rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-800 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
            >
              {signedIn
                ? lang === 'hi'
                  ? 'Google कनेक्टेड'
                  : 'Google Connected'
                : lang === 'hi'
                ? 'Google साइन-इन'
                : 'Google Sign-In'}
            </button>
          ) : null}
        </div>
      </header>

      {step === 'welcome' ? (
        <main className="mx-auto grid max-w-6xl items-stretch gap-8 px-4 py-8 sm:px-6 lg:grid-cols-12 lg:py-14">
          <section className="flex flex-col justify-center lg:col-span-6">
            <p className="text-xs font-medium text-blue-600 dark:text-blue-400">
              {lang === 'hi'
                ? 'राजस्थान प्रतियोगी परीक्षाएँ · RAS · CET · पटवार · REET'
                : 'Rajasthan Competitive Exams · RAS · CET · Patwar · REET'}
            </p>
            <h1 className="font-devanagari mt-3 text-3xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-4xl text-balance">
              {lang === 'hi'
                ? 'राजस्थान GK की सटीक, अनुशासित तैयारी — एक ही भरोसेमंद मंच पर।'
                : 'Focused, disciplined Rajasthan GK preparation in one calm workspace.'}
            </h1>
            <p className="mt-4 max-w-xl text-base leading-relaxed text-slate-600 dark:text-slate-300">
              {lang === 'hi'
                ? 'अध्याय और विषयवार 5-विकल्प (E: अनुत्तरित सहित) अभ्यास, 1,015+ प्रमाणित नोट्स, 1,320 फ्लैशकार्ड, मिस्टेक बुक और वास्तविक अंक विश्लेषण (+2 / -2/3) — बिना किसी भटकाव के।'
                : 'Practice with RPSC 5-option MCQs (including Option E), 1,015+ curated Hindi notes, 1,320 flashcards, Mistake Book, and accurate +2 / -2/3 scoring.'}
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => setStep('setup')}
                className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-blue-600 px-6 py-3 text-sm font-semibold text-white hover:bg-blue-700 transition-colors whitespace-nowrap"
              >
                <span>{lang === 'hi' ? 'तैयारी शुरू करें' : 'Start Preparation'}</span>
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setShowGoogleModal(true)}
                className="min-h-[48px] rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap"
              >
                {lang === 'hi' ? 'Google से क्लाउड सिंक जोड़ें' : 'Connect Google Sync'}
              </button>
            </div>

            <div className="mt-8 grid grid-cols-3 gap-4 border-t border-slate-200 pt-6 dark:border-slate-800">
              <div>
                <p className="text-xl font-bold text-slate-900 dark:text-white tabular-nums">1,015+</p>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  {lang === 'hi' ? 'राजस्थान GK नोट्स' : 'Curated Notes'}
                </p>
              </div>
              <div>
                <p className="text-xl font-bold text-slate-900 dark:text-white tabular-nums">1,320</p>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  {lang === 'hi' ? 'सत्यापित फ्लैशकार्ड' : 'Verified Flashcards'}
                </p>
              </div>
              <div>
                <p className="text-xl font-bold text-slate-900 dark:text-white tabular-nums">+2 / −⅔</p>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  {lang === 'hi' ? 'RPSC सटीक अंकन' : 'RPSC Precision Marking'}
                </p>
              </div>
            </div>
          </section>

          <section className="lg:col-span-6">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between gap-4 border-b border-slate-100 pb-4 dark:border-slate-800">
                <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  {lang === 'hi' ? 'लाइव अभ्यास झलक' : 'Interactive Quiz Preview'} · {SAMPLE_QUESTION.topicHi}
                </div>
                <div className="font-mono text-xs font-semibold text-blue-600 dark:text-blue-400 tabular-nums">
                  Score: {previewScore}
                </div>
              </div>

              <p className="font-devanagari mt-4 text-base font-semibold leading-relaxed text-slate-900 dark:text-slate-100">
                Q1. {SAMPLE_QUESTION.questionHi}
              </p>

              <div className="mt-4 space-y-2.5">
                {SAMPLE_QUESTION.optionsHi.map((opt, idx) => {
                  const letter = ['A', 'B', 'C', 'D', 'E'][idx];
                  const selected = previewChoice === idx;
                  const isCorrect = idx === SAMPLE_QUESTION.correctIndex;
                  const showResult = previewChoice !== null;
                  let borderCls =
                    'border-slate-200 bg-slate-50/50 hover:border-blue-400 dark:border-slate-800 dark:bg-slate-950/50';
                  if (showResult && selected && idx === 4) {
                    borderCls = 'border-slate-400 bg-slate-100 dark:border-slate-600 dark:bg-slate-800';
                  } else if (showResult && isCorrect) {
                    borderCls = 'border-emerald-500 bg-emerald-50/70 dark:border-emerald-700 dark:bg-emerald-950/30';
                  } else if (showResult && selected && !isCorrect) {
                    borderCls = 'border-rose-500 bg-rose-50/70 dark:border-rose-700 dark:bg-rose-950/30';
                  }
                  return (
                    <button
                      key={letter}
                      type="button"
                      onClick={() => setPreviewChoice(idx)}
                      className={`flex w-full items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-left text-sm transition-colors ${borderCls}`}
                    >
                      <span className="flex items-center gap-3">
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-slate-300 bg-white font-mono text-xs font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200">
                          {letter}
                        </span>
                        <span className="font-devanagari text-slate-800 dark:text-slate-200">{opt}</span>
                      </span>
                      {showResult && selected ? (
                        <span className="text-xs font-medium tabular-nums text-slate-500 dark:text-slate-400">
                          {idx === 4 ? '0 अंक' : isCorrect ? '+2.00' : '−0.67'}
                        </span>
                      ) : null}
                    </button>
                  );
                })}
              </div>

              {previewChoice !== null ? (
                <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs leading-relaxed text-slate-700 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300">
                  <strong className="text-slate-900 dark:text-white">
                    {previewChoice === 4
                      ? 'विकल्प E चुना गया — 0.67 नकारात्मक अंक सुरक्षित!'
                      : previewChoice === SAMPLE_QUESTION.correctIndex
                      ? 'सही उत्तर (+2.00 अंक): '
                      : 'व्याख्या (−0.67 अंक): '}
                  </strong>
                  के.एम. मुंशी के सुझाव पर 18 मार्च 1948 को अलवर, भरतपुर, धौलपुर व करौली को मिलाकर "मत्स्य संघ" नाम रखा गया।
                </div>
              ) : (
                <p className="mt-4 text-xs text-slate-500 dark:text-slate-400">
                  {lang === 'hi'
                    ? 'अंकन प्रणाली देखने के लिए ऊपर किसी एक विकल्प (या E) पर टैप करें।'
                    : 'Tap any option above (including Option E) to preview precision scoring.'}
                </p>
              )}
            </div>
          </section>
        </main>
      ) : null}

      {step === 'setup' ? (
        <main className="mx-auto max-w-2xl px-4 py-8 sm:px-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span>{lang === 'hi' ? 'संक्षिप्त लक्ष्य सेटअप' : 'Quick Goal Setup'}</span>
              <span className="font-mono tabular-nums">20%</span>
            </div>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
              <div className="h-full w-1/5 rounded-full bg-blue-600" />
            </div>

            <h2 className="mt-6 text-xl font-bold text-slate-900 dark:text-white">
              {lang === 'hi' ? 'अपनी परीक्षा और दैनिक लक्ष्य चुनें' : 'Select your target exams & daily goal'}
            </h2>
            <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">
              {lang === 'hi'
                ? 'प्रश्न बैंक सभी परीक्षाओं के लिए साझा रहेगा; यह चयन आपकी प्राथमिकताएँ तय करने में मदद करता है।'
                : 'The Rajasthan GK pool is shared across exams; your selection personalizes topic priority.'}
            </p>

            <div className="mt-6">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                {lang === 'hi' ? 'लक्ष्य परीक्षाएँ (एक से अधिक चुन सकते हैं)' : 'Target Exams (multi-select)'}
              </label>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {TARGET_EXAMS.map((exam) => {
                  const active = selectedExams.includes(exam.id);
                  return (
                    <button
                      key={exam.id}
                      type="button"
                      onClick={() => toggleExam(exam.id)}
                      className={`inline-flex min-h-[44px] items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                        active
                          ? 'border-blue-600 bg-blue-50 text-blue-700 dark:border-blue-500 dark:bg-blue-950/50 dark:text-blue-300'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300'
                      }`}
                    >
                      {active ? <Check className="h-3.5 w-3.5" /> : null}
                      <span>{lang === 'hi' ? exam.labelHi : exam.labelEn}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="mt-6">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                {lang === 'hi' ? 'दैनिक प्रश्न लक्ष्य (डिफ़ॉल्ट 25)' : 'Daily Question Target (Default 25)'}
              </label>
              <div className="mt-2.5 grid grid-cols-4 gap-2.5">
                {([15, 25, 50, 100] as const).map((target) => {
                  const active = dailyTarget === target;
                  return (
                    <button
                      key={target}
                      type="button"
                      onClick={() => setDailyTarget(target)}
                      className={`min-h-[44px] rounded-xl border text-sm font-semibold tabular-nums transition-colors ${
                        active
                          ? 'border-blue-600 bg-blue-600 text-white'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200'
                      }`}
                    >
                      {target}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="mt-6">
              <div className="flex items-center justify-between">
                <label htmlFor="focus-goal-input" className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {lang === 'hi' ? 'फोकस लक्ष्य का नाम (वैकल्पिक)' : 'Personal Focus Goal Name (Optional)'}
                </label>
                <button
                  type="button"
                  onClick={() => startSyncAndFinish('')}
                  className="text-xs font-medium text-blue-600 hover:underline dark:text-blue-400"
                >
                  {lang === 'hi' ? 'छोड़ें (Skip)' : 'Skip'}
                </button>
              </div>
              <input
                id="focus-goal-input"
                type="text"
                value={focusGoalName}
                onChange={(e) => setFocusGoalName(e.target.value)}
                placeholder={lang === 'hi' ? 'जैसे: RAS Prelims राजस्थान GK' : 'e.g. RAS Prelims GK Target'}
                className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            <div className="mt-8 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setStep('welcome')}
                className="min-h-[44px] rounded-xl px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                {lang === 'hi' ? 'पीछे' : 'Back'}
              </button>
              <button
                type="button"
                onClick={() => startSyncAndFinish()}
                className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-blue-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 transition-colors"
              >
                <span>{lang === 'hi' ? 'स्टार्टर कंटेंट सिंक करें' : 'Sync Starter Content'}</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </main>
      ) : null}

      {step === 'sync' ? (
        <main className="mx-auto max-w-lg px-4 py-12 sm:px-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center gap-3">
              <ShieldCheck className="h-6 w-6 text-blue-600 dark:text-blue-400" />
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                {lang === 'hi' ? 'सत्यापित कंटेंट सिंक' : 'Verified Content Sync'}
              </h2>
            </div>

            <p className="mt-3 text-sm text-slate-600 dark:text-slate-300">{syncStage}</p>

            <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
              <div
                className="h-full rounded-full bg-blue-600 transition-all duration-300"
                style={{ width: `${syncPercent}%` }}
              />
            </div>
            <p className="mt-2 text-right font-mono text-xs text-slate-500 tabular-nums">{syncPercent}%</p>

            {syncError ? (
              <div className="mt-5 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-200">
                <p>{syncError}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={isSyncing}
                    onClick={() => startSyncAndFinish()}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-rose-700"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    <span>{lang === 'hi' ? 'पुनः प्रयास करें' : 'Retry Sync'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onCompleteOnboarding(buildUpdatedProfile(), null)}
                    className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                  >
                    {lang === 'hi' ? 'ऑफ़लाइन आगे बढ़ें' : 'Continue Offline'}
                  </button>
                </div>
              </div>
            ) : (
              <div className="mt-5 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                <span>
                  {lang === 'hi'
                    ? 'केवल आवश्यक स्टार्टर पैक डाउनलोड हो रहा है; अतिरिक्त अध्याय आवश्यकतानुसार डाउनलोड किए जा सकते हैं।'
                    : 'Downloading compact starter pack only; full chapter packs can be cached on demand.'}
                </span>
              </div>
            )}
          </div>
        </main>
      ) : null}

      {showGoogleModal ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">
              {lang === 'hi' ? 'Google अकाउंट साइन-इन' : 'Google Account Sign-In'}
            </h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {lang === 'hi'
                ? 'आपका नाम और फ़ोटो ही लीडरबोर्ड पर दिख सकते हैं; ईमेल व व्यक्तिगत विवरण निजी रहते हैं। एक समय में एक सक्रिय डिवाइस नीति लागू रहती है।'
                : 'Only display name and initials appear if you opt into the leaderboard. One active device policy applies.'}
            </p>
            <div className="mt-4 space-y-3">
              <div>
                <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  {lang === 'hi' ? 'नाम' : 'Display Name'}
                </label>
                <input
                  type="text"
                  value={googleName}
                  onChange={(e) => setGoogleName(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-800 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  {lang === 'hi' ? 'Google ईमेल' : 'Google Email'}
                </label>
                <input
                  type="email"
                  value={googleEmail}
                  onChange={(e) => setGoogleEmail(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-800 dark:bg-slate-950"
                />
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowGoogleModal(false)}
                className="min-h-[40px] rounded-xl px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                {lang === 'hi' ? 'रद्द करें' : 'Cancel'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setSignedIn(true);
                  setShowGoogleModal(false);
                }}
                className="min-h-[40px] rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
              >
                {lang === 'hi' ? 'Google से जुड़ें' : 'Continue with Google'}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
};
