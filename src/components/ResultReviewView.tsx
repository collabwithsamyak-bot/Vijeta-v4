import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Bookmark,
  BookmarkCheck,
  Check,
  Copy,
  RotateCcw,
  Share2,
  X,
} from 'lucide-react';
import { CHAPTER_MAP } from '../constants/taxonomy.ts';
import type { BookmarkRecord, Language, McqItem, QuizAttempt } from '../types/vijeta.ts';
import { ProgressRing, SegmentedControl } from './Primitives.tsx';

interface ResultReviewViewProps {
  attempt: QuizAttempt;
  previousAttempt: QuizAttempt | null;
  questions: McqItem[];
  lang: Language;
  bookmarks: BookmarkRecord[];
  onToggleBookmark: (mcq: McqItem) => void;
  onRetake: () => void;
  onBack: () => void;
}

type ReviewFilter = 'all' | 'incorrect' | 'correct' | 'option_e' | 'unanswered';

export const ResultReviewView: React.FC<ResultReviewViewProps> = ({
  attempt,
  previousAttempt,
  questions,
  lang,
  bookmarks,
  onToggleBookmark,
  onRetake,
  onBack,
}) => {
  const [filter, setFilter] = useState<ReviewFilter>('all');
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const bookmarkedIds = new Set(bookmarks.map((b) => b.mcqId));
  const attemptedCount = attempt.correctCount + attempt.incorrectCount;
  const accuracy = attemptedCount > 0 ? (attempt.correctCount / attemptedCount) * 100 : 0;
  const minutesTaken = Math.max(0.1, attempt.timeConsumedSeconds / 60);
  const qPerMin = (attempt.questionIds.length / minutesTaken).toFixed(1);

  const chapterBreakdown = useMemo(() => {
    const map = new Map<string, { title: string; total: number; correct: number }>();
    for (const q of questions) {
      const ch = CHAPTER_MAP[q.chapterId];
      const entry = map.get(q.chapterId) ?? {
        title: lang === 'hi' ? ch.shortHi : ch.shortEn,
        total: 0,
        correct: 0,
      };
      entry.total++;
      if (attempt.answers[q.id] === q.correctIndex) entry.correct++;
      map.set(q.chapterId, entry);
    }
    return Array.from(map.values());
  }, [questions, attempt.answers, lang]);

  const filteredQuestions = useMemo(() => {
    return questions.filter((q) => {
      const ans = attempt.answers[q.id];
      if (filter === 'correct') return ans === q.correctIndex;
      if (filter === 'incorrect') return ans !== null && ans !== undefined && ans !== 4 && ans !== q.correctIndex;
      if (filter === 'option_e') return ans === 4;
      if (filter === 'unanswered') return ans === null || ans === undefined;
      return true;
    });
  }, [questions, attempt.answers, filter]);

  const scoreDelta =
    previousAttempt && previousAttempt.maxScore > 0 && attempt.maxScore > 0
      ? accuracy -
        (previousAttempt.correctCount + previousAttempt.incorrectCount > 0
          ? (previousAttempt.correctCount /
              (previousAttempt.correctCount + previousAttempt.incorrectCount)) *
            100
          : 0)
      : null;

  const shareText = `VIJETA राजस्थान GK परिणाम\n${attempt.titleHi}\nअंक: ${attempt.score.toFixed(2)} / ${attempt.maxScore.toFixed(2)}\nसटीकता: ${accuracy.toFixed(1)}% (${attempt.correctCount} सही, ${attempt.incorrectCount} गलत, ${attempt.optionECount} विकल्प E)`;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>{lang === 'hi' ? 'डैशबोर्ड पर जाएँ' : 'Back to Dashboard'}</span>
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setCopied(false);
              setShareModalOpen(true);
            }}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
          >
            <Share2 className="h-3.5 w-3.5" />
            <span>{lang === 'hi' ? 'स्कोरकार्ड साझा करें' : 'Share Scorecard'}</span>
          </button>
          <button
            type="button"
            onClick={onRetake}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>{lang === 'hi' ? 'पुनः अभ्यास करें' : 'Retake'}</span>
          </button>
        </div>
      </div>

      {/* Summary Scoreboard */}
      <section className="grid gap-5 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900 lg:grid-cols-12">
        <div className="flex items-center gap-5 lg:col-span-5">
          <ProgressRing
            value={Math.max(0, attempt.score)}
            max={Math.max(1, attempt.maxScore)}
            size={104}
            strokeWidth={9}
            label={attempt.score.toFixed(2)}
            sublabel={`/ ${attempt.maxScore.toFixed(0)}`}
          />
          <div>
            <p className="text-xs font-medium text-blue-600 dark:text-blue-400">
              {lang === 'hi' ? attempt.titleHi : attempt.titleEn}
            </p>
            <h1 className="mt-1 text-xl font-bold text-slate-900 dark:text-white tabular-nums">
              {accuracy.toFixed(1)}% {lang === 'hi' ? 'सटीकता' : 'Accuracy'}
            </h1>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {lang === 'hi'
                ? `अंकन स्नैपशॉट: +${attempt.markingSnapshot.positiveMarks} / −${attempt.markingSnapshot.negativeDeduction.toFixed(2)} / 0`
                : `Scheme Snapshot: +${attempt.markingSnapshot.positiveMarks} / −${attempt.markingSnapshot.negativeDeduction.toFixed(2)} / 0`}
            </p>
            {scoreDelta !== null ? (
              <p className="mt-1 text-xs font-medium text-slate-600 dark:text-slate-300 tabular-nums">
                {lang === 'hi'
                  ? `पिछले टेस्ट से अंतर: ${scoreDelta >= 0 ? '+' : ''}${scoreDelta.toFixed(1)}%`
                  : `Vs previous attempt: ${scoreDelta >= 0 ? '+' : ''}${scoreDelta.toFixed(1)}%`}
              </p>
            ) : null}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:col-span-7">
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-950/40">
            <p className="text-[11px] text-slate-500 dark:text-slate-400">{lang === 'hi' ? 'सही / अर्जित' : 'Correct / Earned'}</p>
            <p className="mt-1 font-mono text-base font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
              {attempt.correctCount} (+{attempt.positiveEarned.toFixed(2)})
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-950/40">
            <p className="text-[11px] text-slate-500 dark:text-slate-400">{lang === 'hi' ? 'गलत / कटौती' : 'Wrong / Deducted'}</p>
            <p className="mt-1 font-mono text-base font-bold text-rose-700 dark:text-rose-400 tabular-nums">
              {attempt.incorrectCount} (−{attempt.negativeDeducted.toFixed(2)})
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-950/40">
            <p className="text-[11px] text-slate-500 dark:text-slate-400">{lang === 'hi' ? 'विकल्प E से सुरक्षित' : 'Saved via Option E'}</p>
            <p className="mt-1 font-mono text-base font-bold text-slate-900 dark:text-slate-100 tabular-nums">
              {attempt.optionECount} ({attempt.marksProtectedByE.toFixed(2)})
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-950/40">
            <p className="text-[11px] text-slate-500 dark:text-slate-400">{lang === 'hi' ? 'गति / पर्सेंटाइल' : 'Pace / Percentile'}</p>
            <p className="mt-1 font-mono text-sm font-bold text-slate-900 dark:text-slate-100 tabular-nums">
              {qPerMin} Q/m ·{' '}
              {attempt.percentile !== null
                ? `${attempt.percentile}%ile`
                : lang === 'hi'
                ? 'पर्याप्त डेटा नहीं'
                : 'Low cohort'}
            </p>
          </div>
        </div>
      </section>

      {/* Chapter-wise Accuracy */}
      {chapterBreakdown.length > 0 ? (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            {lang === 'hi' ? 'अध्यायवार प्रदर्शन' : 'Chapter-wise Breakdown'}
          </h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {chapterBreakdown.map((ch) => {
              const pct = Math.round((ch.correct / Math.max(1, ch.total)) * 100);
              return (
                <div key={ch.title} className="space-y-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="font-medium text-slate-800 dark:text-slate-200">{ch.title}</span>
                    <span className="font-mono text-slate-500 tabular-nums">
                      {ch.correct}/{ch.total} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div className="h-full rounded-full bg-blue-600" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      ) : null}

      {/* Question-by-Question Review (NO AI doubt solver per §0.1) */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            {lang === 'hi' ? 'विस्तृत प्रश्न-वार समीक्षा' : 'Question-by-Question Review'}
          </h2>
          <SegmentedControl<ReviewFilter>
            value={filter}
            onChange={setFilter}
            options={[
              { value: 'all', label: lang === 'hi' ? 'सभी' : 'All' },
              { value: 'incorrect', label: lang === 'hi' ? 'गलत' : 'Wrong' },
              { value: 'correct', label: lang === 'hi' ? 'सही' : 'Correct' },
              { value: 'option_e', label: 'E' },
              { value: 'unanswered', label: lang === 'hi' ? 'छोड़े गए' : 'Skipped' },
            ]}
          />
        </div>

        <div className="space-y-4">
          {filteredQuestions.map((q) => {
            const ans = attempt.answers[q.id];
            const isCorrect = ans === q.correctIndex;
            const isOptionE = ans === 4;
            const isUnanswered = ans === null || ans === undefined;
            const isBookmarked = bookmarkedIds.has(q.id);
            const opts =
              lang === 'en' && q.optionsEn.every((o) => o.trim().length > 0)
                ? q.optionsEn
                : q.optionsHi;
            const qText = lang === 'en' && q.questionEn.trim() ? q.questionEn : q.questionHi;
            const expText = lang === 'en' && q.explanationEn.trim() ? q.explanationEn : q.explanationHi;

            let statusLabel = lang === 'hi' ? 'गलत उत्तर' : 'Incorrect';
            let statusColor = 'text-rose-700 dark:text-rose-400';
            if (isCorrect) {
              statusLabel = lang === 'hi' ? `सही (+${attempt.markingSnapshot.positiveMarks})` : `Correct (+${attempt.markingSnapshot.positiveMarks})`;
              statusColor = 'text-emerald-700 dark:text-emerald-400';
            } else if (isOptionE) {
              statusLabel = lang === 'hi' ? 'विकल्प E चुना गया (0 अंक)' : 'Option E Selected (0)';
              statusColor = 'text-slate-600 dark:text-slate-300';
            } else if (isUnanswered) {
              statusLabel = lang === 'hi' ? 'अनुत्तरित (0 अंक)' : 'Unanswered (0)';
              statusColor = 'text-slate-500 dark:text-slate-400';
            } else {
              statusLabel = lang === 'hi'
                ? `गलत (−${attempt.markingSnapshot.negativeDeduction.toFixed(2)})`
                : `Incorrect (−${attempt.markingSnapshot.negativeDeduction.toFixed(2)})`;
            }

            return (
              <article
                key={q.id}
                className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-3 dark:border-slate-800">
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    <span>{CHAPTER_MAP[q.chapterId].shortHi}</span>
                    <span aria-hidden="true"> · </span>
                    <span>{q.topicHi}</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className={`font-mono text-xs font-semibold tabular-nums ${statusColor}`}>
                      {statusLabel}
                    </span>
                    <button
                      type="button"
                      onClick={() => onToggleBookmark(q)}
                      className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:text-slate-300"
                    >
                      {isBookmarked ? <BookmarkCheck className="h-4 w-4 text-blue-600" /> : <Bookmark className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <p className="font-devanagari mt-3 text-base font-semibold text-slate-900 dark:text-slate-100">
                  {qText}
                </p>

                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  {opts.map((opt, oIdx) => {
                    const letter = ['A', 'B', 'C', 'D'][oIdx];
                    const isAns = oIdx === q.correctIndex;
                    const isChosen = oIdx === ans;
                    let cls = 'border-slate-200 bg-slate-50/40 dark:border-slate-800 dark:bg-slate-950/30';
                    if (isAns) {
                      cls = 'border-emerald-500 bg-emerald-50/70 dark:border-emerald-700 dark:bg-emerald-950/30';
                    } else if (isChosen) {
                      cls = 'border-rose-500 bg-rose-50/70 dark:border-rose-700 dark:bg-rose-950/30';
                    }
                    return (
                      <div key={letter} className={`rounded-xl border px-3 py-2 text-xs ${cls}`}>
                        <span className="font-mono font-bold">{letter}. </span>
                        <span className="font-devanagari text-slate-800 dark:text-slate-200">{opt}</span>
                      </div>
                    );
                  })}
                </div>

                <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs leading-relaxed text-slate-700 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300">
                  <p className="font-semibold text-slate-900 dark:text-white">
                    {lang === 'hi' ? 'विस्तृत व्याख्या:' : 'Detailed Explanation:'}
                  </p>
                  <p className="font-devanagari mt-1">{expText}</p>
                  {q.importantFactHi ? (
                    <p className="font-devanagari mt-2 text-blue-700 dark:text-blue-300">
                      <strong>{lang === 'hi' ? 'महत्वपूर्ण तथ्य: ' : 'Key Fact: '}</strong>
                      {q.importantFactHi}
                    </p>
                  ) : null}
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Privacy-Safe Shareable Scorecard Modal */}
      {shareModalOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs">
          <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <img
                  src="/assets/aistudio/1797150669153_bff427e4.png"
                  alt="VIJETA"
                  referrerPolicy="no-referrer"
                  className="h-8 w-8 rounded-lg object-cover"
                />
                <span className="text-sm font-bold text-slate-900 dark:text-white">VIJETA Scorecard</span>
              </div>
              <button
                type="button"
                onClick={() => setShareModalOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 rounded-xl bg-gradient-to-br from-blue-600 to-blue-800 p-5 text-white">
              <p className="text-xs text-blue-100">{attempt.titleHi}</p>
              <p className="mt-2 font-mono text-3xl font-bold tabular-nums">
                {attempt.score.toFixed(2)} / {attempt.maxScore.toFixed(0)}
              </p>
              <p className="mt-1 text-xs text-blue-100 tabular-nums">
                Accuracy: {accuracy.toFixed(1)}% · Correct {attempt.correctCount} · Option E {attempt.optionECount}
              </p>
              <p className="mt-3 text-[11px] text-blue-200">
                राजस्थान GK तैयारी · VIJETA App
              </p>
            </div>

            <p className="mt-3 text-[11px] text-slate-500 dark:text-slate-400">
              {lang === 'hi'
                ? 'गोपनीयता सुरक्षित: साझा कार्ड में फ़ोन नंबर, ईमेल या जन्मतिथि शामिल नहीं है।'
                : 'Privacy-safe: phone, email, and personal data are never included.'}
            </p>

            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(shareText);
                setCopied(true);
              }}
              className="mt-4 inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
            >
              {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              <span>{copied ? (lang === 'hi' ? 'कॉपी हो गया' : 'Copied Summary') : (lang === 'hi' ? 'स्कोर सारांश कॉपी करें' : 'Copy Summary')}</span>
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
};
