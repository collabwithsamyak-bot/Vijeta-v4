import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { CHAPTERS, normalizeChapterId } from '../src/constants/taxonomy.ts';
import type {
  AdminRole,
  AdminStagingItem,
  AnnouncementItem,
  AuditLogEntry,
  ChapterId,
  ChapterPackPayload,
  ChapterPackSummary,
  ContentManifest,
  DifficultyLevel,
  FlashcardItem,
  LeaderboardEntry,
  McqItem,
  NoteItem,
  PyqPatternBlueprint,
  QuestionReport,
  QuizAttempt,
} from '../src/types/vijeta.ts';
import { SEED_MCQS, type ServerMcqRecord } from './data/seedMcqs.ts';

const DATA_DIR = path.resolve(process.cwd(), 'server', 'data');
const MCQS_FILE = path.join(DATA_DIR, 'mcqs_bank.json');
const STAGING_FILE = path.join(DATA_DIR, 'staging_queue.json');
const REPORTS_FILE = path.join(DATA_DIR, 'reports_queue.json');
const AUDIT_FILE = path.join(DATA_DIR, 'audit_logs.json');
const ATTEMPTS_FILE = path.join(DATA_DIR, 'attempts_store.json');
const BLUEPRINTS_FILE = path.join(DATA_DIR, 'pyq_blueprints.json');
const PACK_VERSIONS_FILE = path.join(DATA_DIR, 'pack_versions.json');
const EXTRA_NOTES_FILE = path.join(DATA_DIR, 'extra_notes.json');
const EXTRA_CARDS_FILE = path.join(DATA_DIR, 'extra_flashcards.json');

export interface ServerFlashcardRecord extends FlashcardItem {
  status: 'APPROVED';
  sourceBook: string;
}

export interface ServerNoteRecord extends NoteItem {
  status: 'APPROVED';
  sourceBook: string;
}

export interface SubmittedAttemptRecord {
  attempt: QuizAttempt;
  displayName: string;
  photoInitials: string;
  leaderboardOptIn: boolean;
}

export function normalizeStemForDedup(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function sha256Hex(input: string): string {
  return crypto.createHash('sha256').update(input, 'utf8').digest('hex');
}

export function jaccardSimilarity(a: string, b: string): number {
  const tokensA = new Set(normalizeStemForDedup(a).split(' ').filter((w) => w.length > 1));
  const tokensB = new Set(normalizeStemForDedup(b).split(' ').filter((w) => w.length > 1));
  if (tokensA.size === 0 || tokensB.size === 0) return 0;
  let intersection = 0;
  for (const t of tokensA) {
    if (tokensB.has(t)) intersection++;
  }
  const union = tokensA.size + tokensB.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

function inferTopicFromNote(chapterId: ChapterId, titleHi: string): { topicHi: string; topicEn: string } {
  const t = titleHi.toLowerCase();
  if (chapterId === 'itihas') {
    if (t.includes('सभ्यता') || t.includes('कालीबंगा') || t.includes('आहड़') || t.includes('बैराठ'))
      return { topicHi: 'प्राचीन सभ्यताएँ', topicEn: 'Ancient Civilizations' };
    if (t.includes('1857') || t.includes('क्रांति') || t.includes('छावनी'))
      return { topicHi: '1857 की क्रांति', topicEn: 'Revolt of 1857' };
    if (t.includes('किसान') || t.includes('बिजौलिया') || t.includes('प्रजामंडल'))
      return { topicHi: 'किसान एवं प्रजामंडल आंदोलन', topicEn: 'Peasant & Praja Mandal Movements' };
    if (t.includes('एकीकरण') || t.includes('मत्स्य'))
      return { topicHi: 'राजस्थान का एकीकरण', topicEn: 'Integration of Rajasthan' };
    return { topicHi: 'राजवंश एवं ऐतिहासिक घटनाएँ', topicEn: 'Dynasties & Historical Events' };
  }
  if (chapterId === 'bhugol') {
    if (t.includes('संभाग') || t.includes('जिला') || t.includes('सीमा') || t.includes('विस्तार'))
      return { topicHi: 'संभाग, स्थिति एवं विस्तार', topicEn: 'Divisions & Extent' };
    if (t.includes('नदी') || t.includes('अपवाह') || t.includes('झील') || t.includes('बांध') || t.includes('नहर'))
      return { topicHi: 'अपवाह तंत्र, झीलें एवं सिंचाई', topicEn: 'Drainage, Lakes & Irrigation' };
    if (t.includes('अरावली') || t.includes('मरुस्थल') || t.includes('पठार') || t.includes('चोटी'))
      return { topicHi: 'भौतिक प्रदेश', topicEn: 'Physiographic Regions' };
    if (t.includes('जलवायु') || t.includes('वर्षा') || t.includes('मृदा') || t.includes('मिट्टी'))
      return { topicHi: 'जलवायु एवं मिट्टियाँ', topicEn: 'Climate & Soils' };
    if (t.includes('खनिज') || t.includes('वन') || t.includes('अभयारण्य') || t.includes('उद्यान'))
      return { topicHi: 'वन, वन्यजीव एवं खनिज', topicEn: 'Forests, Wildlife & Minerals' };
    return { topicHi: 'राजस्थान भूगोल विविध', topicEn: 'Geography Highlights' };
  }
  if (chapterId === 'kala_sanskriti') {
    if (t.includes('दुर्ग') || t.includes('किला') || t.includes('महल') || t.includes('हवेली') || t.includes('मंदिर'))
      return { topicHi: 'दुर्ग, मंदिर एवं स्थापत्य', topicEn: 'Forts, Temples & Architecture' };
    if (t.includes('चित्र') || t.includes('शैली') || t.includes('हस्तकला'))
      return { topicHi: 'चित्रकला एवं हस्तकला', topicEn: 'Paintings & Handicrafts' };
    if (t.includes('देवता') || t.includes('देवी') || t.includes('संत') || t.includes('संप्रदाय'))
      return { topicHi: 'लोक देवता, देवियाँ एवं संत', topicEn: 'Folk Deities & Saints' };
    if (t.includes('नृत्य') || t.includes('गीत') || t.includes('वाद्य') || t.includes('मेला') || t.includes('त्योहार'))
      return { topicHi: 'लोक नृत्य, वाद्य एवं मेले', topicEn: 'Folk Dances, Music & Fairs' };
    return { topicHi: 'राजस्थानी साहित्य एवं परंपरा', topicEn: 'Literature & Traditions' };
  }
  if (chapterId === 'rajvyavastha') {
    if (t.includes('राज्यपाल') || t.includes('मुख्यमंत्री') || t.includes('मंत्रिपरिषद'))
      return { topicHi: 'राज्य कार्यपालिका', topicEn: 'State Executive' };
    if (t.includes('विधानसभा') || t.includes('उच्च न्यायालय'))
      return { topicHi: 'विधानसभा एवं न्यायपालिका', topicEn: 'Legislature & Judiciary' };
    if (t.includes('पंचायत') || t.includes('नगर') || t.includes('73'))
      return { topicHi: 'पंचायती राज एवं नगरीय निकाय', topicEn: 'Panchayati Raj & Urban Bodies' };
    return { topicHi: 'संवैधानिक व सांविधिक आयोग', topicEn: 'Constitutional & Statutory Bodies' };
  }
  if (chapterId === 'arthvyavastha') {
    if (t.includes('जनगणना') || t.includes('साक्षरता') || t.includes('लिंगानुपात'))
      return { topicHi: 'जनगणना एवं जनसांख्यिकी', topicEn: 'Census & Demographics' };
    if (t.includes('ऊर्जा') || t.includes('सौर') || t.includes('पवन') || t.includes('तेल'))
      return { topicHi: 'ऊर्जा एवं पेट्रोलियम संसाधन', topicEn: 'Energy & Petroleum' };
    if (t.includes('कृषि') || t.includes('पशु') || t.includes('सिंचाई'))
      return { topicHi: 'कृषि, पशुधन एवं सिंचाई', topicEn: 'Agriculture & Livestock' };
    return { topicHi: 'उद्योग, योजनाएँ एवं आर्थिक समीक्षा', topicEn: 'Industries, Schemes & Economic Survey' };
  }
  return { topicHi: 'प्रमुख व्यक्तित्व, संस्थान एवं तथ्य', topicEn: 'Personalities, Institutions & Facts' };
}

function readJsonOrDefault<T>(filePath: string, fallback: T): T {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    const raw = fs.readFileSync(filePath, 'utf8');
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJsonAtomic(filePath: string, data: unknown): void {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const tmp = `${filePath}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmp, filePath);
}

class VijetaServerStore {
  private notes: ServerNoteRecord[] = [];
  private flashcards: ServerFlashcardRecord[] = [];
  private mcqs: ServerMcqRecord[] = [];
  private stagingQueue: AdminStagingItem[] = [];
  private reports: QuestionReport[] = [];
  private auditLogs: AuditLogEntry[] = [];
  private attempts: SubmittedAttemptRecord[] = [];
  private pyqBlueprints: PyqPatternBlueprint[] = [];
  private packVersions: Record<ChapterId, number> = {
    itihas: 1,
    bhugol: 1,
    kala_sanskriti: 1,
    rajvyavastha: 1,
    arthvyavastha: 1,
    samanya_gyan: 1,
  };
  private announcements: AnnouncementItem[] = [
    {
      id: 'ann_launch_v2',
      titleHi: 'VIJETA v2.0 — सटीक 5-विकल्प अभ्यास इंजन लाइव',
      titleEn: 'VIJETA v2.0 — Five-Option RPSC Test Engine Live',
      bodyHi: 'अब हर प्रश्न में विकल्प E (अनुत्तरित — 0 अंक) उपलब्ध है। ऑफलाइन अभ्यास के लिए अध्याय पैक डाउनलोड करें।',
      bodyEn: 'Every question now supports Option E (Not Attempted — 0 marks). Download chapter packs on demand for offline study.',
      publishedAt: '2026-12-10T08:00:00.000Z',
    },
    {
      id: 'ann_daily_streak',
      titleHi: 'दैनिक स्ट्रीक नियम: प्रतिदिन 10+ प्रश्न हल करें',
      titleEn: 'Daily Streak Rule: Solve 10+ Questions Daily',
      bodyHi: 'अपनी नियमितता बनाए रखने के लिए प्रतिदिन कम से कम 10 प्रश्न हल करें।',
      bodyEn: 'Solve at least 10 questions every day to maintain your weekly consistency streak.',
      publishedAt: '2026-12-08T08:00:00.000Z',
    },
  ];

  constructor() {
    this.initialize();
  }

  private initialize(): void {
    fs.mkdirSync(DATA_DIR, { recursive: true });

    // Load 1,015 real Rajasthan GK notes
    const rawNotesPath = path.join(DATA_DIR, 'raw_notes.json');
    const rawNotes = readJsonOrDefault<Array<Record<string, unknown>>>(rawNotesPath, []);
    const baseNotes: ServerNoteRecord[] = rawNotes
      .map((row, idx): ServerNoteRecord | null => {
        const chapterId = normalizeChapterId(String(row.subjectId ?? 'samanya_gyan'));
        const contentHi = String(row.content_hi ?? '').trim();
        const titleHi = String(row.title_hi ?? '').trim() || contentHi.slice(0, 56);
        if (!contentHi) return null;
        const { topicHi, topicEn } = inferTopicFromNote(chapterId, titleHi);
        return {
          id: `note_seed_${idx + 1}`,
          chapterId,
          topicHi,
          topicEn,
          titleHi,
          titleEn: String(row.title_en ?? '').trim() || `${topicEn} (${idx + 1})`,
          contentHi,
          contentEn: String(row.content_en ?? '').trim(),
          format: contentHi.length < 240 ? 'oneliner' : 'revision',
          updatedAt: '2026-12-01T09:00:00.000Z',
          status: 'APPROVED',
          sourceBook: 'VIJETA Verified Rajasthan GK Corpus',
        };
      })
      .filter((n): n is ServerNoteRecord => n !== null);

    const extraNotes = readJsonOrDefault<ServerNoteRecord[]>(EXTRA_NOTES_FILE, []);
    this.notes = [...baseNotes, ...extraNotes];

    // Load 1,320 real Rajasthan GK flashcards
    const rawCardsPath = path.join(DATA_DIR, 'raw_flashcards.json');
    const rawCards = readJsonOrDefault<Array<Record<string, unknown>>>(rawCardsPath, []);
    const baseCards: ServerFlashcardRecord[] = rawCards
      .map((row, idx): ServerFlashcardRecord | null => {
        const chapterId = normalizeChapterId(String(row.subjectId ?? 'samanya_gyan'));
        const frontHi = String(row.front_hi ?? '').trim();
        const backHi = String(row.back_hi ?? '').trim();
        if (!frontHi || !backHi) return null;
        const { topicHi } = inferTopicFromNote(chapterId, frontHi);
        return {
          id: `fc_seed_${idx + 1}`,
          chapterId,
          topicHi,
          frontHi,
          backHi,
          frontEn: String(row.front_en ?? '').trim(),
          backEn: String(row.back_en ?? '').trim(),
          updatedAt: '2026-12-01T09:00:00.000Z',
          status: 'APPROVED',
          sourceBook: 'VIJETA Verified Flashcard Corpus',
        };
      })
      .filter((c): c is ServerFlashcardRecord => c !== null);

    const extraCards = readJsonOrDefault<ServerFlashcardRecord[]>(EXTRA_CARDS_FILE, []);
    this.flashcards = [...baseCards, ...extraCards];

    // Load or seed MCQs
    const savedMcqs = readJsonOrDefault<ServerMcqRecord[] | null>(MCQS_FILE, null);
    if (savedMcqs && savedMcqs.length > 0) {
      this.mcqs = savedMcqs;
    } else {
      this.mcqs = SEED_MCQS.map((m) => ({
        ...m,
        stemHash: sha256Hex(normalizeStemForDedup(m.questionHi)),
      }));
      writeJsonAtomic(MCQS_FILE, this.mcqs);
    }

    this.stagingQueue = readJsonOrDefault<AdminStagingItem[]>(STAGING_FILE, []);
    this.reports = readJsonOrDefault<QuestionReport[]>(REPORTS_FILE, []);
    this.auditLogs = readJsonOrDefault<AuditLogEntry[]>(AUDIT_FILE, []);
    this.attempts = readJsonOrDefault<SubmittedAttemptRecord[]>(ATTEMPTS_FILE, []);
    this.pyqBlueprints = readJsonOrDefault<PyqPatternBlueprint[]>(BLUEPRINTS_FILE, []);
    this.packVersions = readJsonOrDefault<Record<ChapterId, number>>(PACK_VERSIONS_FILE, this.packVersions);
  }

  private toStudentMcq(m: ServerMcqRecord): McqItem {
    return {
      id: m.id,
      chapterId: m.chapterId,
      topicHi: m.topicHi,
      topicEn: m.topicEn,
      questionHi: m.questionHi,
      questionEn: m.questionEn,
      optionsHi: m.optionsHi,
      optionsEn: m.optionsEn,
      correctIndex: m.correctIndex,
      explanationHi: m.explanationHi,
      explanationEn: m.explanationEn,
      importantFactHi: m.importantFactHi,
      difficulty: m.difficulty,
      examRelevance: m.examRelevance,
      pyqFrequencyWeight: m.pyqFrequencyWeight,
      version: m.version,
      updatedAt: m.updatedAt,
    };
  }

  private toStudentNote(n: ServerNoteRecord): NoteItem {
    return {
      id: n.id,
      chapterId: n.chapterId,
      topicHi: n.topicHi,
      topicEn: n.topicEn,
      titleHi: n.titleHi,
      titleEn: n.titleEn,
      contentHi: n.contentHi,
      contentEn: n.contentEn,
      format: n.format,
      updatedAt: n.updatedAt,
    };
  }

  private toStudentFlashcard(f: ServerFlashcardRecord): FlashcardItem {
    return {
      id: f.id,
      chapterId: f.chapterId,
      topicHi: f.topicHi,
      frontHi: f.frontHi,
      backHi: f.backHi,
      frontEn: f.frontEn,
      backEn: f.backEn,
      updatedAt: f.updatedAt,
    };
  }

  getChapterPack(chapterId: ChapterId): ChapterPackPayload {
    const notes = this.notes.filter((n) => n.chapterId === chapterId).map((n) => this.toStudentNote(n));
    const flashcards = this.flashcards
      .filter((f) => f.chapterId === chapterId)
      .map((f) => this.toStudentFlashcard(f));
    const mcqs = this.mcqs.filter((m) => m.chapterId === chapterId).map((m) => this.toStudentMcq(m));
    const version = this.packVersions[chapterId] ?? 1;
    const contentPayload = { notes, flashcards, mcqs };
    const sha256 = sha256Hex(JSON.stringify(contentPayload));
    return {
      chapterId,
      version,
      sha256,
      notes,
      flashcards,
      mcqs,
      updatedAt: new Date().toISOString(),
    };
  }

  getManifest(): ContentManifest {
    const chapters: ChapterPackSummary[] = CHAPTERS.map((ch) => {
      const pack = this.getChapterPack(ch.id);
      const topicSet = new Set<string>();
      pack.mcqs.forEach((m) => topicSet.add(m.topicHi));
      pack.notes.forEach((n) => topicSet.add(n.topicHi));
      return {
        chapterId: ch.id,
        titleHi: ch.titleHi,
        titleEn: ch.titleEn,
        version: pack.version,
        sha256: pack.sha256,
        notesCount: pack.notes.length,
        flashcardsCount: pack.flashcards.length,
        mcqsCount: pack.mcqs.length,
        topics: Array.from(topicSet),
        updatedAt: pack.updatedAt,
      };
    });

    const manifestVersion = Object.values(this.packVersions).reduce((a, b) => a + b, 0);
    return {
      manifestVersion,
      generatedAt: new Date().toISOString(),
      chapters,
      announcements: this.announcements,
    };
  }

  getStarterPack(): {
    mcqs: McqItem[];
    notes: NoteItem[];
    flashcards: FlashcardItem[];
    sha256: string;
  } {
    // Thin initial starter set: all approved MCQs (compact) + 12 starter notes per chapter + 15 starter flashcards per chapter
    const mcqs = this.mcqs.map((m) => this.toStudentMcq(m));
    const notes: NoteItem[] = [];
    const flashcards: FlashcardItem[] = [];
    for (const ch of CHAPTERS) {
      notes.push(
        ...this.notes
          .filter((n) => n.chapterId === ch.id)
          .slice(0, 12)
          .map((n) => this.toStudentNote(n))
      );
      flashcards.push(
        ...this.flashcards
          .filter((f) => f.chapterId === ch.id)
          .slice(0, 15)
          .map((f) => this.toStudentFlashcard(f))
      );
    }
    const sha256 = sha256Hex(JSON.stringify({ mcqs, notes, flashcards }));
    return { mcqs, notes, flashcards, sha256 };
  }

  searchContent(query: string, chapterId?: string, difficulty?: string) {
    const q = query.trim().toLowerCase();
    const normChapter = chapterId && chapterId !== 'all' ? normalizeChapterId(chapterId) : null;

    const matchedChapters = CHAPTERS.filter((c) => {
      if (normChapter && c.id !== normChapter) return false;
      if (!q) return true;
      return (
        c.titleHi.toLowerCase().includes(q) ||
        c.titleEn.toLowerCase().includes(q) ||
        c.subtitleHi.toLowerCase().includes(q) ||
        c.subtitleEn.toLowerCase().includes(q)
      );
    });

    const matchedMcqs = this.mcqs
      .filter((m) => {
        if (normChapter && m.chapterId !== normChapter) return false;
        if (difficulty && difficulty !== 'all' && m.difficulty !== difficulty) return false;
        if (!q) return true;
        return (
          m.questionHi.toLowerCase().includes(q) ||
          m.questionEn.toLowerCase().includes(q) ||
          m.topicHi.toLowerCase().includes(q) ||
          m.topicEn.toLowerCase().includes(q) ||
          m.explanationHi.toLowerCase().includes(q)
        );
      })
      .slice(0, 25)
      .map((m) => this.toStudentMcq(m));

    const matchedNotes = this.notes
      .filter((n) => {
        if (normChapter && n.chapterId !== normChapter) return false;
        if (!q) return true;
        return (
          n.titleHi.toLowerCase().includes(q) ||
          n.contentHi.toLowerCase().includes(q) ||
          n.topicHi.toLowerCase().includes(q) ||
          n.titleEn.toLowerCase().includes(q)
        );
      })
      .slice(0, 25)
      .map((n) => this.toStudentNote(n));

    const topicSuggestions = Array.from(
      new Set(this.mcqs.map((m) => m.topicHi))
    ).slice(0, 8);

    return {
      chapters: matchedChapters,
      questions: matchedMcqs,
      notes: matchedNotes,
      suggestedTopics: topicSuggestions,
    };
  }

  checkDuplicateMcq(questionHi: string): { isDuplicate: boolean; similarityScore: number; warning: string | null } {
    const candidateHash = sha256Hex(normalizeStemForDedup(questionHi));
    for (const m of this.mcqs) {
      if (m.stemHash === candidateHash) {
        return {
          isDuplicate: true,
          similarityScore: 1,
          warning: `सटीक डुप्लीकेट मिला (${m.id}): "${m.questionHi.slice(0, 60)}..."`,
        };
      }
      const sim = jaccardSimilarity(questionHi, m.questionHi);
      if (sim >= 0.72) {
        return {
          isDuplicate: true,
          similarityScore: Number(sim.toFixed(2)),
          warning: `समान आशय वाला प्रश्न (${Math.round(sim * 100)}% समानता): "${m.questionHi.slice(0, 55)}..."`,
        };
      }
    }
    return { isDuplicate: false, similarityScore: 0, warning: null };
  }

  getNotesForGrounding(chapterId: ChapterId, limit = 8): ServerNoteRecord[] {
    return this.notes.filter((n) => n.chapterId === chapterId).slice(0, limit);
  }

  submitQuizAttempt(payload: {
    attempt: QuizAttempt;
    displayName: string;
    photoInitials: string;
    leaderboardOptIn: boolean;
  }): QuizAttempt {
    const existing = this.attempts.find((a) => a.attempt.id === payload.attempt.id);
    if (existing) {
      return existing.attempt;
    }

    const incoming = payload.attempt;
    const mcqMap = new Map(this.mcqs.map((m) => [m.id, m]));
    let correctCount = 0;
    let incorrectCount = 0;
    let optionECount = 0;
    let unansweredCount = 0;

    for (const qId of incoming.questionIds) {
      const mcq = mcqMap.get(qId);
      const ans = incoming.answers[qId];
      if (ans === 4) {
        optionECount++;
      } else if (ans === null || ans === undefined) {
        unansweredCount++;
      } else if (mcq && ans === mcq.correctIndex) {
        correctCount++;
      } else {
        incorrectCount++;
      }
    }

    const pos = incoming.markingSnapshot.positiveMarks;
    const neg = incoming.markingSnapshot.negativeDeduction;
    const positiveEarned = Number((correctCount * pos).toFixed(4));
    const negativeDeducted = Number((incorrectCount * neg).toFixed(4));
    const score = Number((positiveEarned - negativeDeducted).toFixed(2));
    const maxScore = Number((incoming.questionIds.length * pos).toFixed(2));
    const marksProtectedByE = Number((optionECount * neg).toFixed(2));

    // Calculate real cohort percentile ONLY when >= 5 valid comparable attempts exist
    const comparableScores = this.attempts
      .filter((a) => a.attempt.questionIds.length >= 5)
      .map((a) => (a.attempt.maxScore > 0 ? a.attempt.score / a.attempt.maxScore : 0));

    let percentile: number | null = null;
    if (comparableScores.length >= 5 && maxScore > 0) {
      const currentRatio = score / maxScore;
      const belowOrEqual = comparableScores.filter((r) => r <= currentRatio).length;
      percentile = Number(((belowOrEqual / comparableScores.length) * 100).toFixed(1));
    }

    const finalized: QuizAttempt = {
      ...incoming,
      status: 'COMPLETED',
      score,
      maxScore,
      positiveEarned,
      negativeDeducted,
      marksProtectedByE,
      correctCount,
      incorrectCount,
      optionECount,
      unansweredCount,
      completedAt: incoming.completedAt ?? new Date().toISOString(),
      percentile,
      cohortSize: comparableScores.length + 1,
      syncStatus: 'SYNCED',
    };

    this.attempts.unshift({
      attempt: finalized,
      displayName: payload.displayName.slice(0, 40) || 'VIJETA Learner',
      photoInitials: payload.photoInitials.slice(0, 2).toUpperCase() || 'VJ',
      leaderboardOptIn: payload.leaderboardOptIn,
    });
    if (this.attempts.length > 500) {
      this.attempts = this.attempts.slice(0, 500);
    }
    writeJsonAtomic(ATTEMPTS_FILE, this.attempts);
    return finalized;
  }

  getLeaderboard(currentUserName: string): LeaderboardEntry[] {
    const byUser = new Map<
      string,
      { displayName: string; photoInitials: string; solved: number; correct: number }
    >();

    for (const rec of this.attempts) {
      if (!rec.leaderboardOptIn) continue;
      const key = rec.displayName.trim().toLowerCase();
      const prev = byUser.get(key) ?? {
        displayName: rec.displayName,
        photoInitials: rec.photoInitials,
        solved: 0,
        correct: 0,
      };
      prev.solved += rec.attempt.correctCount + rec.attempt.incorrectCount;
      prev.correct += rec.attempt.correctCount;
      byUser.set(key, prev);
    }

    const eligible = Array.from(byUser.values())
      .filter((u) => u.solved >= 10)
      .map((u) => ({
        displayName: u.displayName,
        photoInitials: u.photoInitials,
        totalSolved: u.solved,
        accuracy: Number(((u.correct / u.solved) * 100).toFixed(1)),
        isCurrentUser: u.displayName.trim().toLowerCase() === currentUserName.trim().toLowerCase(),
      }))
      .sort((a, b) => b.accuracy - a.accuracy || b.totalSolved - a.totalSolved);

    return eligible.slice(0, 50).map((entry, idx) => ({
      ...entry,
      rank: idx + 1,
    }));
  }

  submitReport(report: Omit<QuestionReport, 'id' | 'status' | 'createdAt' | 'resolvedAt' | 'resolvedBy' | 'resolutionNote'>): QuestionReport {
    const created: QuestionReport = {
      ...report,
      id: `rep_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      status: 'PENDING',
      createdAt: new Date().toISOString(),
      resolvedAt: null,
      resolvedBy: null,
      resolutionNote: null,
    };
    this.reports.unshift(created);
    writeJsonAtomic(REPORTS_FILE, this.reports);
    return created;
  }

  // ==================== ADMIN OPERATIONS ====================
  private addAuditLog(actorRole: AdminRole, action: string, targetId: string, summary: string): void {
    const entry: AuditLogEntry = {
      id: `aud_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      actorRole,
      action,
      targetId,
      summary,
      createdAt: new Date().toISOString(),
    };
    this.auditLogs.unshift(entry);
    if (this.auditLogs.length > 200) {
      this.auditLogs = this.auditLogs.slice(0, 200);
    }
    writeJsonAtomic(AUDIT_FILE, this.auditLogs);
  }

  getAdminOverview() {
    const byChapter = CHAPTERS.map((ch) => ({
      chapterId: ch.id,
      titleHi: ch.titleHi,
      mcqsCount: this.mcqs.filter((m) => m.chapterId === ch.id).length,
      notesCount: this.notes.filter((n) => n.chapterId === ch.id).length,
      flashcardsCount: this.flashcards.filter((f) => f.chapterId === ch.id).length,
      packVersion: this.packVersions[ch.id] ?? 1,
    }));
    return {
      totals: {
        mcqs: this.mcqs.length,
        notes: this.notes.length,
        flashcards: this.flashcards.length,
        pendingQueue: this.stagingQueue.filter((i) => i.status === 'PENDING_REVIEW').length,
        pendingReports: this.reports.filter((r) => r.status === 'PENDING').length,
        attemptsLogged: this.attempts.length,
      },
      byChapter,
      pyqBlueprints: this.pyqBlueprints,
      auditLogs: this.auditLogs.slice(0, 30),
    };
  }

  stageGeneratedItems(items: AdminStagingItem[], actorRole: AdminRole): AdminStagingItem[] {
    this.stagingQueue = [...items, ...this.stagingQueue];
    writeJsonAtomic(STAGING_FILE, this.stagingQueue);
    this.addAuditLog(
      actorRole,
      'AI_STAGE_CONTENT',
      items[0]?.chapterId ?? 'mixed',
      `Staged ${items.length} AI-generated items for human review`
    );
    return items;
  }

  savePyqBlueprint(blueprint: PyqPatternBlueprint, actorRole: AdminRole): PyqPatternBlueprint {
    this.pyqBlueprints.unshift(blueprint);
    if (this.pyqBlueprints.length > 25) this.pyqBlueprints = this.pyqBlueprints.slice(0, 25);
    writeJsonAtomic(BLUEPRINTS_FILE, this.pyqBlueprints);
    this.addAuditLog(
      actorRole,
      'PYQ_PATTERN_ANALYZED',
      blueprint.id,
      `Analyzed ${blueprint.examName} (${blueprint.totalQuestionsAnalyzed} questions) for internal generation guidance`
    );
    return blueprint;
  }

  getStagingQueue(): AdminStagingItem[] {
    return this.stagingQueue;
  }

  approveStagingItem(
    id: string,
    actorRole: AdminRole,
    edits?: Partial<AdminStagingItem>
  ): { approved: AdminStagingItem; newPackVersion: number } | null {
    const idx = this.stagingQueue.findIndex((i) => i.id === id);
    if (idx === -1) return null;
    const item = { ...this.stagingQueue[idx], ...edits };

    if (item.itemType === 'MCQ') {
      const qHi = (item.questionHi ?? '').trim();
      const dup = this.checkDuplicateMcq(qHi);
      if (dup.isDuplicate && !edits?.questionHi) {
        throw new Error(`Duplicate blocked: ${dup.warning}`);
      }
      const newMcq: ServerMcqRecord = {
        id: `mcq_adm_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        chapterId: item.chapterId,
        topicHi: item.topicHi,
        topicEn: item.topicEn || item.topicHi,
        questionHi: qHi,
        questionEn: item.questionEn ?? '',
        optionsHi: item.optionsHi ?? ['', '', '', ''],
        optionsEn: item.optionsEn ?? ['', '', '', ''],
        correctIndex: item.correctIndex ?? 0,
        explanationHi: item.explanationHi ?? '',
        explanationEn: item.explanationEn ?? '',
        importantFactHi: item.importantFactHi ?? '',
        difficulty: item.difficulty,
        examRelevance: item.examRelevance,
        pyqFrequencyWeight: 4,
        version: 1,
        sourceBook: item.sourceBook || 'Admin Verified + Web Grounded',
        stemHash: sha256Hex(normalizeStemForDedup(qHi)),
        status: 'APPROVED',
        updatedAt: new Date().toISOString(),
      };
      this.mcqs.unshift(newMcq);
      writeJsonAtomic(MCQS_FILE, this.mcqs);
    } else {
      const newCard: ServerFlashcardRecord = {
        id: `fc_adm_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        chapterId: item.chapterId,
        topicHi: item.topicHi,
        frontHi: item.frontHi ?? '',
        backHi: item.backHi ?? '',
        frontEn: item.frontEn ?? '',
        backEn: item.backEn ?? '',
        updatedAt: new Date().toISOString(),
        status: 'APPROVED',
        sourceBook: item.sourceBook || 'Admin Verified Flashcard',
      };
      this.flashcards.unshift(newCard);
      const extraCards = readJsonOrDefault<ServerFlashcardRecord[]>(EXTRA_CARDS_FILE, []);
      extraCards.unshift(newCard);
      writeJsonAtomic(EXTRA_CARDS_FILE, extraCards);
    }

    item.status = 'APPROVED';
    item.reviewedBy = actorRole;
    item.reviewedAt = new Date().toISOString();
    this.stagingQueue[idx] = item;
    writeJsonAtomic(STAGING_FILE, this.stagingQueue);

    this.packVersions[item.chapterId] = (this.packVersions[item.chapterId] ?? 1) + 1;
    writeJsonAtomic(PACK_VERSIONS_FILE, this.packVersions);
    this.addAuditLog(actorRole, 'APPROVE_STAGED_ITEM', item.id, `Published ${item.itemType} into ${item.chapterId} (v${this.packVersions[item.chapterId]})`);

    return { approved: item, newPackVersion: this.packVersions[item.chapterId] };
  }

  rejectStagingItem(id: string, actorRole: AdminRole): AdminStagingItem | null {
    const idx = this.stagingQueue.findIndex((i) => i.id === id);
    if (idx === -1) return null;
    const item = {
      ...this.stagingQueue[idx],
      status: 'REJECTED' as const,
      reviewedBy: actorRole,
      reviewedAt: new Date().toISOString(),
    };
    this.stagingQueue[idx] = item;
    writeJsonAtomic(STAGING_FILE, this.stagingQueue);
    this.addAuditLog(actorRole, 'REJECT_STAGED_ITEM', item.id, `Rejected staged ${item.itemType}`);
    return item;
  }

  dryRunBulkImport(rawRecords: Array<Record<string, unknown>>) {
    let validCount = 0;
    let duplicateCount = 0;
    const errors: string[] = [];
    const acceptedPreview: Array<{ chapterId: ChapterId; topicHi: string; questionHi: string }> = [];

    rawRecords.forEach((row, idx) => {
      const qHi = String(row.questionHi ?? row.question_hi ?? '').trim();
      const opts = Array.isArray(row.optionsHi)
        ? row.optionsHi.map(String)
        : Array.isArray(row.options_hi)
        ? row.options_hi.map(String)
        : [];
      const ci = Number(row.correctIndex ?? -1);
      if (!qHi || opts.length !== 4 || !(ci >= 0 && ci <= 3)) {
        errors.push(`Row ${idx + 1}: Missing questionHi, 4 optionsHi, or valid correctIndex (0-3).`);
        return;
      }
      const dup = this.checkDuplicateMcq(qHi);
      if (dup.isDuplicate) {
        duplicateCount++;
        return;
      }
      validCount++;
      if (acceptedPreview.length < 5) {
        acceptedPreview.push({
          chapterId: normalizeChapterId(String(row.chapterId ?? row.subjectId ?? 'samanya_gyan')),
          topicHi: String(row.topicHi ?? row.topic_hi ?? 'विविध'),
          questionHi: qHi,
        });
      }
    });

    return {
      totalRows: rawRecords.length,
      validCount,
      duplicateCount,
      errorCount: errors.length,
      errors: errors.slice(0, 15),
      acceptedPreview,
    };
  }

  commitBulkImport(rawRecords: Array<Record<string, unknown>>, actorRole: AdminRole) {
    let committed = 0;
    let skippedDuplicates = 0;
    const touchedChapters = new Set<ChapterId>();

    for (const row of rawRecords) {
      const qHi = String(row.questionHi ?? row.question_hi ?? '').trim();
      const optsHi = Array.isArray(row.optionsHi)
        ? row.optionsHi.map(String)
        : Array.isArray(row.options_hi)
        ? row.options_hi.map(String)
        : [];
      const ci = Number(row.correctIndex ?? -1);
      if (!qHi || optsHi.length !== 4 || !(ci >= 0 && ci <= 3)) continue;
      if (this.checkDuplicateMcq(qHi).isDuplicate) {
        skippedDuplicates++;
        continue;
      }
      const chapterId = normalizeChapterId(String(row.chapterId ?? row.subjectId ?? 'samanya_gyan'));
      const optsEn = Array.isArray(row.optionsEn) ? row.optionsEn.map(String) : ['', '', '', ''];
      const rec: ServerMcqRecord = {
        id: `mcq_imp_${Date.now()}_${committed}`,
        chapterId,
        topicHi: String(row.topicHi ?? row.topic_hi ?? 'विविध'),
        topicEn: String(row.topicEn ?? row.topic_en ?? ''),
        questionHi: qHi,
        questionEn: String(row.questionEn ?? row.question_en ?? ''),
        optionsHi: [optsHi[0], optsHi[1], optsHi[2], optsHi[3]],
        optionsEn: [optsEn[0] ?? '', optsEn[1] ?? '', optsEn[2] ?? '', optsEn[3] ?? ''],
        correctIndex: ci,
        explanationHi: String(row.explanationHi ?? row.explanation_hi ?? ''),
        explanationEn: String(row.explanationEn ?? row.explanation_en ?? ''),
        importantFactHi: String(row.importantFactHi ?? ''),
        difficulty: (['easy', 'medium', 'hard'].includes(String(row.difficulty))
          ? String(row.difficulty)
          : 'medium') as DifficultyLevel,
        examRelevance: Array.isArray(row.examRelevance) ? row.examRelevance.map(String) : ['RPSC RAS', 'RSSB CET'],
        pyqFrequencyWeight: 4,
        version: 1,
        sourceBook: String(row.sourceBook ?? 'Admin Bulk Import'),
        stemHash: sha256Hex(normalizeStemForDedup(qHi)),
        status: 'APPROVED',
        updatedAt: new Date().toISOString(),
      };
      this.mcqs.unshift(rec);
      touchedChapters.add(chapterId);
      committed++;
    }

    if (committed > 0) {
      writeJsonAtomic(MCQS_FILE, this.mcqs);
      touchedChapters.forEach((cid) => {
        this.packVersions[cid] = (this.packVersions[cid] ?? 1) + 1;
      });
      writeJsonAtomic(PACK_VERSIONS_FILE, this.packVersions);
      this.addAuditLog(actorRole, 'BULK_IMPORT_COMMIT', 'mcqs_bank', `Imported ${committed} MCQs (${skippedDuplicates} duplicates skipped)`);
    }

    return { committed, skippedDuplicates, touchedChapters: Array.from(touchedChapters) };
  }

  getReports(): QuestionReport[] {
    return this.reports;
  }

  resolveReport(
    reportId: string,
    actorRole: AdminRole,
    action: 'RESOLVED' | 'DISMISSED',
    resolutionNote: string,
    mcqPatch?: { questionHi?: string; explanationHi?: string; correctIndex?: number }
  ): QuestionReport | null {
    const idx = this.reports.findIndex((r) => r.id === reportId);
    if (idx === -1) return null;
    const rep = this.reports[idx];

    if (action === 'RESOLVED' && mcqPatch) {
      const mIdx = this.mcqs.findIndex((m) => m.id === rep.mcqId);
      if (mIdx !== -1) {
        const existing = this.mcqs[mIdx];
        const updatedQ = mcqPatch.questionHi?.trim() || existing.questionHi;
        this.mcqs[mIdx] = {
          ...existing,
          questionHi: updatedQ,
          explanationHi: mcqPatch.explanationHi?.trim() || existing.explanationHi,
          correctIndex:
            typeof mcqPatch.correctIndex === 'number' && mcqPatch.correctIndex >= 0 && mcqPatch.correctIndex <= 3
              ? mcqPatch.correctIndex
              : existing.correctIndex,
          stemHash: sha256Hex(normalizeStemForDedup(updatedQ)),
          version: existing.version + 1,
          updatedAt: new Date().toISOString(),
        };
        writeJsonAtomic(MCQS_FILE, this.mcqs);
        this.packVersions[existing.chapterId] = (this.packVersions[existing.chapterId] ?? 1) + 1;
        writeJsonAtomic(PACK_VERSIONS_FILE, this.packVersions);
      }
    }

    const updated: QuestionReport = {
      ...rep,
      status: action,
      resolvedAt: new Date().toISOString(),
      resolvedBy: actorRole,
      resolutionNote,
    };
    this.reports[idx] = updated;
    writeJsonAtomic(REPORTS_FILE, this.reports);
    this.addAuditLog(actorRole, `REPORT_${action}`, rep.id, `${action} report on ${rep.mcqId}: ${resolutionNote}`);
    return updated;
  }
}

export const store = new VijetaServerStore();
