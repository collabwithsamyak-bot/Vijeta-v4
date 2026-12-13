import React from 'react';
import { BookmarkMinus, Play, Trash2 } from 'lucide-react';
import { CHAPTER_MAP } from '../constants/taxonomy.ts';
import type { BookmarkRecord, Language, McqItem, MistakeRecord } from '../types/vijeta.ts';
import { EmptyState } from './Primitives.tsx';

export const MistakeBookView: React.FC<{
  lang: Language;
  mistakes: MistakeRecord[];
  mcqs: McqItem[];
  onStartMistakeDrill: () => void;
  onNavigatePractice: () => void;
}> = ({ lang, mistakes, mcqs, onStartMistakeDrill, onNavigatePractice }) => {
  const mcqMap = new Map(mcqs.map((m) => [m.id, m]));
  const active = mistakes.filter((m) => !m.resolved);
  const resolvedCount = mistakes.filter((m) => m.resolved).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            {lang === 'hi' ? 'मिस्टेक बुक (Mistake Book)' : 'Mistake Book'}
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {lang === 'hi'
              ? 'गलत उत्तर दिए गए प्रश्न यहाँ जुड़ते हैं। एक बार सही उत्तर देते ही वे सक्रिय सूची से हट जाते हैं (ऐतिहासिक रिकॉर्ड सुरक्षित रहता है)।'
              : 'Incorrect questions appear here. Answering a question correctly once resolves it from the active list while keeping analytics history.'}
          </p>
        </div>

        {active.length > 0 ? (
          <button
            type="button"
            onClick={onStartMistakeDrill}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-blue-600 px-5 py-2 text-xs font-semibold text-white hover:bg-blue-700 self-start sm:self-auto whitespace-nowrap"
          >
            <Play className="h-4 w-4" />
            <span>{lang === 'hi' ? `मिस्टेक अभ्यास (${active.length} प्रश्न)` : `Practice Mistakes (${active.length})`}</span>
          </button>
        ) : null}
      </div>

      <div className="grid grid-cols-2 gap-3 sm:max-w-md">
        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs text-slate-500 dark:text-slate-400">{lang === 'hi' ? 'सक्रिय त्रुटियाँ' : 'Active Mistakes'}</p>
          <p className="mt-1 font-mono text-2xl font-bold text-amber-600 tabular-nums">{active.length}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs text-slate-500 dark:text-slate-400">{lang === 'hi' ? 'सुधारी गईं' : 'Resolved'}</p>
          <p className="mt-1 font-mono text-2xl font-bold text-emerald-600 tabular-nums">{resolvedCount}</p>
        </div>
      </div>

      {active.length === 0 ? (
        <EmptyState
          title={lang === 'hi' ? 'कोई सक्रिय त्रुटि नहीं है' : 'No Active Mistakes'}
          description={
            lang === 'hi'
              ? 'अभ्यास टेस्ट में गलत होने वाले प्रश्न स्वतः यहाँ दिखाई देंगे।'
              : 'Questions answered incorrectly in quizzes will automatically appear here for targeted revision.'
          }
          actionLabel={lang === 'hi' ? 'अभ्यास केंद्र खोलें' : 'Go to Practice'}
          onAction={onNavigatePractice}
        />
      ) : (
        <div className="space-y-3">
          {active.map((m) => {
            const q = mcqMap.get(m.mcqId);
            if (!q) return null;
            return (
              <div
                key={m.mcqId}
                className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                  <span>
                    {CHAPTER_MAP[m.chapterId].shortHi} · {m.topicHi}
                  </span>
                  <span className="font-mono tabular-nums text-rose-600 dark:text-rose-400">
                    {lang === 'hi' ? `${m.wrongCount} बार गलत` : `${m.wrongCount}x wrong`}
                  </span>
                </div>
                <p className="font-devanagari mt-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {q.questionHi}
                </p>
                <p className="font-devanagari mt-2 text-xs text-emerald-700 dark:text-emerald-400">
                  <strong>{lang === 'hi' ? 'सही उत्तर: ' : 'Correct: '}</strong>
                  {q.optionsHi[q.correctIndex]}
                </p>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export const BookmarksView: React.FC<{
  lang: Language;
  bookmarks: BookmarkRecord[];
  mcqs: McqItem[];
  onRemoveBookmark: (mcqId: string) => void;
  onPracticeBookmarks: () => void;
  onNavigatePractice: () => void;
}> = ({ lang, bookmarks, mcqs, onRemoveBookmark, onPracticeBookmarks, onNavigatePractice }) => {
  const mcqMap = new Map(mcqs.map((m) => [m.id, m]));

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            {lang === 'hi' ? 'बुकमार्क प्रश्न (Bookmarks)' : 'Bookmarked Questions'}
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {lang === 'hi'
              ? 'रिवीजन के लिए सहेजे गए महत्वपूर्ण प्रश्न।'
              : 'Saved questions for quick revision.'}
          </p>
        </div>
        {bookmarks.length > 0 ? (
          <button
            type="button"
            onClick={onPracticeBookmarks}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-blue-600 px-5 py-2 text-xs font-semibold text-white hover:bg-blue-700 self-start sm:self-auto"
          >
            <Play className="h-4 w-4" />
            <span>{lang === 'hi' ? `सहेजे प्रश्न हल करें (${bookmarks.length})` : `Practice Saved (${bookmarks.length})`}</span>
          </button>
        ) : null}
      </div>

      {bookmarks.length === 0 ? (
        <EmptyState
          title={lang === 'hi' ? 'अभी कोई प्रश्न बुकमार्क नहीं है' : 'No Bookmarked Questions'}
          description={
            lang === 'hi'
              ? 'टेस्ट या परिणाम समीक्षा के दौरान किसी भी प्रश्न को बुकमार्क करें।'
              : 'Tap the Bookmark button on any MCQ during a test or review.'
          }
          actionLabel={lang === 'hi' ? 'अभ्यास शुरू करें' : 'Explore Practice'}
          onAction={onNavigatePractice}
        />
      ) : (
        <div className="space-y-3">
          {bookmarks.map((b) => {
            const q = mcqMap.get(b.mcqId);
            return (
              <div
                key={b.mcqId}
                className="flex items-start justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
              >
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {CHAPTER_MAP[b.chapterId].shortHi} · {b.topicHi}
                  </p>
                  <p className="font-devanagari mt-1.5 text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {q?.questionHi ?? b.previewHi}
                  </p>
                  {q ? (
                    <p className="font-devanagari mt-2 text-xs text-slate-600 dark:text-slate-300">
                      {q.explanationHi}
                    </p>
                  ) : null}
                </div>
                <button
                  type="button"
                  onClick={() => onRemoveBookmark(b.mcqId)}
                  aria-label="Remove bookmark"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 text-slate-500 hover:bg-rose-50 hover:text-rose-600 dark:border-slate-800"
                >
                  {bookmarks.length > 0 ? <Trash2 className="h-4 w-4" /> : <BookmarkMinus className="h-4 w-4" />}
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
