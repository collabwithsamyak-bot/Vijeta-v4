import React, { useMemo, useState } from 'react';
import { ArrowLeft, BookOpen, Download, Search } from 'lucide-react';
import { CHAPTERS, CHAPTER_MAP } from '../constants/taxonomy.ts';
import type { ChapterId, Language, NoteItem, NotesReadingMode } from '../types/vijeta.ts';
import type { CachedChapterPack } from '../utils/storage.ts';
import { EmptyState, SegmentedControl } from './Primitives.tsx';

interface NotesViewProps {
  lang: Language;
  fontSizePx: number;
  readingMode: NotesReadingMode;
  starterNotes: NoteItem[];
  cachedPacks: Partial<Record<ChapterId, CachedChapterPack>>;
  downloadingChapter: ChapterId | null;
  isOffline: boolean;
  onChangeFontSize: (size: number) => void;
  onChangeReadingMode: (mode: NotesReadingMode) => void;
  onLoadFullChapter: (chapterId: ChapterId) => void;
  onNoteOpened: (chapterId: ChapterId, topicHi: string) => void;
}

export const NotesView: React.FC<NotesViewProps> = ({
  lang,
  fontSizePx,
  readingMode,
  starterNotes,
  cachedPacks,
  downloadingChapter,
  isOffline,
  onChangeFontSize,
  onChangeReadingMode,
  onLoadFullChapter,
  onNoteOpened,
}) => {
  const [selectedChapter, setSelectedChapter] = useState<ChapterId>('bhugol');
  const [selectedTopic, setSelectedTopic] = useState<string>('all');
  const [query, setQuery] = useState('');
  const [activeNote, setActiveNote] = useState<NoteItem | null>(null);

  const chapterPack = cachedPacks[selectedChapter];
  const notesPool = useMemo(() => {
    if (chapterPack && chapterPack.notes.length > 0) return chapterPack.notes;
    return starterNotes.filter((n) => n.chapterId === selectedChapter);
  }, [chapterPack, starterNotes, selectedChapter]);

  const topics = useMemo(() => {
    const s = new Set<string>();
    notesPool.forEach((n) => s.add(n.topicHi));
    return Array.from(s);
  }, [notesPool]);

  const filteredNotes = useMemo(() => {
    const q = query.trim().toLowerCase();
    return notesPool.filter((n) => {
      if (selectedTopic !== 'all' && n.topicHi !== selectedTopic) return false;
      if (!q) return true;
      return (
        n.titleHi.toLowerCase().includes(q) ||
        n.contentHi.toLowerCase().includes(q) ||
        n.topicHi.toLowerCase().includes(q) ||
        n.titleEn.toLowerCase().includes(q)
      );
    });
  }, [notesPool, selectedTopic, query]);

  if (activeNote) {
    const isComfortable = readingMode === 'comfortable';
    return (
      <article className="mx-auto max-w-3xl space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setActiveNote(null)}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>{lang === 'hi' ? 'सभी नोट्स' : 'All Notes'}</span>
          </button>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-800 dark:bg-slate-900">
              <button
                type="button"
                onClick={() => onChangeFontSize(Math.max(13, fontSizePx - 1))}
                className="min-h-[32px] rounded-lg px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                A−
              </button>
              <span className="px-2 font-mono text-xs text-slate-500 tabular-nums">{fontSizePx}px</span>
              <button
                type="button"
                onClick={() => onChangeFontSize(Math.min(24, fontSizePx + 1))}
                className="min-h-[32px] rounded-lg px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                A+
              </button>
            </div>
            <SegmentedControl<NotesReadingMode>
              value={readingMode}
              onChange={onChangeReadingMode}
              options={[
                { value: 'normal', label: lang === 'hi' ? 'सामान्य' : 'Normal' },
                { value: 'comfortable', label: lang === 'hi' ? 'सहज पठन' : 'Comfortable' },
              ]}
            />
          </div>
        </div>

        <div
          className={`rounded-2xl border border-slate-200 dark:border-slate-800 ${
            isComfortable
              ? 'bg-amber-50/40 p-6 sm:p-8 dark:bg-slate-900'
              : 'bg-white p-5 sm:p-7 dark:bg-slate-900'
          }`}
        >
          <p className="text-xs font-medium text-blue-600 dark:text-blue-400">
            {CHAPTER_MAP[activeNote.chapterId].titleHi} · {activeNote.topicHi}
          </p>
          <h1 className="font-devanagari mt-2 text-xl font-bold text-slate-900 dark:text-white sm:text-2xl">
            {lang === 'en' && activeNote.titleEn ? activeNote.titleEn : activeNote.titleHi}
          </h1>
          <div
            className={`font-devanagari mt-5 whitespace-pre-line text-slate-800 dark:text-slate-200 ${
              isComfortable ? 'leading-loose tracking-wide' : 'leading-relaxed'
            }`}
            style={{ fontSize: `${fontSizePx}px` }}
          >
            {lang === 'en' && activeNote.contentEn ? activeNote.contentEn : activeNote.contentHi}
          </div>
        </div>
      </article>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            {lang === 'hi' ? 'राजस्थान GK अध्ययन नोट्स' : 'Rajasthan GK Study Notes'}
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {lang === 'hi'
              ? 'अध्याय → टॉपिक क्रम में प्रमाणित संक्षिप्त नोट्स व तथ्य (पठन स्क्रीन पर कोई विज्ञापन नहीं)'
              : 'Structured Chapter → Topic revision notes and one-liners (ad-free reading)'}
          </p>
        </div>
        {!chapterPack ? (
          <button
            type="button"
            disabled={isOffline || downloadingChapter === selectedChapter}
            onClick={() => onLoadFullChapter(selectedChapter)}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50 self-start sm:self-auto"
          >
            <Download className="h-4 w-4" />
            <span>
              {downloadingChapter === selectedChapter
                ? lang === 'hi'
                  ? 'पूरा अध्याय लोड हो रहा है...'
                  : 'Loading Chapter...'
                : lang === 'hi'
                ? `${CHAPTER_MAP[selectedChapter].shortHi} के सभी नोट्स डाउनलोड करें`
                : `Load All ${CHAPTER_MAP[selectedChapter].shortEn} Notes`}
            </span>
          </button>
        ) : (
          <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400 tabular-nums">
            {lang === 'hi'
              ? `${chapterPack.notes.length} नोट्स ऑफ़लाइन कैश में उपलब्ध`
              : `${chapterPack.notes.length} notes cached offline`}
          </span>
        )}
      </div>

      {/* Chapter Tabs */}
      <div className="flex flex-wrap gap-2">
        {CHAPTERS.map((ch) => {
          const active = ch.id === selectedChapter;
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
                  ? 'border-blue-600 bg-blue-600 text-white'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
              }`}
            >
              {lang === 'hi' ? ch.shortHi : ch.shortEn}
            </button>
          );
        })}
      </div>

      {/* Search & Topic Filter */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={lang === 'hi' ? 'नोट्स में खोजें (हिन्दी या English)...' : 'Search notes...'}
            className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-4 text-sm text-slate-900 focus:border-blue-500 focus:outline-none dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100"
          />
        </div>
        <select
          value={selectedTopic}
          onChange={(e) => setSelectedTopic(e.target.value)}
          className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-medium text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
        >
          <option value="all">{lang === 'hi' ? 'सभी टॉपिक' : 'All Topics'}</option>
          {topics.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
      </div>

      {/* Notes List */}
      {filteredNotes.length === 0 ? (
        <EmptyState
          title={lang === 'hi' ? 'कोई नोट नहीं मिला' : 'No matching notes'}
          description={
            lang === 'hi'
              ? 'खोज शब्द बदलें या इस अध्याय का पूरा पैक डाउनलोड करें।'
              : 'Try another keyword or load the full chapter pack.'
          }
          actionLabel={!chapterPack && !isOffline ? (lang === 'hi' ? 'अध्याय पैक डाउनलोड करें' : 'Download Chapter Pack') : undefined}
          onAction={!chapterPack && !isOffline ? () => onLoadFullChapter(selectedChapter) : undefined}
        />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {filteredNotes.slice(0, 60).map((note) => (
            <button
              key={note.id}
              type="button"
              onClick={() => {
                setActiveNote(note);
                onNoteOpened(note.chapterId, note.topicHi);
              }}
              className="flex flex-col items-start rounded-2xl border border-slate-200 bg-white p-4 text-left hover:border-blue-400 transition-colors dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex w-full items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                <span className="truncate">{note.topicHi}</span>
                <BookOpen className="h-3.5 w-3.5 shrink-0 text-blue-600 dark:text-blue-400" />
              </div>
              <h3 className="font-devanagari mt-1.5 line-clamp-1 text-sm font-bold text-slate-900 dark:text-slate-100">
                {note.titleHi}
              </h3>
              <p className="font-devanagari mt-1 line-clamp-2 text-xs text-slate-600 dark:text-slate-300">
                {note.contentHi}
              </p>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
