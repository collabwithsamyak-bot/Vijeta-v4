import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Bookmark,
  BookmarkCheck,
  ChevronLeft,
  ChevronRight,
  Eraser,
  Flag,
  Grid3X3,
  Pause,
  Play,
  Send,
  X,
} from 'lucide-react';
import { CHAPTER_MAP } from '../constants/taxonomy.ts';
import type {
  AnswerValue,
  BookmarkRecord,
  Language,
  McqItem,
  QuizAttempt,
} from '../types/vijeta.ts';
import { CoachMarkBanner } from './Primitives.tsx';

// Isolated leaf timer component per visual audit §39.4 item 3
const CountdownTimer: React.FC<{
  remainingSeconds: number;
  paused: boolean;
  onTick: () => void;
  onTimeUp: () => void;
}> = ({ remainingSeconds, paused, onTick, onTimeUp }) => {
  useEffect(() => {
    if (paused) return;
    if (remainingSeconds <= 0) {
      onTimeUp();
      return;
    }
    const id = window.setInterval(() => {
      onTick();
    }, 1000);
    return () => window.clearInterval(id);
  }, [paused, remainingSeconds, onTick, onTimeUp]);

  const mins = Math.floor(remainingSeconds / 60);
  const secs = remainingSeconds % 60;
  const isCritical = remainingSeconds <= 60;

  return (
    <span
      className={`font-mono text-sm font-semibold tabular-nums ${
        isCritical ? 'text-rose-600 dark:text-rose-400' : 'text-slate-900 dark:text-slate-100'
      }`}
    >
      {String(mins).padStart(2, '0')}:{String(secs).padStart(2, '0')}
    </span>
  );
};

interface QuizEngineProps {
  attempt: QuizAttempt;
  questions: McqItem[];
  lang: Language;
  fontSizePx: number;
  bookmarks: BookmarkRecord[];
  showNegativeMarkingTip: boolean;
  onDismissTip: () => void;
  onUpdateAttempt: (updated: QuizAttempt) => void;
  onToggleBookmark: (mcq: McqItem) => void;
  onReportQuestion: (
    mcq: McqItem,
    category: 'WRONG_ANSWER' | 'WRONG_EXPLANATION' | 'OUTDATED' | 'LANGUAGE_ISSUE' | 'OTHER',
    note: string
  ) => Promise<void>;
  onSubmitAttempt: (finalAttempt: QuizAttempt) => Promise<void>;
  onExitToDashboard: () => void;
}

export const QuizEngine: React.FC<QuizEngineProps> = ({
  attempt,
  questions,
  lang,
  fontSizePx,
  bookmarks,
  showNegativeMarkingTip,
  onDismissTip,
  onUpdateAttempt,
  onToggleBookmark,
  onReportQuestion,
  onSubmitAttempt,
  onExitToDashboard,
}) => {
  const [paletteDrawerOpen, setPaletteDrawerOpen] = useState(false);
  const [confirmSubmitOpen, setConfirmSubmitOpen] = useState(false);
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [reportCategory, setReportCategory] = useState<
    'WRONG_ANSWER' | 'WRONG_EXPLANATION' | 'OUTDATED' | 'LANGUAGE_ISSUE' | 'OTHER'
  >('WRONG_ANSWER');
  const [reportNote, setReportNote] = useState('');
  const [reportSent, setReportSent] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const currentIndex = Math.min(Math.max(0, attempt.currentIndex), Math.max(0, questions.length - 1));
  const currentMcq = questions[currentIndex];
  const bookmarkedIds = new Set(bookmarks.map((b) => b.mcqId));

  useEffect(() => {
    if (!currentMcq) return;
    if (!attempt.visitedIds.includes(currentMcq.id)) {
      onUpdateAttempt({
        ...attempt,
        visitedIds: [...attempt.visitedIds, currentMcq.id],
      });
    }
  }, [currentIndex, currentMcq?.id]);

  if (!currentMcq) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center dark:border-slate-800 dark:bg-slate-900">
        <p className="text-sm text-slate-600 dark:text-slate-300">
          {lang === 'hi' ? 'चयनित फ़िल्टर के लिए कोई प्रश्न उपलब्ध नहीं है।' : 'No questions available for the selected filter.'}
        </p>
        <button
          type="button"
          onClick={onExitToDashboard}
          className="mt-4 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white"
        >
          {lang === 'hi' ? 'वापस जाएँ' : 'Go Back'}
        </button>
      </div>
    );
  }

  const selectedAnswer: AnswerValue = attempt.answers[currentMcq.id] ?? null;
  const isMarked = attempt.markedIds.includes(currentMcq.id);
  const isBookmarked = bookmarkedIds.has(currentMcq.id);

  const setAnswer = (val: AnswerValue) => {
    const nextAnswers = { ...attempt.answers };
    if (val === null) {
      delete nextAnswers[currentMcq.id];
    } else {
      nextAnswers[currentMcq.id] = val;
    }
    onUpdateAttempt({
      ...attempt,
      answers: nextAnswers,
    });
  };

  const toggleMarkForReview = () => {
    const exists = attempt.markedIds.includes(currentMcq.id);
    const nextMarked = exists
      ? attempt.markedIds.filter((id) => id !== currentMcq.id)
      : [...attempt.markedIds, currentMcq.id];
    onUpdateAttempt({
      ...attempt,
      markedIds: nextMarked,
    });
  };

  const jumpToQuestion = (idx: number) => {
    const target = questions[idx];
    if (!target) return;
    const nextVisited = attempt.visitedIds.includes(target.id)
      ? attempt.visitedIds
      : [...attempt.visitedIds, target.id];
    onUpdateAttempt({
      ...attempt,
      currentIndex: idx,
      visitedIds: nextVisited,
    });
    setPaletteDrawerOpen(false);
  };

  // Summary counts for confirmation dialog
  let answeredCount = 0;
  let optionECount = 0;
  let unansweredCount = 0;
  let notVisitedCount = 0;
  for (const q of questions) {
    const ans = attempt.answers[q.id];
    const visited = attempt.visitedIds.includes(q.id);
    if (ans === 4) optionECount++;
    else if (ans !== null && ans !== undefined) answeredCount++;
    else if (visited) unansweredCount++;
    else notVisitedCount++;
  }

  const handleConfirmSubmit = async () => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    const consumed = Math.max(0, attempt.durationSeconds - attempt.remainingSeconds);
    await onSubmitAttempt({
      ...attempt,
      timeConsumedSeconds: consumed,
    });
    setIsSubmitting(false);
    setConfirmSubmitOpen(false);
  };

  const optionsText =
    lang === 'en' && currentMcq.optionsEn.every((o) => o.trim().length > 0)
      ? currentMcq.optionsEn
      : currentMcq.optionsHi;

  const questionText =
    lang === 'en' && currentMcq.questionEn.trim().length > 0
      ? currentMcq.questionEn
      : currentMcq.questionHi;

  const paletteContent = (
    <div>
      <div className="flex items-center justify-between border-b border-slate-200 pb-3 dark:border-slate-800">
        <h3 className="text-sm font-bold text-slate-900 dark:text-white">
          {lang === 'hi' ? 'प्रश्न पैलेट' : 'Question Palette'}
        </h3>
        <span className="font-mono text-xs text-slate-500 tabular-nums">
          {answeredCount + optionECount}/{questions.length}
        </span>
      </div>

      {/* Dual-coded legend (color + symbol/text — never hue alone) */}
      <div className="mt-3 grid grid-cols-2 gap-2 text-[11px] text-slate-600 dark:text-slate-300">
        <div className="flex items-center gap-1.5">
          <span className="inline-flex h-5 w-5 items-center justify-center rounded bg-emerald-600 text-[10px] font-bold text-white">
            ✓
          </span>
          <span>{lang === 'hi' ? 'उत्तरित' : 'Answered'}</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="inline-flex h-5 w-5 items-center justify-center rounded bg-slate-600 text-[10px] font-bold text-white">
            E
          </span>
          <span>{lang === 'hi' ? 'विकल्प E (0)' : 'Option E (0)'}</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="inline-flex h-5 w-5 items-center justify-center rounded bg-amber-500 text-[10px] font-bold text-white">
            ★
          </span>
          <span>{lang === 'hi' ? 'समीक्षा (Mark)' : 'Marked'}</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="inline-flex h-5 w-5 items-center justify-center rounded border border-rose-400 bg-rose-50 text-[10px] font-bold text-rose-700 dark:bg-rose-950/50 dark:text-rose-300">
            –
          </span>
          <span>{lang === 'hi' ? 'अनुत्तरित' : 'Unanswered'}</span>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-5 gap-2">
        {questions.map((q, idx) => {
          const ans = attempt.answers[q.id];
          const marked = attempt.markedIds.includes(q.id);
          const visited = attempt.visitedIds.includes(q.id);
          const isCurrent = idx === currentIndex;

          let cls =
            'border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300';
          if (ans === 4 && marked) {
            cls = 'border-amber-500 bg-slate-600 text-white';
          } else if (ans === 4) {
            cls = 'border-slate-600 bg-slate-600 text-white';
          } else if (ans !== null && ans !== undefined && marked) {
            cls = 'border-amber-400 bg-emerald-600 text-white ring-2 ring-amber-400';
          } else if (ans !== null && ans !== undefined) {
            cls = 'border-emerald-600 bg-emerald-600 text-white';
          } else if (marked) {
            cls = 'border-amber-500 bg-amber-500 text-white';
          } else if (visited) {
            cls = 'border-rose-300 bg-rose-50 text-rose-700 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-300';
          }

          return (
            <button
              key={q.id}
              type="button"
              onClick={() => jumpToQuestion(idx)}
              className={`relative flex h-10 items-center justify-center rounded-lg border font-mono text-xs font-semibold tabular-nums transition-transform ${cls} ${
                isCurrent ? 'ring-2 ring-blue-600 ring-offset-1 dark:ring-offset-slate-900' : ''
              }`}
            >
              {idx + 1}
              {marked ? (
                <span className="absolute -right-1 -top-1 text-[9px] leading-none text-amber-300">★</span>
              ) : null}
            </button>
          );
        })}
      </div>
    </div>
  );

  return (
    <div className="space-y-4">
      {/* Top Test Bar (NO ADS inside active test per §19.2) */}
      <div className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white/95 px-4 py-3 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/95">
        <div className="min-w-0">
          <p className="truncate text-xs font-medium text-slate-500 dark:text-slate-400">
            {lang === 'hi' ? attempt.titleHi : attempt.titleEn} · +{attempt.markingSnapshot.positiveMarks} / −
            {attempt.markingSnapshot.negativeDeduction.toFixed(2)}
          </p>
          <p className="font-mono text-sm font-bold text-slate-900 dark:text-white tabular-nums">
            {lang === 'hi'
              ? `प्रश्न ${currentIndex + 1} / ${questions.length}`
              : `Question ${currentIndex + 1} / ${questions.length}`}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 dark:border-slate-800 dark:bg-slate-950">
            <CountdownTimer
              remainingSeconds={attempt.remainingSeconds}
              paused={attempt.paused}
              onTick={() =>
                onUpdateAttempt({
                  ...attempt,
                  remainingSeconds: Math.max(0, attempt.remainingSeconds - 1),
                })
              }
              onTimeUp={() => {
                if (!isSubmitting) handleConfirmSubmit();
              }}
            />
            <button
              type="button"
              onClick={() => onUpdateAttempt({ ...attempt, paused: !attempt.paused })}
              aria-label={attempt.paused ? 'Resume' : 'Pause'}
              className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-200 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              {attempt.paused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
            </button>
          </div>

          <button
            type="button"
            onClick={() => setPaletteDrawerOpen(true)}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 lg:hidden dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
          >
            <Grid3X3 className="h-4 w-4" />
            <span>{lang === 'hi' ? 'पैलेट' : 'Palette'}</span>
          </button>

          <button
            type="button"
            onClick={() => setConfirmSubmitOpen(true)}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 whitespace-nowrap"
          >
            <Send className="h-3.5 w-3.5" />
            <span>{lang === 'hi' ? 'सबमिट करें' : 'Submit'}</span>
          </button>
        </div>
      </div>

      {/* 1-Minute Warning */}
      {attempt.remainingSeconds <= 60 && attempt.remainingSeconds > 0 ? (
        <div className="flex items-center gap-2 rounded-xl border border-rose-300 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-200">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>
            {lang === 'hi'
              ? 'अंतिम 1 मिनट शेष! समय समाप्त होते ही टेस्ट स्वतः सबमिट हो जाएगा।'
              : 'Less than 1 minute remaining! The test will auto-submit at 00:00.'}
          </span>
        </div>
      ) : null}

      {showNegativeMarkingTip ? (
        <CoachMarkBanner
          title={lang === 'hi' ? 'विकल्प E (अनुत्तरित) का सही उपयोग' : 'About Option E (Not Attempted)'}
          body={
            lang === 'hi'
              ? 'यदि आप किसी प्रश्न का उत्तर नहीं देना चाहते तो विकल्प E चुनें — इससे 0 अंक मिलेंगे और नकारात्मक अंकन से सुरक्षा होगी। "उत्तर हटाएँ" (Clear) प्रश्न को अन-अटेम्प्टेड छोड़ता है।'
              : 'Selecting Option E records the question as Not Attempted (0 marks) per RPSC 5-option rules. "Clear Answer" leaves it Unanswered.'
          }
          dismissLabel={lang === 'hi' ? 'समझ गया' : 'Got it'}
          onDismiss={onDismissTip}
        />
      ) : null}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Question Card */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900 lg:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
            <div className="text-xs text-slate-500 dark:text-slate-400">
              <span>{CHAPTER_MAP[currentMcq.chapterId].shortHi}</span>
              <span aria-hidden="true"> · </span>
              <span>{currentMcq.topicHi}</span>
              <span aria-hidden="true"> · </span>
              <span className="capitalize">{currentMcq.difficulty}</span>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => onToggleBookmark(currentMcq)}
                className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                  isBookmarked
                    ? 'border-blue-500 bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300'
                    : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:text-slate-300'
                }`}
              >
                {isBookmarked ? <BookmarkCheck className="h-3.5 w-3.5" /> : <Bookmark className="h-3.5 w-3.5" />}
                <span>{lang === 'hi' ? 'बुकमार्क' : 'Save'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setReportSent(false);
                  setReportNote('');
                  setReportModalOpen(true);
                }}
                className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:text-slate-300"
              >
                <Flag className="h-3.5 w-3.5" />
                <span>{lang === 'hi' ? 'रिपोर्ट' : 'Report'}</span>
              </button>
            </div>
          </div>

          <p
            className="font-devanagari mt-5 font-semibold text-slate-900 dark:text-slate-100"
            style={{ fontSize: `${Math.max(15, fontSizePx + 1)}px` }}
          >
            {currentIndex + 1}. {questionText}
          </p>

          {/* 5-Option Radio List (A-D + E Not Attempted) */}
          <div className="mt-5 space-y-2.5">
            {([0, 1, 2, 3] as const).map((idx) => {
              const letter = ['A', 'B', 'C', 'D'][idx];
              const isSelected = selectedAnswer === idx;
              return (
                <button
                  key={letter}
                  type="button"
                  onClick={() => setAnswer(idx)}
                  className={`flex min-h-[52px] w-full items-center gap-3.5 rounded-xl border px-4 py-3 text-left transition-colors ${
                    isSelected
                      ? 'border-blue-600 bg-blue-50/80 dark:border-blue-500 dark:bg-blue-950/40'
                      : 'border-slate-200 bg-white hover:border-blue-300 dark:border-slate-800 dark:bg-slate-950/40 dark:hover:border-slate-700'
                  }`}
                >
                  <span
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border font-mono text-xs font-bold ${
                      isSelected
                        ? 'border-blue-600 bg-blue-600 text-white'
                        : 'border-slate-300 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
                    }`}
                  >
                    {letter}
                  </span>
                  <span
                    className="font-devanagari text-slate-900 dark:text-slate-100"
                    style={{ fontSize: `${fontSizePx}px` }}
                  >
                    {optionsText[idx]}
                  </span>
                </button>
              );
            })}

            {/* Option E: Selectable Not Attempted */}
            <button
              type="button"
              onClick={() => setAnswer(4)}
              className={`flex min-h-[52px] w-full items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left transition-colors ${
                selectedAnswer === 4
                  ? 'border-slate-700 bg-slate-100 dark:border-slate-400 dark:bg-slate-800'
                  : 'border-dashed border-slate-300 bg-slate-50/70 hover:border-slate-400 dark:border-slate-700 dark:bg-slate-950/30'
              }`}
            >
              <span className="flex items-center gap-3.5">
                <span
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border font-mono text-xs font-bold ${
                    selectedAnswer === 4
                      ? 'border-slate-700 bg-slate-800 text-white dark:border-slate-200 dark:bg-slate-200 dark:text-slate-900'
                      : 'border-slate-300 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                  }`}
                >
                  E
                </span>
                <span className="font-devanagari text-sm font-medium text-slate-700 dark:text-slate-200">
                  {lang === 'hi' ? 'अनुत्तरित (Not Attempted)' : 'Not Attempted (Option E)'}
                </span>
              </span>
              <span className="font-mono text-xs text-slate-500 tabular-nums">0</span>
            </button>
          </div>

          {/* Action Bar */}
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setAnswer(null)}
                disabled={selectedAnswer === null}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <Eraser className="h-3.5 w-3.5" />
                <span>{lang === 'hi' ? 'उत्तर हटाएँ' : 'Clear Answer'}</span>
              </button>
              <button
                type="button"
                onClick={toggleMarkForReview}
                className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-medium transition-colors ${
                  isMarked
                    ? 'border-amber-500 bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300'
                    : 'border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                <span>★ {isMarked ? (lang === 'hi' ? 'समीक्षा चिह्नित' : 'Marked') : (lang === 'hi' ? 'समीक्षा के लिए चिह्नित' : 'Mark for Review')}</span>
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={currentIndex === 0}
                onClick={() => jumpToQuestion(currentIndex - 1)}
                className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-800 dark:text-slate-200"
              >
                <ChevronLeft className="h-4 w-4" />
                <span>{lang === 'hi' ? 'पिछला' : 'Prev'}</span>
              </button>
              {currentIndex < questions.length - 1 ? (
                <button
                  type="button"
                  onClick={() => jumpToQuestion(currentIndex + 1)}
                  className="inline-flex min-h-[40px] items-center gap-1 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-700"
                >
                  <span>{lang === 'hi' ? 'अगला' : 'Next'}</span>
                  <ChevronRight className="h-4 w-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmSubmitOpen(true)}
                  className="inline-flex min-h-[40px] items-center gap-1 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
                >
                  <span>{lang === 'hi' ? 'सबमिट समीक्षा' : 'Review & Submit'}</span>
                </button>
              )}
            </div>
          </div>
        </section>

        {/* Desktop Side Palette */}
        <aside className="hidden rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 lg:col-span-4 lg:block self-start sticky top-24">
          {paletteContent}
        </aside>
      </div>

      {/* Pause Overlay */}
      {attempt.paused ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-2xl border border-slate-800 bg-slate-900 p-6 text-center text-white">
            <h3 className="text-lg font-bold">
              {lang === 'hi' ? 'टेस्ट रोका गया है (Paused)' : 'Test Paused'}
            </h3>
            <p className="mt-2 text-xs text-slate-300">
              {lang === 'hi'
                ? 'आपके सभी उत्तर सुरक्षित रूप से सेव हैं। तैयार होने पर पुनः शुरू करें।'
                : 'All answers are auto-saved locally. Resume whenever ready.'}
            </p>
            <div className="mt-5 flex flex-col gap-2">
              <button
                type="button"
                onClick={() => onUpdateAttempt({ ...attempt, paused: false })}
                className="min-h-[44px] rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
              >
                {lang === 'hi' ? 'टेस्ट पुनः शुरू करें' : 'Resume Test'}
              </button>
              <button
                type="button"
                onClick={onExitToDashboard}
                className="min-h-[40px] rounded-xl border border-slate-700 px-4 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800"
              >
                {lang === 'hi' ? 'ड्राफ़्ट सुरक्षित रखकर बाहर आएँ' : 'Save Draft & Exit'}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Mobile Palette Bottom Sheet */}
      {paletteDrawerOpen ? (
        <div className="fixed inset-0 z-50 flex items-end bg-black/50 backdrop-blur-xs lg:hidden">
          <div className="w-full max-h-[80vh] overflow-y-auto rounded-t-3xl border-t border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-3 flex justify-end">
              <button
                type="button"
                onClick={() => setPaletteDrawerOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {paletteContent}
          </div>
        </div>
      ) : null}

      {/* Submission Confirmation Modal */}
      {confirmSubmitOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">
              {lang === 'hi' ? 'टेस्ट सबमिट करने की पुष्टि करें' : 'Confirm Test Submission'}
            </h3>
            <div className="mt-4 space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm dark:border-slate-800 dark:bg-slate-950">
              <div className="flex justify-between">
                <span className="text-slate-600 dark:text-slate-300">{lang === 'hi' ? 'उत्तरित (A–D)' : 'Answered (A–D)'}</span>
                <span className="font-mono font-bold tabular-nums">{answeredCount}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600 dark:text-slate-300">{lang === 'hi' ? 'विकल्प E (अनुत्तरित)' : 'Option E (Not Attempted)'}</span>
                <span className="font-mono font-bold tabular-nums">{optionECount}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600 dark:text-slate-300">{lang === 'hi' ? 'देखे गए पर अनुत्तरित' : 'Unanswered (Visited)'}</span>
                <span className="font-mono font-bold tabular-nums">{unansweredCount}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600 dark:text-slate-300">{lang === 'hi' ? 'समीक्षा हेतु चिह्नित' : 'Marked for Review'}</span>
                <span className="font-mono font-bold tabular-nums">{attempt.markedIds.length}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600 dark:text-slate-300">{lang === 'hi' ? 'नहीं देखे गए' : 'Not Visited'}</span>
                <span className="font-mono font-bold tabular-nums">{notVisitedCount}</span>
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmSubmitOpen(false)}
                className="min-h-[42px] rounded-xl px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                {lang === 'hi' ? 'टेस्ट पर लौटें' : 'Return to Test'}
              </button>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={handleConfirmSubmit}
                className="min-h-[42px] rounded-xl bg-blue-600 px-5 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
              >
                {isSubmitting
                  ? lang === 'hi'
                    ? 'सबमिट हो रहा है...'
                    : 'Submitting...'
                  : lang === 'hi'
                  ? 'अंतिम सबमिट'
                  : 'Confirm Submit'}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Report Issue Modal */}
      {reportModalOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              {lang === 'hi' ? 'प्रश्न त्रुटि रिपोर्ट करें' : 'Report Question Issue'}
            </h3>
            {reportSent ? (
              <div className="mt-4">
                <p className="text-sm text-emerald-700 dark:text-emerald-400">
                  {lang === 'hi'
                    ? 'धन्यवाद! आपकी रिपोर्ट एडमिन समीक्षा कतार में भेज दी गई है।'
                    : 'Thank you! Your report has been queued for Admin review.'}
                </p>
                <button
                  type="button"
                  onClick={() => setReportModalOpen(false)}
                  className="mt-4 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white"
                >
                  {lang === 'hi' ? 'ठीक है' : 'Close'}
                </button>
              </div>
            ) : (
              <>
                <select
                  value={reportCategory}
                  onChange={(e) => setReportCategory(e.target.value as typeof reportCategory)}
                  className="mt-3 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-800 dark:bg-slate-950"
                >
                  <option value="WRONG_ANSWER">{lang === 'hi' ? 'गलत प्रश्न या उत्तर' : 'Wrong question or answer'}</option>
                  <option value="WRONG_EXPLANATION">{lang === 'hi' ? 'गलत व्याख्या' : 'Incorrect explanation'}</option>
                  <option value="OUTDATED">{lang === 'hi' ? 'पुरानी / अद्यतन न हुई जानकारी' : 'Outdated information'}</option>
                  <option value="LANGUAGE_ISSUE">{lang === 'hi' ? 'हिन्दी / अंग्रेज़ी भाषा त्रुटि' : 'Language / translation issue'}</option>
                  <option value="OTHER">{lang === 'hi' ? 'अन्य' : 'Other'}</option>
                </select>
                <textarea
                  rows={3}
                  value={reportNote}
                  onChange={(e) => setReportNote(e.target.value)}
                  placeholder={lang === 'hi' ? 'संक्षिप्त विवरण लिखें (वैकल्पिक)...' : 'Optional note...'}
                  className="mt-3 w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs dark:border-slate-800 dark:bg-slate-950"
                />
                <div className="mt-4 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setReportModalOpen(false)}
                    className="rounded-xl px-4 py-2 text-xs font-medium text-slate-600 dark:text-slate-300"
                  >
                    {lang === 'hi' ? 'रद्द करें' : 'Cancel'}
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await onReportQuestion(currentMcq, reportCategory, reportNote);
                      setReportSent(true);
                    }}
                    className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white"
                  >
                    {lang === 'hi' ? 'रिपोर्ट भेजें' : 'Submit Report'}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
};
