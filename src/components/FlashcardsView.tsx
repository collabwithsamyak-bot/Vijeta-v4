import React, { useMemo, useState } from 'react';
import { Download, RotateCw, Shuffle } from 'lucide-react';
import { CHAPTERS, CHAPTER_MAP } from '../constants/taxonomy.ts';
import type { ChapterId, FlashcardItem, FlashcardSelfRating, Language } from '../types/vijeta.ts';
import type { CachedChapterPack } from '../utils/storage.ts';
import { EmptyState } from './Primitives.tsx';

interface FlashcardsViewProps {
  lang: Language;
  starterCards: FlashcardItem[];
  cachedPacks: Partial<Record<ChapterId, CachedChapterPack>>;
  ratings: FlashcardSelfRating[];
  downloadingChapter: ChapterId | null;
  isOffline: boolean;
  onDownloadChapter: (chapterId: ChapterId) => void;
  onRateCard: (card: FlashcardItem, rating: 'easy' | 'medium' | 'hard') => void;
}

const DAILY_CARD_TARGET = 20;

export const FlashcardsView: React.FC<FlashcardsViewProps> = ({
  lang,
  starterCards,
  cachedPacks,
  ratings,
  downloadingChapter,
  isOffline,
  onDownloadChapter,
  onRateCard,
}) => {
  const [selectedChapter, setSelectedChapter] = useState<ChapterId | 'all'>('all');
  const [shuffleNonce, setShuffleNonce] = useState(1);
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);

  const deck = useMemo(() => {
    const allCached = Object.values(cachedPacks).flatMap((p) => p?.flashcards ?? []);
    const byId = new Map<string, FlashcardItem>();
    [...starterCards, ...allCached].forEach((c) => byId.set(c.id, c));
    const filtered = Array.from(byId.values()).filter((c) =>
      selectedChapter === 'all' ? true : c.chapterId === selectedChapter
    );
    // Launch default: random selection (SM-2 deferred per Blueprint §0 & §14)
    const copy = [...filtered];
    let seed = shuffleNonce * 9301 + 49297;
    for (let i = copy.length - 1; i > 0; i--) {
      seed = (seed * 9301 + 49297) % 233280;
      const j = seed % (i + 1);
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }, [starterCards, cachedPacks, selectedChapter, shuffleNonce]);

  const todayPrefix = new Date().toISOString().slice(0, 10);
  const reviewedToday = ratings.filter((r) => r.ratedAt.startsWith(todayPrefix)).length;
  const currentCard = deck[index % Math.max(1, deck.length)];

  const handleRate = (rating: 'easy' | 'medium' | 'hard') => {
    if (!currentCard) return;
    onRateCard(currentCard, rating);
    setFlipped(false);
    setIndex((prev) => (prev + 1) % Math.max(1, deck.length));
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            {lang === 'hi' ? 'फ्लैशकार्ड्स अभ्यास' : 'Flashcards'}
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {lang === 'hi'
              ? 'रैंडम चयन · प्रतिदिन 20 कार्ड लक्ष्य · स्व-मूल्यांकन (सरल / मध्यम / कठिन)'
              : 'Random card selection · 20 cards/day target · Self-assessment'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setShuffleNonce((n) => n + 1);
            setIndex(0);
            setFlipped(false);
          }}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 self-start sm:self-auto"
        >
          <Shuffle className="h-3.5 w-3.5" />
          <span>{lang === 'hi' ? 'कार्ड शफल करें' : 'Shuffle Deck'}</span>
        </button>
      </div>

      {/* Daily 20-card progress */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between text-xs">
          <span className="font-medium text-slate-700 dark:text-slate-300">
            {lang === 'hi' ? 'आज के फ्लैशकार्ड्स' : 'Today’s Flashcard Progress'}
          </span>
          <span className="font-mono font-bold text-blue-600 dark:text-blue-400 tabular-nums">
            {reviewedToday} / {DAILY_CARD_TARGET}
          </span>
        </div>
        <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
          <div
            className="h-full rounded-full bg-blue-600 transition-all duration-300"
            style={{ width: `${Math.min(100, (reviewedToday / DAILY_CARD_TARGET) * 100)}%` }}
          />
        </div>
      </div>

      {/* Chapter Filter */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              setSelectedChapter('all');
              setIndex(0);
              setFlipped(false);
            }}
            className={`min-h-[38px] rounded-xl border px-3 py-1.5 text-xs font-medium ${
              selectedChapter === 'all'
                ? 'border-blue-600 bg-blue-600 text-white'
                : 'border-slate-200 bg-white text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
            }`}
          >
            {lang === 'hi' ? 'सभी अध्याय' : 'All'}
          </button>
          {CHAPTERS.map((ch) => (
            <button
              key={ch.id}
              type="button"
              onClick={() => {
                setSelectedChapter(ch.id);
                setIndex(0);
                setFlipped(false);
              }}
              className={`min-h-[38px] rounded-xl border px-3 py-1.5 text-xs font-medium ${
                selectedChapter === ch.id
                  ? 'border-blue-600 bg-blue-600 text-white'
                  : 'border-slate-200 bg-white text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
              }`}
            >
              {lang === 'hi' ? ch.shortHi : ch.shortEn}
            </button>
          ))}
        </div>

        {selectedChapter !== 'all' && !cachedPacks[selectedChapter] ? (
          <button
            type="button"
            disabled={isOffline || downloadingChapter === selectedChapter}
            onClick={() => onDownloadChapter(selectedChapter)}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-blue-600 px-3 py-1.5 text-xs font-medium text-blue-600 hover:bg-blue-50 disabled:opacity-50 dark:text-blue-400"
          >
            <Download className="h-3.5 w-3.5" />
            <span>{lang === 'hi' ? 'पूरा डेक डाउनलोड' : 'Load Full Deck'}</span>
          </button>
        ) : null}
      </div>

      {!currentCard ? (
        <EmptyState
          title={lang === 'hi' ? 'कोई फ्लैशकार्ड उपलब्ध नहीं' : 'No Flashcards Loaded'}
          description={
            lang === 'hi'
              ? 'इस अध्याय का पैक डाउनलोड करें या सभी अध्याय चुनें।'
              : 'Download this chapter pack or switch to All Chapters.'
          }
        />
      ) : (
        <div className="space-y-4">
          <div
            role="button"
            tabIndex={0}
            onClick={() => setFlipped((f) => !f)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                setFlipped((f) => !f);
              }
            }}
            className="flex min-h-[280px] cursor-pointer flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 transition-transform active:scale-[0.99] dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span>
                {CHAPTER_MAP[currentCard.chapterId].shortHi} · {currentCard.topicHi}
              </span>
              <span className="font-mono tabular-nums">
                {(index % deck.length) + 1} / {deck.length}
              </span>
            </div>

            <div className="my-6 text-center">
              <p className="text-[11px] font-medium uppercase tracking-wider text-blue-600 dark:text-blue-400">
                {flipped
                  ? lang === 'hi'
                    ? 'उत्तर / व्याख्या'
                    : 'Answer'
                  : lang === 'hi'
                  ? 'प्रश्न (पलटने के लिए टैप करें)'
                  : 'Prompt (Tap to Flip)'}
              </p>
              <p className="font-devanagari mt-3 text-lg font-semibold leading-relaxed text-slate-900 dark:text-white sm:text-xl">
                {flipped
                  ? lang === 'en' && currentCard.backEn
                    ? currentCard.backEn
                    : currentCard.backHi
                  : lang === 'en' && currentCard.frontEn
                  ? currentCard.frontEn
                  : currentCard.frontHi}
              </p>
            </div>

            <div className="flex items-center justify-center gap-1.5 text-xs text-slate-400">
              <RotateCw className="h-3.5 w-3.5" />
              <span>{lang === 'hi' ? 'कार्ड पलटें' : 'Flip card'}</span>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <button
              type="button"
              onClick={() => handleRate('hard')}
              className="min-h-[46px] rounded-xl border border-rose-200 bg-rose-50/70 px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-300"
            >
              {lang === 'hi' ? 'कठिन (Hard)' : 'Hard'}
            </button>
            <button
              type="button"
              onClick={() => handleRate('medium')}
              className="min-h-[46px] rounded-xl border border-amber-200 bg-amber-50/70 px-3 py-2 text-xs font-semibold text-amber-800 hover:bg-amber-100 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-300"
            >
              {lang === 'hi' ? 'मध्यम (Medium)' : 'Medium'}
            </button>
            <button
              type="button"
              onClick={() => handleRate('easy')}
              className="min-h-[46px] rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-300"
            >
              {lang === 'hi' ? 'सरल (Easy)' : 'Easy'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
