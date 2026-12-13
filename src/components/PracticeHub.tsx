import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Download,
  Gift,
  Play,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import { CHAPTERS, CHAPTER_MAP } from '../constants/taxonomy.ts';
import type {
  ChapterId,
  ChapterPackSummary,
  DifficultyLevel,
  Language,
  McqItem,
  QuizMode,
} from '../types/vijeta.ts';
import type { CachedChapterPack } from '../utils/storage.ts';
import { AdMobBannerSlot } from './Primitives.tsx';

interface PracticeHubProps {
  lang: Language;
  isOffline: boolean;
  mcqs: McqItem[];
  manifestChapters: ChapterPackSummary[];
  cachedPacks: Partial<Record<ChapterId, CachedChapterPack>>;
  downloadingChapter: ChapterId | null;
  onDownloadPack: (chapterId: ChapterId) => void;
  onRemovePack: (chapterId: ChapterId) => void;
  onLaunchQuiz: (config: {
    mode: QuizMode;
    chapterId: ChapterId | 'mixed';
    topicHi: string;
    difficulty: DifficultyLevel | 'all';
    count: number;
    durationMinutes: number;
  }) => void;
}

export const PracticeHub: React.FC<PracticeHubProps> = ({
  lang,
  isOffline,
  mcqs,
  manifestChapters,
  cachedPacks,
  downloadingChapter,
  onDownloadPack,
  onRemovePack,
  onLaunchQuiz,
}) => {
  const [selectedChapter, setSelectedChapter] = useState<ChapterId>('itihas');
  const [selectedTopic, setSelectedTopic] = useState<string>('all');
  const [customChapter, setCustomChapter] = useState<ChapterId | 'mixed'>('mixed');
  const [customDifficulty, setCustomDifficulty] = useState<DifficultyLevel | 'all'>('all');
  const [customCount, setCustomCount] = useState<number>(15);
  const [rewardedModalOpen, setRewardedModalOpen] = useState(false);
  const [rewardProgress, setRewardProgress] = useState(0);
  const [rewardUnlocked, setRewardUnlocked] = useState(false);

  const topicsForChapter = useMemo(() => {
    const set = new Set<string>();
    mcqs
      .filter((m) => m.chapterId === selectedChapter)
      .forEach((m) => set.add(m.topicHi));
    return Array.from(set);
  }, [mcqs, selectedChapter]);

  const startRewardedAdSimulation = () => {
    setRewardedModalOpen(true);
    setRewardProgress(0);
    setRewardUnlocked(false);
    const timer = window.setInterval(() => {
      setRewardProgress((prev) => {
        if (prev >= 100) {
          window.clearInterval(timer);
          setRewardUnlocked(true);
          return 100;
        }
        return prev + 25;
      });
    }, 450);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            {lang === 'hi' ? 'अभ्यास एवं परीक्षा केंद्र' : 'Practice & Test Engine'}
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {lang === 'hi'
              ? 'सभी राजस्थान परीक्षाओं के लिए साझा प्रश्न बैंक · 5-विकल्प प्रणाली (E सहित)'
              : 'Shared Rajasthan GK bank across exams · 5-option RPSC pattern with Option E'}
          </p>
        </div>
        <button
          type="button"
          onClick={startRewardedAdSimulation}
          disabled={isOffline}
          className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 self-start sm:self-auto"
        >
          <Gift className="h-4 w-4 text-blue-600 dark:text-blue-400" />
          <span>
            {lang === 'hi'
              ? 'विज्ञापन देखकर +10 अतिरिक्त अभ्यास प्रश्न पाएं'
              : 'Watch Ad for +10 Extra Practice Qs'}
          </span>
        </button>
      </div>

      {/* Primary Modes Grid */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {/* Daily Quiz */}
        <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div>
            <p className="text-xs font-medium text-blue-600 dark:text-blue-400">
              {lang === 'hi' ? 'दैनिक अभ्यास · 10 प्रश्न · 15 मिनट' : 'Daily Quiz · 10 Q · 15 min'}
            </p>
            <h2 className="mt-1.5 text-lg font-bold text-slate-900 dark:text-white">
              {lang === 'hi' ? 'दैनिक राजस्थान GK क्विज़' : 'Daily Rajasthan GK Quiz'}
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
              {lang === 'hi'
                ? 'सभी 6 अध्यायों से परीक्षा-आवृत्ति भारित मिश्रित प्रश्न।'
                : 'Mixed exam-frequency weighted questions across all 6 chapters.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              onLaunchQuiz({
                mode: 'daily',
                chapterId: 'mixed',
                topicHi: 'दैनिक मिश्रित प्रश्नोत्तरी',
                difficulty: 'all',
                count: 10,
                durationMinutes: 15,
              })
            }
            className="mt-5 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 transition-colors"
          >
            <Play className="h-4 w-4" />
            <span>{lang === 'hi' ? 'दैनिक क्विज़ शुरू करें' : 'Start Daily Quiz'}</span>
          </button>
        </div>

        {/* Mock Test */}
        <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div>
            <p className="text-xs font-medium text-blue-600 dark:text-blue-400">
              {lang === 'hi'
                ? `मॉक टेस्ट · ${Math.min(50, mcqs.length)} प्रश्न · 60 मिनट`
                : `Mock Test · ${Math.min(50, mcqs.length)} Q · 60 min`}
            </p>
            <h2 className="mt-1.5 text-lg font-bold text-slate-900 dark:text-white">
              {lang === 'hi' ? 'फुल राजस्थान GK मॉक टेस्ट' : 'Common Rajasthan GK Mock Test'}
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
              {lang === 'hi'
                ? 'आपकी चयनित परीक्षाओं के भारांक के अनुसार वास्तविक परीक्षा जैसा अनुभव।'
                : 'Weighted by your target exams on the shared Rajasthan GK bank.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              onLaunchQuiz({
                mode: 'mock',
                chapterId: 'mixed',
                topicHi: 'राजस्थान GK फुल मॉक टेस्ट',
                difficulty: 'all',
                count: Math.min(50, mcqs.length),
                durationMinutes: 60,
              })
            }
            className="mt-5 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-blue-600 bg-blue-50 px-4 py-2.5 text-sm font-semibold text-blue-700 hover:bg-blue-100 dark:border-blue-500 dark:bg-blue-950/40 dark:text-blue-300 transition-colors"
          >
            <Clock className="h-4 w-4" />
            <span>{lang === 'hi' ? 'मॉक टेस्ट शुरू करें' : 'Start Mock Test'}</span>
          </button>
        </div>

        {/* Custom Test */}
        <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 sm:col-span-2 lg:col-span-1">
          <div>
            <div className="flex items-center gap-2 text-xs font-medium text-blue-600 dark:text-blue-400">
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span>{lang === 'hi' ? 'कस्टम टेस्ट बिल्डर' : 'Custom Test Builder'}</span>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2.5">
              <div>
                <label className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  {lang === 'hi' ? 'अध्याय' : 'Chapter'}
                </label>
                <select
                  value={customChapter}
                  onChange={(e) => setCustomChapter(e.target.value as ChapterId | 'mixed')}
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs dark:border-slate-800 dark:bg-slate-950"
                >
                  <option value="mixed">{lang === 'hi' ? 'सभी अध्याय' : 'All Chapters'}</option>
                  {CHAPTERS.map((c) => (
                    <option key={c.id} value={c.id}>
                      {lang === 'hi' ? c.shortHi : c.shortEn}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  {lang === 'hi' ? 'कठिनाई' : 'Difficulty'}
                </label>
                <select
                  value={customDifficulty}
                  onChange={(e) => setCustomDifficulty(e.target.value as DifficultyLevel | 'all')}
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs dark:border-slate-800 dark:bg-slate-950"
                >
                  <option value="all">{lang === 'hi' ? 'मिश्रित' : 'Mixed'}</option>
                  <option value="easy">{lang === 'hi' ? 'सरल' : 'Easy'}</option>
                  <option value="medium">{lang === 'hi' ? 'मध्यम' : 'Medium'}</option>
                  <option value="hard">{lang === 'hi' ? 'कठिन' : 'Hard'}</option>
                </select>
              </div>
            </div>
            <div className="mt-3">
              <div className="flex justify-between text-[11px] text-slate-500 dark:text-slate-400">
                <span>{lang === 'hi' ? 'प्रश्नों की संख्या' : 'Questions'}</span>
                <span className="font-mono font-semibold tabular-nums">
                  {customCount} Q · {Math.ceil(customCount * 1.5)} min
                </span>
              </div>
              <input
                type="range"
                min={5}
                max={30}
                step={5}
                value={customCount}
                onChange={(e) => setCustomCount(Number(e.target.value))}
                className="mt-1.5 w-full accent-blue-600"
              />
            </div>
          </div>
          <button
            type="button"
            onClick={() =>
              onLaunchQuiz({
                mode: 'custom',
                chapterId: customChapter,
                topicHi:
                  customChapter === 'mixed'
                    ? 'कस्टम मिश्रित टेस्ट'
                    : `${CHAPTER_MAP[customChapter].shortHi} कस्टम टेस्ट`,
                difficulty: customDifficulty,
                count: customCount,
                durationMinutes: Math.ceil(customCount * 1.5),
              })
            }
            className="mt-4 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700 transition-colors"
          >
            {lang === 'hi' ? 'कस्टम टेस्ट शुरू करें' : 'Start Custom Test'}
          </button>
        </div>
      </section>

      {/* Chapter -> Topic Practice */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              {lang === 'hi' ? 'अध्याय → टॉपिक अभ्यास (10 प्रश्न · 15 मिनट)' : 'Chapter → Topic Practice (10 Q · 15 min)'}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              {lang === 'hi'
                ? 'किसी एक अध्याय और उसके अंतर्गत विशिष्ट टॉपिक का चयन करें।'
                : 'Select a Rajasthan GK chapter and drill a specific topic.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              onLaunchQuiz({
                mode: 'topic',
                chapterId: selectedChapter,
                topicHi: selectedTopic === 'all' ? CHAPTER_MAP[selectedChapter].titleHi : selectedTopic,
                difficulty: 'all',
                count: 10,
                durationMinutes: 15,
              })
            }
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-blue-600 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-700 whitespace-nowrap shrink-0"
          >
            <Play className="h-4 w-4" />
            <span>{lang === 'hi' ? 'टॉपिक टेस्ट शुरू करें' : 'Start Topic Practice'}</span>
          </button>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          {CHAPTERS.map((ch) => {
            const active = selectedChapter === ch.id;
            return (
              <button
                key={ch.id}
                type="button"
                onClick={() => {
                  setSelectedChapter(ch.id);
                  setSelectedTopic('all');
                }}
                className={`min-h-[40px] rounded-xl border px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'border-blue-600 bg-blue-50 text-blue-700 dark:border-blue-500 dark:bg-blue-950/50 dark:text-blue-300'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300'
                }`}
              >
                {lang === 'hi' ? ch.shortHi : ch.shortEn}
              </button>
            );
          })}
        </div>

        <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
          <button
            type="button"
            onClick={() => setSelectedTopic('all')}
            className={`min-h-[36px] rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
              selectedTopic === 'all'
                ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
            }`}
          >
            {lang === 'hi' ? 'अध्याय के सभी टॉपिक' : 'All Topics'}
          </button>
          {topicsForChapter.map((topic) => (
            <button
              key={topic}
              type="button"
              onClick={() => setSelectedTopic(topic)}
              className={`font-devanagari min-h-[36px] rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                selectedTopic === topic
                  ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              {topic}
            </button>
          ))}
        </div>
      </section>

      {/* On-Demand Chapter Packs (Server-first Hybrid Offline Cache) */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="text-base font-bold text-slate-900 dark:text-white">
          {lang === 'hi' ? 'ऑन-डिमांड अध्याय कंटेंट पैक (ऑफ़लाइन कैश)' : 'On-Demand Chapter Packs (Offline Cache)'}
        </h2>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          {lang === 'hi'
            ? 'डिफ़ॉल्ट रूप से पूरा डेटा डाउनलोड नहीं होता; आप आवश्यकतानुसार अध्याय पैक (नोट्स + कार्ड्स + MCQ) SHA-256 सत्यापन के साथ कैश कर सकते हैं।'
            : 'No full-catalogue bulk download by default. Cache individual chapter packs with SHA-256 verification for offline study.'}
        </p>

        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {CHAPTERS.map((ch) => {
            const summary = manifestChapters.find((m) => m.chapterId === ch.id);
            const cached = cachedPacks[ch.id];
            const isOutdated = Boolean(cached && summary && cached.version < summary.version);
            const isLoading = downloadingChapter === ch.id;

            return (
              <div
                key={ch.id}
                className="flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50/50 p-4 dark:border-slate-800 dark:bg-slate-950/40"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-devanagari text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {lang === 'hi' ? ch.shortHi : ch.shortEn}
                    </h3>
                    <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                      v{summary?.version ?? cached?.version ?? 1}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    {summary
                      ? `${summary.notesCount} नोट्स · ${summary.flashcardsCount} कार्ड्स · ${summary.mcqsCount} MCQ`
                      : lang === 'hi'
                      ? 'मैनिफेस्ट प्रतीक्षित'
                      : 'Awaiting manifest'}
                  </p>
                </div>

                <div className="mt-4 flex items-center justify-between gap-2">
                  {cached ? (
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>
                        {isOutdated
                          ? lang === 'hi'
                            ? 'अपडेट उपलब्ध'
                            : 'Update Available'
                          : lang === 'hi'
                          ? 'ऑफ़लाइन उपलब्ध'
                          : 'Cached Offline'}
                      </span>
                    </span>
                  ) : (
                    <span className="text-xs text-slate-400">
                      {lang === 'hi' ? 'केवल ऑनलाइन' : 'Online Only'}
                    </span>
                  )}

                  <div className="flex items-center gap-1.5">
                    {(!cached || isOutdated) && (
                      <button
                        type="button"
                        disabled={isOffline || isLoading}
                        onClick={() => onDownloadPack(ch.id)}
                        className="inline-flex min-h-[34px] items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-50"
                      >
                        <Download className="h-3.5 w-3.5" />
                        <span>
                          {isLoading
                            ? lang === 'hi'
                              ? 'सिंक...'
                              : 'Syncing...'
                            : isOutdated
                            ? lang === 'hi'
                              ? 'अपडेट'
                              : 'Update'
                            : lang === 'hi'
                            ? 'डाउनलोड'
                            : 'Download'}
                        </span>
                      </button>
                    )}
                    {cached ? (
                      <button
                        type="button"
                        onClick={() => onRemovePack(ch.id)}
                        aria-label={lang === 'hi' ? 'कैश हटाएँ' : 'Remove cached pack'}
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:bg-rose-50 hover:text-rose-600 dark:border-slate-700 dark:hover:bg-rose-950/30"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    ) : null}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <AdMobBannerSlot surface="practice" lang={lang} isOffline={isOffline} />

      {/* Rewarded Ad Modal (Strictly Non-AI Practice Bonus) */}
      {rewardedModalOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              {lang === 'hi' ? 'स्वैच्छिक रिवॉर्डेड अभ्यास अनलॉक' : 'Voluntary Rewarded Practice'}
            </h3>
            <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
              {lang === 'hi'
                ? 'विज्ञापन पूर्ण होने पर +10 अतिरिक्त राजस्थान GK अभ्यास प्रश्न अनलॉक होंगे।'
                : 'Complete viewing to unlock a +10 extra Rajasthan GK practice drill.'}
            </p>
            <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
              <div
                className="h-full rounded-full bg-blue-600 transition-all duration-300"
                style={{ width: `${rewardProgress}%` }}
              />
            </div>
            <p className="mt-2 text-right font-mono text-xs text-slate-500 tabular-nums">
              {rewardProgress}%
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRewardedModalOpen(false)}
                className="min-h-[40px] rounded-xl px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                {lang === 'hi' ? 'बंद करें' : 'Close'}
              </button>
              {rewardUnlocked ? (
                <button
                  type="button"
                  onClick={() => {
                    setRewardedModalOpen(false);
                    onLaunchQuiz({
                      mode: 'custom',
                      chapterId: 'mixed',
                      topicHi: 'अतिरिक्त रिवॉर्डेड अभ्यास (10 प्रश्न)',
                      difficulty: 'all',
                      count: 10,
                      durationMinutes: 15,
                    });
                  }}
                  className="min-h-[40px] rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
                >
                  {lang === 'hi' ? '+10 प्रश्न शुरू करें' : 'Start +10 Drill'}
                </button>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
};
