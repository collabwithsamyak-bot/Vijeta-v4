import React, { useEffect, useMemo, useState } from 'react';
import { BookOpen, Clock, FileText, Play, Search, X } from 'lucide-react';
import { CHAPTERS, CHAPTER_MAP } from '../constants/taxonomy.ts';
import type {
  ChapterId,
  ChapterMeta,
  DifficultyLevel,
  Language,
  McqItem,
  NoteItem,
} from '../types/vijeta.ts';

interface SearchResponse {
  chapters: ChapterMeta[];
  questions: McqItem[];
  notes: NoteItem[];
  suggestedTopics: string[];
}

interface GlobalSearchModalProps {
  open: boolean;
  lang: Language;
  isOffline: boolean;
  localMcqs: McqItem[];
  localNotes: NoteItem[];
  recentSearches: string[];
  onClose: () => void;
  onSaveRecentSearch: (term: string) => void;
  onStartTopicDrill: (chapterId: ChapterId, topicHi?: string) => void;
  onPracticeSingleQuestion: (mcq: McqItem) => void;
  onOpenNotesChapter: (chapterId: ChapterId) => void;
}

export const GlobalSearchModal: React.FC<GlobalSearchModalProps> = ({
  open,
  lang,
  isOffline,
  localMcqs,
  localNotes,
  recentSearches,
  onClose,
  onSaveRecentSearch,
  onStartTopicDrill,
  onPracticeSingleQuestion,
  onOpenNotesChapter,
}) => {
  const [query, setQuery] = useState('');
  const [chapterFilter, setChapterFilter] = useState<string>('all');
  const [difficultyFilter, setDifficultyFilter] = useState<DifficultyLevel | 'all'>('all');
  const [serverResults, setServerResults] = useState<SearchResponse | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  useEffect(() => {
    if (!open || isOffline) {
      setServerResults(null);
      return;
    }
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        setLoading(true);
        const params = new URLSearchParams();
        if (query.trim()) params.set('q', query.trim());
        if (chapterFilter !== 'all') params.set('chapterId', chapterFilter);
        if (difficultyFilter !== 'all') params.set('difficulty', difficultyFilter);
        const res = await fetch(`/api/content/search?${params.toString()}`, {
          signal: controller.signal,
        });
        if (res.ok) {
          const data = (await res.json()) as SearchResponse;
          setServerResults(data);
        }
      } catch {
        // Fallback to local index seamlessly
      } finally {
        setLoading(false);
      }
    }, 180);

    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [open, query, chapterFilter, difficultyFilter, isOffline]);

  const fallbackResults = useMemo<SearchResponse>(() => {
    const q = query.trim().toLowerCase();
    const chapters = CHAPTERS.filter((c) => {
      if (chapterFilter !== 'all' && c.id !== chapterFilter) return false;
      if (!q) return true;
      return (
        c.titleHi.toLowerCase().includes(q) ||
        c.titleEn.toLowerCase().includes(q) ||
        c.subtitleHi.toLowerCase().includes(q) ||
        c.subtitleEn.toLowerCase().includes(q)
      );
    });
    const questions = localMcqs
      .filter((m) => {
        if (chapterFilter !== 'all' && m.chapterId !== chapterFilter) return false;
        if (difficultyFilter !== 'all' && m.difficulty !== difficultyFilter) return false;
        if (!q) return true;
        return (
          m.questionHi.toLowerCase().includes(q) ||
          m.questionEn.toLowerCase().includes(q) ||
          m.topicHi.toLowerCase().includes(q) ||
          m.explanationHi.toLowerCase().includes(q)
        );
      })
      .slice(0, 20);
    const notes = localNotes
      .filter((n) => {
        if (chapterFilter !== 'all' && n.chapterId !== chapterFilter) return false;
        if (!q) return true;
        return (
          n.titleHi.toLowerCase().includes(q) ||
          n.contentHi.toLowerCase().includes(q) ||
          n.topicHi.toLowerCase().includes(q)
        );
      })
      .slice(0, 20);
    const suggestedTopics = Array.from(new Set(localMcqs.map((m) => m.topicHi))).slice(0, 8);
    return { chapters, questions, notes, suggestedTopics };
  }, [query, chapterFilter, difficultyFilter, localMcqs, localNotes]);

  if (!open) return null;

  const activeData = !isOffline && serverResults ? serverResults : fallbackResults;
  const hasQuery = query.trim().length > 0;
  const hasResults =
    activeData.chapters.length > 0 ||
    activeData.questions.length > 0 ||
    activeData.notes.length > 0;

  const commitSearchTerm = (term: string) => {
    setQuery(term);
    if (term.trim()) onSaveRecentSearch(term);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={lang === 'hi' ? 'ग्लोबल खोज' : 'Global Search'}
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/55 p-4 pt-12 sm:pt-16 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="flex max-h-[82vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search Input Header */}
        <div className="flex items-center gap-3 border-b border-slate-200 px-4 py-3.5 dark:border-slate-800">
          <Search className="h-4 w-4 text-slate-400 shrink-0" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && query.trim()) {
                onSaveRecentSearch(query);
              }
            }}
            placeholder={
              lang === 'hi'
                ? 'अध्याय, टॉपिक, प्रश्न या नोट्स खोजें (हिन्दी / English)...'
                : 'Search chapters, topics, MCQs, or notes...'
            }
            className="w-full bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-slate-100"
          />
          {query ? (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="rounded-lg px-2 py-1 text-xs text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              {lang === 'hi' ? 'साफ़' : 'Clear'}
            </button>
          ) : null}
          <button
            type="button"
            onClick={onClose}
            aria-label={lang === 'hi' ? 'बंद करें' : 'Close'}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Filters Row */}
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 bg-slate-50/70 px-4 py-2.5 dark:border-slate-800 dark:bg-slate-950/40">
          <select
            value={chapterFilter}
            onChange={(e) => setChapterFilter(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
          >
            <option value="all">{lang === 'hi' ? 'सभी अध्याय' : 'All Chapters'}</option>
            {CHAPTERS.map((c) => (
              <option key={c.id} value={c.id}>
                {lang === 'hi' ? c.shortHi : c.shortEn}
              </option>
            ))}
          </select>

          <select
            value={difficultyFilter}
            onChange={(e) => setDifficultyFilter(e.target.value as DifficultyLevel | 'all')}
            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
          >
            <option value="all">{lang === 'hi' ? 'सभी स्तर' : 'All Difficulty'}</option>
            <option value="easy">{lang === 'hi' ? 'सरल' : 'Easy'}</option>
            <option value="medium">{lang === 'hi' ? 'मध्यम' : 'Medium'}</option>
            <option value="hard">{lang === 'hi' ? 'कठिन' : 'Hard'}</option>
          </select>

          {loading ? (
            <span className="ml-auto text-[11px] text-slate-400">
              {lang === 'hi' ? 'खोज रहा है...' : 'Searching...'}
            </span>
          ) : isOffline ? (
            <span className="ml-auto text-[11px] text-amber-600 dark:text-amber-400">
              {lang === 'hi' ? 'ऑफ़लाइन कैश में खोज' : 'Searching offline cache'}
            </span>
          ) : null}
        </div>

        {/* Results Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-5">
          {!hasQuery && recentSearches.length > 0 ? (
            <section>
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400">
                <Clock className="h-3.5 w-3.5" />
                <span>{lang === 'hi' ? 'हाल की खोजें' : 'Recent Searches'}</span>
              </div>
              <div className="mt-2 flex flex-wrap gap-2">
                {recentSearches.map((term) => (
                  <button
                    key={term}
                    type="button"
                    onClick={() => setQuery(term)}
                    className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-blue-400 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300"
                  >
                    {term}
                  </button>
                ))}
              </div>
            </section>
          ) : null}

          {!hasResults ? (
            <div className="py-8 text-center">
              <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                {lang === 'hi' ? 'कोई सटीक परिणाम नहीं मिला' : 'No matching results'}
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {lang === 'hi'
                  ? 'नीचे दिए गए लोकप्रिय राजस्थान GK टॉपिक चुनकर देखें:'
                  : 'Try one of these Rajasthan GK topics:'}
              </p>
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                {activeData.suggestedTopics.map((topic) => (
                  <button
                    key={topic}
                    type="button"
                    onClick={() => commitSearchTerm(topic)}
                    className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-blue-600 hover:bg-blue-50 dark:border-slate-800 dark:bg-slate-950 dark:text-blue-400"
                  >
                    {topic}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <>
              {/* Chapters */}
              {activeData.chapters.length > 0 ? (
                <section>
                  <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    {lang === 'hi' ? 'अध्याय (Chapters)' : 'Chapters'}
                  </h3>
                  <div className="mt-2 grid gap-2 sm:grid-cols-2">
                    {activeData.chapters.map((ch) => (
                      <div
                        key={ch.id}
                        className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/50 p-3 dark:border-slate-800 dark:bg-slate-950/50"
                      >
                        <div className="min-w-0">
                          <p className="font-devanagari truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                            {lang === 'hi' ? ch.titleHi : ch.titleEn}
                          </p>
                          <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                            {lang === 'hi' ? ch.subtitleHi : ch.subtitleEn}
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              onOpenNotesChapter(ch.id);
                              onClose();
                            }}
                            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                          >
                            {lang === 'hi' ? 'नोट्स' : 'Notes'}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              onStartTopicDrill(ch.id);
                              onClose();
                            }}
                            className="rounded-lg bg-blue-600 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-blue-700"
                          >
                            {lang === 'hi' ? 'अभ्यास' : 'Quiz'}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              ) : null}

              {/* Questions */}
              {activeData.questions.length > 0 ? (
                <section>
                  <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    {lang === 'hi'
                      ? `प्रश्न (${activeData.questions.length})`
                      : `Questions (${activeData.questions.length})`}
                  </h3>
                  <div className="mt-2 space-y-2">
                    {activeData.questions.slice(0, 8).map((q) => (
                      <div
                        key={q.id}
                        className="flex items-start justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-950/40"
                      >
                        <div className="min-w-0">
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            {CHAPTER_MAP[q.chapterId].shortHi} · {q.topicHi} ·{' '}
                            <span className="capitalize">{q.difficulty}</span>
                          </p>
                          <p className="font-devanagari mt-1 text-sm font-medium text-slate-900 dark:text-slate-100">
                            {lang === 'en' && q.questionEn.trim() ? q.questionEn : q.questionHi}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            if (query.trim()) onSaveRecentSearch(query);
                            onPracticeSingleQuestion(q);
                            onClose();
                          }}
                          className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-blue-50 px-2.5 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100 dark:bg-blue-950/50 dark:text-blue-300"
                        >
                          <Play className="h-3 w-3" />
                          <span>{lang === 'hi' ? 'हल करें' : 'Solve'}</span>
                        </button>
                      </div>
                    ))}
                  </div>
                </section>
              ) : null}

              {/* Notes */}
              {activeData.notes.length > 0 ? (
                <section>
                  <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    {lang === 'hi'
                      ? `नोट्स (${activeData.notes.length})`
                      : `Notes (${activeData.notes.length})`}
                  </h3>
                  <div className="mt-2 space-y-2">
                    {activeData.notes.slice(0, 8).map((n) => (
                      <button
                        key={n.id}
                        type="button"
                        onClick={() => {
                          if (query.trim()) onSaveRecentSearch(query);
                          onOpenNotesChapter(n.chapterId);
                          onClose();
                        }}
                        className="flex w-full items-start justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3 text-left hover:border-blue-400 dark:border-slate-800 dark:bg-slate-950/40"
                      >
                        <div className="min-w-0">
                          <p className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                            <FileText className="h-3 w-3 text-blue-600" />
                            <span>
                              {CHAPTER_MAP[n.chapterId].shortHi} · {n.topicHi}
                            </span>
                          </p>
                          <p className="font-devanagari mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100">
                            {n.titleHi}
                          </p>
                          <p className="font-devanagari mt-0.5 line-clamp-2 text-xs text-slate-600 dark:text-slate-300">
                            {n.contentHi}
                          </p>
                        </div>
                        <BookOpen className="mt-1 h-4 w-4 shrink-0 text-slate-400" />
                      </button>
                    ))}
                  </div>
                </section>
              ) : null}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
