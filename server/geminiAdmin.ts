import { GoogleGenAI, Type } from '@google/genai';
import { CHAPTER_MAP } from '../src/constants/taxonomy.ts';
import type {
  AdminStagingItem,
  ChapterId,
  DifficultyLevel,
  PyqPatternBlueprint,
  StagingCitation,
} from '../src/types/vijeta.ts';
import { store } from './store.ts';

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('GEMINI_API_KEY is not configured in server secrets.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function getModelName(): string {
  return process.env.GEMINI_MODEL_NAME || 'gemini-4-hydrogen';
}

export async function generateAdminContentFromMaterial(params: {
  chapterId: ChapterId;
  topicHi: string;
  materialText: string;
  mcqCount: number;
  flashcardCount: number;
  useWebSearch: boolean;
  sourceBook: string;
}): Promise<{ items: AdminStagingItem[]; citations: StagingCitation[] }> {
  const ai = getAiClient();
  const model = getModelName();
  const chapter = CHAPTER_MAP[params.chapterId];

  const groundingNotes = store
    .getNotesForGrounding(params.chapterId, 6)
    .map((n) => `- ${n.titleHi}: ${n.contentHi.slice(0, 260)}`)
    .join('\n');

  const safeMcqCount = Math.max(0, Math.min(params.mcqCount, 6));
  const safeCardCount = Math.max(0, Math.min(params.flashcardCount, 6));

  const prompt = `
You are an RPSC RAS and RSSB Rajasthan GK content architect working strictly for the VIJETA Admin review pipeline.
Chapter: ${chapter.titleHi} (${chapter.titleEn})
Target Topic: ${params.topicHi || chapter.titleHi}
Authorized Admin Source Material:
${params.materialText.trim() || 'Use verified Rajasthan GK standard facts grounded with official Rajasthan government & RPSC/RSSB references.'}

Existing Approved Notes Reference:
${groundingNotes}

Task:
1. Generate ${safeMcqCount} original, non-repetitive Rajasthan GK MCQs in Hindi (Devanagari) with accurate English translations.
   - Each MCQ must have 4 options (A-D), verified correctIndex (0-3), detailed Hindi & English explanations, an important fact one-liner, difficulty (easy/medium/hard), and examRelevance tags.
   - If any fact cannot be confidently verified, set uncertain: true.
2. Generate ${safeCardCount} concise Hindi/English flashcards (frontHi, backHi, frontEn, backEn).
3. Include a brief webAdditionNote explaining what fact verification or official context was confirmed.

Return strictly valid JSON matching the requested schema.
`;

  const response = await ai.models.generateContent({
    model,
    contents: prompt,
    config: {
      tools: params.useWebSearch ? [{ googleSearch: {} }] : undefined,
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          mcqs: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                topicHi: { type: Type.STRING },
                topicEn: { type: Type.STRING },
                questionHi: { type: Type.STRING },
                questionEn: { type: Type.STRING },
                optionsHi: { type: Type.ARRAY, items: { type: Type.STRING } },
                optionsEn: { type: Type.ARRAY, items: { type: Type.STRING } },
                correctIndex: { type: Type.INTEGER },
                explanationHi: { type: Type.STRING },
                explanationEn: { type: Type.STRING },
                importantFactHi: { type: Type.STRING },
                difficulty: { type: Type.STRING },
                examRelevance: { type: Type.ARRAY, items: { type: Type.STRING } },
                webAdditionNote: { type: Type.STRING },
                uncertain: { type: Type.BOOLEAN },
              },
            },
          },
          flashcards: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                topicHi: { type: Type.STRING },
                frontHi: { type: Type.STRING },
                backHi: { type: Type.STRING },
                frontEn: { type: Type.STRING },
                backEn: { type: Type.STRING },
                webAdditionNote: { type: Type.STRING },
              },
            },
          },
        },
      },
    },
  });

  const citations: StagingCitation[] = [];
  const seenUris = new Set<string>();
  const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
  for (const chunk of chunks) {
    const uri = chunk.web?.uri;
    const title = chunk.web?.title;
    if (uri && !seenUris.has(uri)) {
      seenUris.add(uri);
      citations.push({ title: (title ?? uri).slice(0, 120), url: uri });
    }
  }

  const parsed = JSON.parse((response.text ?? '{}').trim()) as {
    mcqs?: Array<Record<string, unknown>>;
    flashcards?: Array<Record<string, unknown>>;
  };

  const now = new Date().toISOString();
  const stagedItems: AdminStagingItem[] = [];

  (parsed.mcqs ?? []).forEach((m, idx) => {
    const qHi = String(m.questionHi ?? '').trim();
    const optsHi = Array.isArray(m.optionsHi) ? m.optionsHi.map(String) : [];
    const optsEn = Array.isArray(m.optionsEn) ? m.optionsEn.map(String) : [];
    const ci = Number(m.correctIndex ?? 0);
    if (!qHi || optsHi.length !== 4 || !(ci >= 0 && ci <= 3)) return;

    const dup = store.checkDuplicateMcq(qHi);
    const diffRaw = String(m.difficulty ?? 'medium').toLowerCase();
    const difficulty: DifficultyLevel =
      diffRaw === 'easy' || diffRaw === 'hard' ? diffRaw : 'medium';

    stagedItems.push({
      id: `stg_mcq_${Date.now()}_${idx}`,
      itemType: 'MCQ',
      status: 'PENDING_REVIEW',
      chapterId: params.chapterId,
      topicHi: String(m.topicHi ?? params.topicHi ?? chapter.titleHi),
      topicEn: String(m.topicEn ?? chapter.titleEn),
      questionHi: qHi,
      questionEn: String(m.questionEn ?? ''),
      optionsHi: [optsHi[0], optsHi[1], optsHi[2], optsHi[3]],
      optionsEn: [optsEn[0] ?? '', optsEn[1] ?? '', optsEn[2] ?? '', optsEn[3] ?? ''],
      correctIndex: ci,
      explanationHi: String(m.explanationHi ?? ''),
      explanationEn: String(m.explanationEn ?? ''),
      importantFactHi: String(m.importantFactHi ?? ''),
      difficulty,
      examRelevance: Array.isArray(m.examRelevance)
        ? m.examRelevance.map(String)
        : ['RPSC RAS', 'RSSB CET'],
      sourceBook: params.sourceBook || 'Admin Grounded Source',
      webAdditionNote: String(m.webAdditionNote ?? ''),
      citations,
      duplicateWarning: dup.warning,
      similarityScore: dup.similarityScore,
      uncertain: Boolean(m.uncertain),
      createdAt: now,
      reviewedBy: null,
      reviewedAt: null,
    });
  });

  (parsed.flashcards ?? []).forEach((c, idx) => {
    const frontHi = String(c.frontHi ?? '').trim();
    const backHi = String(c.backHi ?? '').trim();
    if (!frontHi || !backHi) return;
    stagedItems.push({
      id: `stg_fc_${Date.now()}_${idx}`,
      itemType: 'FLASHCARD',
      status: 'PENDING_REVIEW',
      chapterId: params.chapterId,
      topicHi: String(c.topicHi ?? params.topicHi ?? chapter.titleHi),
      topicEn: chapter.titleEn,
      frontHi,
      backHi,
      frontEn: String(c.frontEn ?? ''),
      backEn: String(c.backEn ?? ''),
      difficulty: 'medium',
      examRelevance: ['RPSC RAS', 'RSSB CET'],
      sourceBook: params.sourceBook || 'Admin Grounded Source',
      webAdditionNote: String(c.webAdditionNote ?? ''),
      citations,
      duplicateWarning: null,
      similarityScore: 0,
      uncertain: false,
      createdAt: now,
      reviewedBy: null,
      reviewedAt: null,
    });
  });

  return { items: stagedItems, citations };
}

export async function analyzeAdminPyqPattern(params: {
  examName: string;
  pyqText: string;
}): Promise<PyqPatternBlueprint> {
  const ai = getAiClient();
  const model = getModelName();

  const prompt = `
You are an internal RPSC/RSSB Rajasthan GK exam pattern analyst.
Note: This analysis is strictly for internal Admin curriculum planning and original question design. Do NOT reproduce copyrighted paper text verbatim for students.

Exam Name: ${params.examName}
Uploaded PYQ Reference Extract:
${params.pyqText.slice(0, 12000)}

Analyze the pattern and return JSON with:
- totalQuestionsAnalyzed (integer estimate)
- topicDistribution (array of { topic, percentage })
- formatMix (array of { format: "Direct" | "Statement" | "Assertion-Reason" | "Match" | "Chronological", percentage })
- difficultyMix ({ easy, medium, hard } summing to 100)
- recurringConcepts (array of key Rajasthan GK themes)
- generationGuidance (concise Hindi/English editorial guidance for Admin content creation)
`;

  const response = await ai.models.generateContent({
    model,
    contents: prompt,
    config: {
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          totalQuestionsAnalyzed: { type: Type.INTEGER },
          topicDistribution: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                topic: { type: Type.STRING },
                percentage: { type: Type.NUMBER },
              },
            },
          },
          formatMix: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                format: { type: Type.STRING },
                percentage: { type: Type.NUMBER },
              },
            },
          },
          difficultyMix: {
            type: Type.OBJECT,
            properties: {
              easy: { type: Type.NUMBER },
              medium: { type: Type.NUMBER },
              hard: { type: Type.NUMBER },
            },
          },
          recurringConcepts: { type: Type.ARRAY, items: { type: Type.STRING } },
          generationGuidance: { type: Type.STRING },
        },
      },
    },
  });

  const parsed = JSON.parse((response.text ?? '{}').trim()) as Partial<PyqPatternBlueprint>;
  return {
    id: `pyq_bp_${Date.now()}`,
    examName: params.examName.trim() || 'RPSC / RSSB PYQ Analysis',
    analyzedAt: new Date().toISOString(),
    totalQuestionsAnalyzed: parsed.totalQuestionsAnalyzed ?? 10,
    topicDistribution: parsed.topicDistribution ?? [],
    formatMix: parsed.formatMix ?? [],
    difficultyMix: parsed.difficultyMix ?? { easy: 30, medium: 50, hard: 20 },
    recurringConcepts: parsed.recurringConcepts ?? [],
    generationGuidance: parsed.generationGuidance ?? '',
  };
}
