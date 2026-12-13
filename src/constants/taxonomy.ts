import type { ChapterId, ChapterMeta, TargetExamId, TargetExamOption } from '../types/vijeta.ts';

export const CHAPTERS: ChapterMeta[] = [
  {
    id: 'itihas',
    order: 1,
    titleHi: 'राजस्थान का इतिहास',
    titleEn: 'History of Rajasthan',
    shortHi: 'इतिहास',
    shortEn: 'History',
    subtitleHi: 'सभ्यताएँ, राजवंश, 1857 की क्रांति, प्रजामंडल एवं एकीकरण',
    subtitleEn: 'Civilizations, Dynasties, 1857 Revolt, Praja Mandal & Integration',
  },
  {
    id: 'bhugol',
    order: 2,
    titleHi: 'राजस्थान का भूगोल',
    titleEn: 'Geography of Rajasthan',
    shortHi: 'भूगोल',
    shortEn: 'Geography',
    subtitleHi: 'संभाग, भौतिक प्रदेश, अपवाह तंत्र, जलवायु, मिट्टी एवं खनिज',
    subtitleEn: 'Divisions, Physiography, Drainage, Climate, Soils & Minerals',
  },
  {
    id: 'kala_sanskriti',
    order: 3,
    titleHi: 'राजस्थान की कला एवं संस्कृति',
    titleEn: 'Art, Culture & Literature',
    shortHi: 'कला एवं संस्कृति',
    shortEn: 'Art & Culture',
    subtitleHi: 'दुर्ग, मंदिर, चित्रकला, लोक देवता, लोक नृत्य, मेले एवं साहित्य',
    subtitleEn: 'Forts, Temples, Paintings, Folk Deities, Dances, Fairs & Literature',
  },
  {
    id: 'rajvyavastha',
    order: 4,
    titleHi: 'राजस्थान की राजव्यवस्था',
    titleEn: 'Polity & Administration',
    shortHi: 'राजव्यवस्था',
    shortEn: 'Polity',
    subtitleHi: 'राज्यपाल, मुख्यमंत्री, विधानसभा, RPSC, लोकायुक्त एवं पंचायती राज',
    subtitleEn: 'Governor, Chief Minister, Legislature, RPSC, Lokayukta & Panchayati Raj',
  },
  {
    id: 'arthvyavastha',
    order: 5,
    titleHi: 'राजस्थान की अर्थव्यवस्था',
    titleEn: 'Economy of Rajasthan',
    shortHi: 'अर्थव्यवस्था',
    shortEn: 'Economy',
    subtitleHi: 'आर्थिक समीक्षा, कृषि, सिंचाई परियोजनाएँ, उद्योग, ऊर्जा एवं जनगणना',
    subtitleEn: 'Economic Survey, Agriculture, Irrigation, Industries, Energy & Census',
  },
  {
    id: 'samanya_gyan',
    order: 6,
    titleHi: 'राजस्थान का सामान्य ज्ञान',
    titleEn: 'Rajasthan General Knowledge',
    shortHi: 'सामान्य ज्ञान',
    shortEn: 'General GK',
    subtitleHi: 'प्रमुख व्यक्तित्व, संस्थान, राज्य प्रतीक, पुरस्कार एवं विविध तथ्य',
    subtitleEn: 'Personalities, Institutions, State Symbols, Awards & Key Facts',
  },
];

export const CHAPTER_MAP: Record<ChapterId, ChapterMeta> = CHAPTERS.reduce(
  (acc, c) => {
    acc[c.id] = c;
    return acc;
  },
  {} as Record<ChapterId, ChapterMeta>
);

export const TARGET_EXAMS: TargetExamOption[] = [
  {
    id: 'ras',
    labelHi: 'RPSC RAS',
    labelEn: 'RPSC RAS',
    chapterWeights: {
      itihas: 0.22,
      bhugol: 0.20,
      kala_sanskriti: 0.16,
      rajvyavastha: 0.22,
      arthvyavastha: 0.12,
      samanya_gyan: 0.08,
    },
  },
  {
    id: 'cet',
    labelHi: 'RSSB CET',
    labelEn: 'RSSB CET',
    chapterWeights: {
      itihas: 0.18,
      bhugol: 0.22,
      kala_sanskriti: 0.24,
      rajvyavastha: 0.12,
      arthvyavastha: 0.10,
      samanya_gyan: 0.14,
    },
  },
  {
    id: 'patwar',
    labelHi: 'पटवार (Patwar)',
    labelEn: 'Patwar',
    chapterWeights: {
      itihas: 0.18,
      bhugol: 0.24,
      kala_sanskriti: 0.22,
      rajvyavastha: 0.14,
      arthvyavastha: 0.10,
      samanya_gyan: 0.12,
    },
  },
  {
    id: 'reet',
    labelHi: 'REET',
    labelEn: 'REET',
    chapterWeights: {
      itihas: 0.20,
      bhugol: 0.22,
      kala_sanskriti: 0.26,
      rajvyavastha: 0.10,
      arthvyavastha: 0.08,
      samanya_gyan: 0.14,
    },
  },
  {
    id: 'grade3',
    labelHi: 'ग्रेड-3 शिक्षक',
    labelEn: 'Grade 3 Teacher',
    chapterWeights: {
      itihas: 0.20,
      bhugol: 0.22,
      kala_sanskriti: 0.26,
      rajvyavastha: 0.10,
      arthvyavastha: 0.08,
      samanya_gyan: 0.14,
    },
  },
  {
    id: 'police',
    labelHi: 'राजस्थान पुलिस',
    labelEn: 'Rajasthan Police',
    chapterWeights: {
      itihas: 0.18,
      bhugol: 0.20,
      kala_sanskriti: 0.24,
      rajvyavastha: 0.14,
      arthvyavastha: 0.08,
      samanya_gyan: 0.16,
    },
  },
  {
    id: 'first_grade',
    labelHi: 'RPSC 1st Grade',
    labelEn: 'RPSC 1st Grade',
    chapterWeights: {
      itihas: 0.24,
      bhugol: 0.18,
      kala_sanskriti: 0.20,
      rajvyavastha: 0.16,
      arthvyavastha: 0.12,
      samanya_gyan: 0.10,
    },
  },
];

export function normalizeChapterId(raw: string | undefined | null): ChapterId {
  const cleaned = (raw ?? '').trim().toLowerCase().replace(/-/g, '_');
  const aliases: Record<string, ChapterId> = {
    itihas: 'itihas',
    history: 'itihas',
    bhugol: 'bhugol',
    geography: 'bhugol',
    kala_sanskriti: 'kala_sanskriti',
    art_culture: 'kala_sanskriti',
    rajvyavastha: 'rajvyavastha',
    polity: 'rajvyavastha',
    arthvyavastha: 'arthvyavastha',
    economy: 'arthvyavastha',
    samanya_gyan: 'samanya_gyan',
    general_knowledge: 'samanya_gyan',
    gk: 'samanya_gyan',
  };
  return aliases[cleaned] ?? 'samanya_gyan';
}

export function getBlendedChapterWeights(selectedExams: TargetExamId[]): Record<ChapterId, number> {
  const exams = TARGET_EXAMS.filter((e) => selectedExams.includes(e.id));
  const pool = exams.length > 0 ? exams : [TARGET_EXAMS[0], TARGET_EXAMS[1]];
  const result: Record<ChapterId, number> = {
    itihas: 0,
    bhugol: 0,
    kala_sanskriti: 0,
    rajvyavastha: 0,
    arthvyavastha: 0,
    samanya_gyan: 0,
  };
  for (const exam of pool) {
    (Object.keys(result) as ChapterId[]).forEach((cid) => {
      result[cid] += exam.chapterWeights[cid] / pool.length;
    });
  }
  return result;
}
