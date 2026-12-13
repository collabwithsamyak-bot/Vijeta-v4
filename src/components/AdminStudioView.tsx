import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Database,
  ExternalLink,
  FileSearch,
  Flag,
  Lock,
  ShieldAlert,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import { CHAPTERS, CHAPTER_MAP } from '../constants/taxonomy.ts';
import type {
  AdminRole,
  AdminStagingItem,
  AuditLogEntry,
  ChapterId,
  Language,
  PyqPatternBlueprint,
  QuestionReport,
  StagingCitation,
} from '../types/vijeta.ts';

interface AdminOverviewResponse {
  totals: {
    mcqs: number;
    notes: number;
    flashcards: number;
    pendingQueue: number;
    pendingReports: number;
    attemptsLogged: number;
  };
  byChapter: Array<{
    chapterId: ChapterId;
    titleHi: string;
    mcqsCount: number;
    notesCount: number;
    flashcardsCount: number;
    packVersion: number;
  }>;
  pyqBlueprints: PyqPatternBlueprint[];
  auditLogs: AuditLogEntry[];
}

interface AdminStudioViewProps {
  lang: Language;
  onContentPublished: () => void;
}

const SAMPLE_BULK_IMPORT = JSON.stringify(
  [
    {
      chapterId: 'bhugol',
      topicHi: 'अपवाह तंत्र व झीलें',
      topicEn: 'Drainage System & Lakes',
      questionHi: 'राजस्थान में खारे पानी की सबसे बड़ी झील (क्षेत्रफल की दृष्टि से) कौन-सी है?',
      questionEn: 'Which is the largest saline lake in Rajasthan by area?',
      optionsHi: ['सांभर झील', 'डीडवाना झील', 'पचपदरा झील', 'लूणकरणसर झील'],
      optionsEn: ['Sambhar Lake', 'Didwana Lake', 'Pachpadra Lake', 'Lunkaransar Lake'],
      correctIndex: 0,
      explanationHi: 'सांभर झील (जयपुर-अजमेर-नागौर सीमा) भारत की सबसे बड़ी अंतःस्थलीय खारे पानी की झील है, जो देश के कुल नमक उत्पादन का लगभग 8.7% उत्पादित करती है।',
      explanationEn: 'Sambhar Lake is India’s largest inland saltwater lake, accounting for roughly 8.7% of total salt production.',
      importantFactHi: 'रामसर आर्द्रभूमि सूची (1990) में शामिल राजस्थान का स्थल।',
      difficulty: 'easy',
      examRelevance: ['RPSC RAS', 'RSSB CET', 'Patwar'],
      sourceBook: 'Rajasthan Hindi Granth Academy — Geography',
    },
  ],
  null,
  2
);

export const AdminStudioView: React.FC<AdminStudioViewProps> = ({ lang, onContentPublished }) => {
  const [role, setRole] = useState<AdminRole>('SUPER_ADMIN');
  const [activeTab, setActiveTab] = useState<'generate' | 'pyq' | 'queue' | 'import' | 'reports'>('generate');

  const [overview, setOverview] = useState<AdminOverviewResponse | null>(null);
  const [queueItems, setQueueItems] = useState<AdminStagingItem[]>([]);
  const [reports, setReports] = useState<QuestionReport[]>([]);
  const [loading, setLoading] = useState(false);
  const [statusBanner, setStatusBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Generator form state
  const [genChapter, setGenChapter] = useState<ChapterId>('bhugol');
  const [genTopic, setGenTopic] = useState('राजस्थान के नए संभाग व भौतिक प्रदेश');
  const [genSourceBook, setGenSourceBook] = useState('राजस्थान हिंदी ग्रंथ अकादमी / RBSE');
  const [genMaterial, setGenMaterial] = useState(
    'राजस्थान में अरावली पर्वतमाला की कुल लंबाई 692 किमी है, जिसमें से 550 किमी (लगभग 80%) भाग राजस्थान में विस्तृत है। इसकी सर्वोच्च चोटी गुरु शिखर (1722 मी., सिरोही) है। हाड़ौती का पठार राज्य के दक्षिण-पूर्वी भाग में स्थित है।'
  );
  const [genMcqCount, setGenMcqCount] = useState(2);
  const [genCardCount, setGenCardCount] = useState(2);
  const [useWebSearch, setUseWebSearch] = useState(true);
  const [lastCitations, setLastCitations] = useState<StagingCitation[]>([]);
  const [genBusy, setGenBusy] = useState(false);

  // PYQ analyzer state (strictly internal Admin-only input)
  const [pyqExamName, setPyqExamName] = useState('RPSC RAS Prelims & RSSB CET Pattern');
  const [pyqText, setPyqText] = useState(
    '1. निम्न में से कौन-सा युग्म (प्रजामंडल - संस्थापक) सुमेलित नहीं है?\n2. अरावली पर्वत चोटियों को ऊँचाई के अवरोही क्रम में व्यवस्थित कीजिए।\n3. राजस्थान लोक सेवा आयोग (RPSC) के अध्यक्ष व सदस्यों की नियुक्ति एवं पदच्युति के संदर्भ में कथनों पर विचार कीजिए।\n4. आर्थिक समीक्षा के अनुसार राजस्थान में सौर ऊर्जा स्थापित क्षमता और पचपदरा रिफाइनरी की हिस्सेदारी।'
  );
  const [pyqBusy, setPyqBusy] = useState(false);

  // Queue editing & selection
  const [selectedQueueIds, setSelectedQueueIds] = useState<string[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editQuestionHi, setEditQuestionHi] = useState('');
  const [editExplanationHi, setEditExplanationHi] = useState('');

  // Bulk JSON import state
  const [importJsonText, setImportJsonText] = useState(SAMPLE_BULK_IMPORT);
  const [dryRunResult, setDryRunResult] = useState<{
    totalRows: number;
    validCount: number;
    duplicateCount: number;
    errorCount: number;
    errors: string[];
    acceptedPreview: Array<{ chapterId: ChapterId; topicHi: string; questionHi: string }>;
  } | null>(null);

  // Report resolution state
  const [resolvingId, setResolvingId] = useState<string | null>(null);
  const [resolutionNote, setResolutionNote] = useState('');
  const [patchExplanation, setPatchExplanation] = useState('');

  const canAuthorContent = role === 'SUPER_ADMIN' || role === 'CONTENT_ADMIN';

  const loadAdminData = async () => {
    setLoading(true);
    try {
      const headers = { 'x-admin-role': role };
      const [ovRes, qRes, repRes] = await Promise.all([
        fetch('/api/admin/overview', { headers }),
        fetch('/api/admin/queue', { headers }),
        fetch('/api/admin/reports', { headers }),
      ]);
      if (ovRes.ok) setOverview((await ovRes.json()) as AdminOverviewResponse);
      if (qRes.ok) {
        const data = (await qRes.json()) as { items: AdminStagingItem[] };
        setQueueItems(data.items);
      }
      if (repRes.ok) {
        const data = (await repRes.json()) as { reports: QuestionReport[] };
        setReports(data.reports);
      }
    } catch {
      setStatusBanner({
        type: 'err',
        text: lang === 'hi' ? 'एडमिन डेटा लोड नहीं हो सका।' : 'Unable to reach admin API.',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAdminData();
  }, [role]);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusBanner(null);
    setGenBusy(true);
    try {
      const res = await fetch('/api/admin/ai/generate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-role': role,
        },
        body: JSON.stringify({
          chapterId: genChapter,
          topicHi: genTopic,
          materialText: genMaterial,
          mcqCount: genMcqCount,
          flashcardCount: genCardCount,
          useWebSearch,
          sourceBook: genSourceBook,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatusBanner({ type: 'err', text: data.error || 'Generation blocked or failed.' });
        return;
      }
      setLastCitations(Array.isArray(data.citations) ? data.citations : []);
      setStatusBanner({
        type: 'ok',
        text:
          lang === 'hi'
            ? `${data.generatedCount} आइटम समीक्षा कतार (Review Queue) में जोड़े गए।`
            : `Staged ${data.generatedCount} items into the human Review Queue.`,
      });
      await loadAdminData();
      setActiveTab('queue');
    } catch (err) {
      setStatusBanner({
        type: 'err',
        text: err instanceof Error ? err.message : 'Request failed.',
      });
    } finally {
      setGenBusy(false);
    }
  };

  const handleAnalyzePyq = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusBanner(null);
    setPyqBusy(true);
    try {
      const res = await fetch('/api/admin/ai/analyze-pyq', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-role': role,
        },
        body: JSON.stringify({ examName: pyqExamName, pyqText }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatusBanner({ type: 'err', text: data.error || 'PYQ analysis failed.' });
        return;
      }
      setStatusBanner({
        type: 'ok',
        text:
          lang === 'hi'
            ? 'आंतरिक PYQ पैटर्न ब्लूप्रिंट सुरक्षित हो गया (छात्रों के लिए अदृश्य)।'
            : 'Internal PYQ pattern blueprint saved (Admin-only, hidden from students).',
      });
      await loadAdminData();
    } catch (err) {
      setStatusBanner({
        type: 'err',
        text: err instanceof Error ? err.message : 'Analysis error.',
      });
    } finally {
      setPyqBusy(false);
    }
  };

  const handleApproveItem = async (id: string, withEdits = false) => {
    setStatusBanner(null);
    try {
      const res = await fetch(`/api/admin/queue/${id}/approve`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-role': role,
        },
        body: JSON.stringify(
          withEdits
            ? { edits: { questionHi: editQuestionHi, explanationHi: editExplanationHi } }
            : {}
        ),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatusBanner({ type: 'err', text: data.error || 'Approval conflict.' });
        return;
      }
      setEditingId(null);
      setStatusBanner({
        type: 'ok',
        text: `Published to live pack (v${data.newPackVersion}).`,
      });
      onContentPublished();
      await loadAdminData();
    } catch {
      setStatusBanner({ type: 'err', text: 'Failed to approve item.' });
    }
  };

  const handleBulkApprove = async () => {
    if (selectedQueueIds.length === 0) return;
    const res = await fetch('/api/admin/queue/bulk-approve', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-admin-role': role,
      },
      body: JSON.stringify({ ids: selectedQueueIds }),
    });
    const data = await res.json();
    setSelectedQueueIds([]);
    if (res.ok) {
      setStatusBanner({
        type: 'ok',
        text: `Bulk approved ${data.approvedCount} items.${
          data.errors?.length ? ` Blocked: ${data.errors.length}` : ''
        }`,
      });
      onContentPublished();
      await loadAdminData();
    } else {
      setStatusBanner({ type: 'err', text: data.error || 'Bulk approve failed.' });
    }
  };

  const handleRejectItem = async (id: string) => {
    const res = await fetch(`/api/admin/queue/${id}/reject`, {
      method: 'POST',
      headers: { 'x-admin-role': role },
    });
    if (res.ok) {
      await loadAdminData();
    }
  };

  const parseImportRows = (): Array<Record<string, unknown>> | null => {
    try {
      const parsed = JSON.parse(importJsonText);
      if (!Array.isArray(parsed)) throw new Error('JSON must be an array of question objects.');
      return parsed;
    } catch (err) {
      setStatusBanner({
        type: 'err',
        text: err instanceof Error ? err.message : 'Invalid JSON syntax.',
      });
      return null;
    }
  };

  const handleDryRun = async () => {
    const records = parseImportRows();
    if (!records) return;
    const res = await fetch('/api/admin/import/dry-run', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-admin-role': role,
      },
      body: JSON.stringify({ records }),
    });
    const data = await res.json();
    if (!res.ok) {
      setStatusBanner({ type: 'err', text: data.error || 'Dry run rejected.' });
      return;
    }
    setDryRunResult(data);
  };

  const handleCommitImport = async () => {
    const records = parseImportRows();
    if (!records) return;
    const res = await fetch('/api/admin/import/commit', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-admin-role': role,
      },
      body: JSON.stringify({ records }),
    });
    const data = await res.json();
    if (!res.ok) {
      setStatusBanner({ type: 'err', text: data.error || 'Commit blocked.' });
      return;
    }
    setStatusBanner({
      type: 'ok',
      text: `Imported ${data.committed} MCQs (${data.skippedDuplicates} duplicates skipped).`,
    });
    setDryRunResult(null);
    onContentPublished();
    await loadAdminData();
  };

  const handleResolveReport = async (reportId: string, action: 'RESOLVED' | 'DISMISSED') => {
    const res = await fetch(`/api/admin/reports/${reportId}/resolve`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-admin-role': role,
      },
      body: JSON.stringify({
        action,
        resolutionNote: resolutionNote || (action === 'RESOLVED' ? 'Verified & updated' : 'No error found'),
        mcqPatch:
          action === 'RESOLVED' && patchExplanation.trim()
            ? { explanationHi: patchExplanation.trim() }
            : undefined,
      }),
    });
    if (res.ok) {
      setResolvingId(null);
      setResolutionNote('');
      setPatchExplanation('');
      onContentPublished();
      await loadAdminData();
    }
  };

  const pendingQueue = queueItems.filter((i) => i.status === 'PENDING_REVIEW');
  const pendingReports = reports.filter((r) => r.status === 'PENDING');

  // Stepper stage indicator
  const pipelineStage =
    activeTab === 'generate' || activeTab === 'pyq'
      ? 1
      : activeTab === 'import'
      ? dryRunResult
        ? 2
        : 1
      : activeTab === 'queue'
      ? 3
      : 4;

  return (
    <div className="space-y-6">
      {/* Header + RBAC Role Switcher */}
      <div className="flex flex-wrap items-start justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-blue-600 dark:text-blue-400">
            <Lock className="h-3.5 w-3.5" />
            <span>{lang === 'hi' ? 'एडमिन-ओनली कंटेंट स्टूडियो (Zero Ads)' : 'Admin-Only Content Studio (Zero Ads)'}</span>
          </div>
          <h1 className="mt-1 text-2xl font-bold text-slate-900 dark:text-white">
            VIJETA Admin Studio
          </h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {lang === 'hi'
              ? 'सरवर-साइड Gemini + Google Search Grounding निर्माण, मानवीय समीक्षा कतार, आंतरिक PYQ विश्लेषण और बल्क इम्पोर्ट।'
              : 'Server-side Gemini + Google Search Grounding content generation, human review queue, internal PYQ pattern analyzer, and bulk import.'}
          </p>
        </div>

        <div className="flex flex-col items-start gap-1.5 sm:items-end">
          <label className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            {lang === 'hi' ? 'सक्रिय RBAC भूमिका (सर्वर द्वारा जाँची गई)' : 'Active RBAC Role (Server Enforced)'}
          </label>
          <select
            value={role}
            onChange={(e) => setRole(e.target.value as AdminRole)}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs font-semibold text-slate-800 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100"
          >
            <option value="SUPER_ADMIN">SUPER_ADMIN (Full Access)</option>
            <option value="CONTENT_ADMIN">CONTENT_ADMIN (Author + Review)</option>
            <option value="REVIEWER">REVIEWER (Review & Reports Only)</option>
          </select>
        </div>
      </div>

      {/* 4-Stage Pipeline Stepper */}
      <div className="grid grid-cols-2 gap-2 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-4 dark:border-slate-800 dark:bg-slate-900">
        {[
          { step: 1, label: '1. Upload / Material' },
          { step: 2, label: '2. Validation & Dedup' },
          { step: 3, label: `3. Review Queue (${pendingQueue.length})` },
          { step: 4, label: '4. Live Chapter Pack' },
        ].map((s) => (
          <div
            key={s.step}
            className={`rounded-xl border px-3 py-2 text-xs font-medium tabular-nums ${
              pipelineStage >= s.step
                ? 'border-blue-600 bg-blue-50 text-blue-700 dark:border-blue-500 dark:bg-blue-950/40 dark:text-blue-300'
                : 'border-slate-200 text-slate-500 dark:border-slate-800 dark:text-slate-400'
            }`}
          >
            {s.label}
          </div>
        ))}
      </div>

      {statusBanner ? (
        <div
          className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-xs font-medium ${
            statusBanner.type === 'ok'
              ? 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-200'
              : 'border-rose-300 bg-rose-50 text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-200'
          }`}
        >
          <span>{statusBanner.text}</span>
          <button type="button" onClick={() => setStatusBanner(null)}>
            <X className="h-4 w-4" />
          </button>
        </div>
      ) : null}

      {/* Metrics Summary */}
      {overview ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          <div className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
            <p className="text-[11px] text-slate-500">Live MCQs</p>
            <p className="mt-1 font-mono text-xl font-bold tabular-nums">{overview.totals.mcqs}</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
            <p className="text-[11px] text-slate-500">Live Notes</p>
            <p className="mt-1 font-mono text-xl font-bold tabular-nums">{overview.totals.notes}</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
            <p className="text-[11px] text-slate-500">Live Flashcards</p>
            <p className="mt-1 font-mono text-xl font-bold tabular-nums">{overview.totals.flashcards}</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
            <p className="text-[11px] text-slate-500">Pending Review</p>
            <p className="mt-1 font-mono text-xl font-bold text-amber-600 tabular-nums">
              {overview.totals.pendingQueue}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900 col-span-2 sm:col-span-1">
            <p className="text-[11px] text-slate-500">Open Reports</p>
            <p className="mt-1 font-mono text-xl font-bold text-rose-600 tabular-nums">
              {overview.totals.pendingReports}
            </p>
          </div>
        </div>
      ) : null}

      {/* Admin Sub-Navigation */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'generate' as const, label: 'AI Content Generator', icon: Sparkles },
          { id: 'pyq' as const, label: 'PYQ Pattern Analyzer', icon: FileSearch },
          { id: 'queue' as const, label: `Review Queue (${pendingQueue.length})`, icon: ClipboardCheck },
          { id: 'import' as const, label: 'Bulk JSON Import', icon: Upload },
          { id: 'reports' as const, label: `Reports & Audit (${pendingReports.length})`, icon: Flag },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex min-h-[40px] items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-medium transition-colors ${
                active
                  ? 'border-blue-600 bg-blue-600 text-white'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: Gemini + Google Search Grounding Generator */}
      {activeTab === 'generate' ? (
        <form
          onSubmit={handleGenerate}
          className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 space-y-4 dark:border-slate-800 dark:bg-slate-900"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Admin AI Generator (Gemini + Google Search Grounding)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Strict Admin-only pipeline: generated items enter the Review Queue with SHA-256 / Jaccard duplicate detection and source citations before publishing.
              </p>
            </div>
            {!canAuthorContent ? (
              <span className="inline-flex items-center gap-1 rounded-lg bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-800 dark:bg-amber-950/40 dark:text-amber-300">
                <ShieldAlert className="h-3.5 w-3.5" />
                REVIEWER role cannot trigger AI generation
              </span>
            ) : null}
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="text-xs font-medium text-slate-600 dark:text-slate-300">Chapter</label>
              <select
                value={genChapter}
                onChange={(e) => setGenChapter(e.target.value as ChapterId)}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-800 dark:bg-slate-950"
              >
                {CHAPTERS.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.titleHi}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs font-medium text-slate-600 dark:text-slate-300">Topic (Hindi)</label>
              <input
                type="text"
                value={genTopic}
                onChange={(e) => setGenTopic(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-800 dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-slate-600 dark:text-slate-300">Authorized Source Book</label>
              <input
                type="text"
                value={genSourceBook}
                onChange={(e) => setGenSourceBook(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-800 dark:bg-slate-950"
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
              Authorized Reference Material / Syllabus Excerpt
            </label>
            <textarea
              rows={4}
              value={genMaterial}
              onChange={(e) => setGenMaterial(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs leading-relaxed dark:border-slate-800 dark:bg-slate-950"
            />
          </div>

          <div className="flex flex-wrap items-center gap-5">
            <label className="text-xs">
              MCQs:{' '}
              <input
                type="number"
                min={1}
                max={6}
                value={genMcqCount}
                onChange={(e) => setGenMcqCount(Number(e.target.value))}
                className="ml-1 w-16 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 font-mono dark:border-slate-800 dark:bg-slate-950"
              />
            </label>
            <label className="text-xs">
              Flashcards:{' '}
              <input
                type="number"
                min={0}
                max={6}
                value={genCardCount}
                onChange={(e) => setGenCardCount(Number(e.target.value))}
                className="ml-1 w-16 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 font-mono dark:border-slate-800 dark:bg-slate-950"
              />
            </label>
            <label className="inline-flex items-center gap-2 text-xs font-medium">
              <input
                type="checkbox"
                checked={useWebSearch}
                onChange={(e) => setUseWebSearch(e.target.checked)}
                className="h-4 w-4 accent-blue-600"
              />
              <span>Enable Google Search Grounding (verify facts & current updates)</span>
            </label>
          </div>

          <button
            type="submit"
            disabled={genBusy || !canAuthorContent}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
          >
            <Sparkles className="h-4 w-4" />
            <span>{genBusy ? 'Generating & Grounding...' : 'Generate & Stage for Human Review'}</span>
          </button>

          {lastCitations.length > 0 ? (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs dark:border-slate-800 dark:bg-slate-950">
              <p className="font-semibold text-slate-800 dark:text-slate-200">Grounding Citations Captured:</p>
              <ul className="mt-1.5 space-y-1">
                {lastCitations.map((c) => (
                  <li key={c.url} className="flex items-center gap-1.5 text-blue-600 dark:text-blue-400">
                    <ExternalLink className="h-3 w-3 shrink-0" />
                    <a href={c.url} target="_blank" rel="noreferrer" className="truncate hover:underline">
                      {c.title}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </form>
      ) : null}

      {/* TAB 2: Internal PYQ Pattern Analyzer */}
      {activeTab === 'pyq' ? (
        <div className="grid gap-5 lg:grid-cols-12">
          <form
            onSubmit={handleAnalyzePyq}
            className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4 dark:border-slate-800 dark:bg-slate-900 lg:col-span-6"
          >
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Internal PYQ Pattern Analyzer (Admin Only)
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Strict v2 Boundary: PYQ papers are never published to students. Used solely to extract topic weights, question format distribution, and generation guidance.
              </p>
            </div>
            <div>
              <label className="text-xs font-medium text-slate-600 dark:text-slate-300">Exam / Paper Reference</label>
              <input
                type="text"
                value={pyqExamName}
                onChange={(e) => setPyqExamName(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-800 dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-slate-600 dark:text-slate-300">PYQ Sample / Excerpt</label>
              <textarea
                rows={6}
                value={pyqText}
                onChange={(e) => setPyqText(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs dark:border-slate-800 dark:bg-slate-950"
              />
            </div>
            <button
              type="submit"
              disabled={pyqBusy || !canAuthorContent}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-blue-600 px-5 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
            >
              <FileSearch className="h-4 w-4" />
              <span>{pyqBusy ? 'Analyzing PYQ Pattern...' : 'Extract Internal Blueprint'}</span>
            </button>
          </form>

          <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 lg:col-span-6">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Saved PYQ Blueprints ({overview?.pyqBlueprints.length ?? 0})
            </h3>
            {!overview?.pyqBlueprints.length ? (
              <p className="mt-3 text-xs text-slate-500">No blueprints analyzed yet.</p>
            ) : (
              <div className="mt-3 space-y-3">
                {overview.pyqBlueprints.map((bp) => (
                  <div
                    key={bp.id}
                    className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-xs dark:border-slate-800 dark:bg-slate-950/40"
                  >
                    <div className="flex items-center justify-between font-semibold text-slate-900 dark:text-slate-100">
                      <span>{bp.examName}</span>
                      <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                        {bp.totalQuestionsAnalyzed} Q
                      </span>
                    </div>
                    <p className="mt-1.5 text-slate-600 dark:text-slate-300">{bp.generationGuidance}</p>
                    <p className="mt-1.5 font-mono text-[11px] text-slate-500">
                      Difficulty: Easy {bp.difficultyMix.easy}% · Medium {bp.difficultyMix.medium}% · Hard {bp.difficultyMix.hard}%
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      ) : null}

      {/* TAB 3: Human Review Queue */}
      {activeTab === 'queue' ? (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <p className="text-xs font-medium text-slate-600 dark:text-slate-300">
              {pendingQueue.length} items awaiting human approval before publishing to student chapter packs.
            </p>
            {selectedQueueIds.length > 0 ? (
              <button
                type="button"
                onClick={handleBulkApprove}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
              >
                <Check className="h-3.5 w-3.5" />
                <span>Approve Selected ({selectedQueueIds.length})</span>
              </button>
            ) : null}
          </div>

          {queueItems.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900">
              {loading ? 'Loading queue...' : 'Review queue is empty. Generate items or run bulk import.'}
            </div>
          ) : (
            <div className="space-y-3">
              {queueItems.map((item) => {
                const isPending = item.status === 'PENDING_REVIEW';
                const isEditing = editingId === item.id;
                const checked = selectedQueueIds.includes(item.id);
                return (
                  <div
                    key={item.id}
                    className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
                      <div className="flex items-center gap-2.5 text-xs">
                        {isPending ? (
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) =>
                              setSelectedQueueIds((prev) =>
                                e.target.checked ? [...prev, item.id] : prev.filter((x) => x !== item.id)
                              )
                            }
                            className="h-4 w-4 accent-blue-600"
                          />
                        ) : null}
                        <span className="font-mono font-bold text-blue-600 dark:text-blue-400">
                          {item.itemType}
                        </span>
                        <span className="text-slate-500">
                          {CHAPTER_MAP[item.chapterId].shortHi} · {item.topicHi}
                        </span>
                        <span
                          className={`font-mono text-[11px] font-semibold ${
                            item.status === 'APPROVED'
                              ? 'text-emerald-600'
                              : item.status === 'REJECTED'
                              ? 'text-rose-600'
                              : 'text-amber-600'
                          }`}
                        >
                          [{item.status}]
                        </span>
                      </div>

                      {item.duplicateWarning ? (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-rose-600">
                          <AlertTriangle className="h-3.5 w-3.5" />
                          {item.duplicateWarning}
                        </span>
                      ) : item.uncertain ? (
                        <span className="text-xs font-medium text-amber-600">Marked uncertain — verify source</span>
                      ) : null}
                    </div>

                    {item.itemType === 'MCQ' ? (
                      <div className="mt-3 space-y-2 text-xs">
                        {isEditing ? (
                          <div className="space-y-2">
                            <textarea
                              rows={2}
                              value={editQuestionHi}
                              onChange={(e) => setEditQuestionHi(e.target.value)}
                              className="w-full rounded-xl border border-slate-300 bg-slate-50 p-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                            />
                            <textarea
                              rows={2}
                              value={editExplanationHi}
                              onChange={(e) => setEditExplanationHi(e.target.value)}
                              className="w-full rounded-xl border border-slate-300 bg-slate-50 p-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                            />
                          </div>
                        ) : (
                          <>
                            <p className="font-devanagari text-sm font-semibold text-slate-900 dark:text-slate-100">
                              {item.questionHi}
                            </p>
                            <div className="grid gap-1.5 sm:grid-cols-2">
                              {item.optionsHi?.map((o, idx) => (
                                <div
                                  key={idx}
                                  className={`rounded-lg border px-2.5 py-1.5 ${
                                    idx === item.correctIndex
                                      ? 'border-emerald-400 bg-emerald-50/70 dark:bg-emerald-950/30'
                                      : 'border-slate-200 dark:border-slate-800'
                                  }`}
                                >
                                  {['A', 'B', 'C', 'D'][idx]}. {o}
                                </div>
                              ))}
                            </div>
                            <p className="text-slate-600 dark:text-slate-300">{item.explanationHi}</p>
                          </>
                        )}
                      </div>
                    ) : (
                      <div className="mt-3 text-xs space-y-1">
                        <p className="font-semibold text-slate-900 dark:text-slate-100">Front: {item.frontHi}</p>
                        <p className="text-slate-600 dark:text-slate-300">Back: {item.backHi}</p>
                      </div>
                    )}

                    {item.citations.length > 0 ? (
                      <div className="mt-2 flex flex-wrap gap-2 text-[11px] text-blue-600 dark:text-blue-400">
                        {item.citations.map((c) => (
                          <a key={c.url} href={c.url} target="_blank" rel="noreferrer" className="hover:underline">
                            [{c.title}]
                          </a>
                        ))}
                      </div>
                    ) : null}

                    {isPending ? (
                      <div className="mt-4 flex flex-wrap gap-2">
                        {isEditing ? (
                          <>
                            <button
                              type="button"
                              onClick={() => handleApproveItem(item.id, true)}
                              className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white"
                            >
                              Save & Publish
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingId(null)}
                              className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs"
                            >
                              Cancel
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => handleApproveItem(item.id, false)}
                              className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Approve & Publish
                            </button>
                            {item.itemType === 'MCQ' ? (
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingId(item.id);
                                  setEditQuestionHi(item.questionHi ?? '');
                                  setEditExplanationHi(item.explanationHi ?? '');
                                }}
                                className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium dark:border-slate-700"
                              >
                                Edit
                              </button>
                            ) : null}
                            <button
                              type="button"
                              onClick={() => handleRejectItem(item.id)}
                              className="rounded-lg border border-rose-200 px-3 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-50 dark:border-rose-900/60 dark:text-rose-300"
                            >
                              Reject
                            </button>
                          </>
                        )}
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      ) : null}

      {/* TAB 4: Bulk JSON Import with Dry-Run Validation */}
      {activeTab === 'import' ? (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 space-y-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Bulk Question Import (Dry-Run Validation & Deduplication)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Paste structured MCQ JSON array. Runs schema validation and SHA-256 + Jaccard duplicate checks before committing.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setImportJsonText(SAMPLE_BULK_IMPORT)}
              className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium dark:border-slate-800"
            >
              Load Sample JSON
            </button>
          </div>

          <textarea
            rows={10}
            value={importJsonText}
            onChange={(e) => setImportJsonText(e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 font-mono text-xs dark:border-slate-800 dark:bg-slate-950"
          />

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              disabled={!canAuthorContent}
              onClick={handleDryRun}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-blue-600 bg-blue-50 px-4 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-100 disabled:opacity-50 dark:bg-blue-950/40 dark:text-blue-300"
            >
              <Database className="h-4 w-4" />
              <span>Run Dry-Run Validation</span>
            </button>
            <button
              type="button"
              disabled={!canAuthorContent}
              onClick={handleCommitImport}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-blue-600 px-5 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
            >
              <Upload className="h-4 w-4" />
              <span>Commit Valid Non-Duplicate Rows</span>
            </button>
          </div>

          {dryRunResult ? (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs space-y-2 dark:border-slate-800 dark:bg-slate-950">
              <p className="font-mono font-semibold tabular-nums">
                Total: {dryRunResult.totalRows} · Valid: {dryRunResult.validCount} · Duplicates Skipped:{' '}
                {dryRunResult.duplicateCount} · Errors: {dryRunResult.errorCount}
              </p>
              {dryRunResult.errors.map((e, i) => (
                <p key={i} className="text-rose-600">
                  {e}
                </p>
              ))}
            </div>
          ) : null}
        </section>
      ) : null}

      {/* TAB 5: Reports & Audit Log */}
      {activeTab === 'reports' ? (
        <div className="grid gap-5 lg:grid-cols-12">
          <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 lg:col-span-6">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Student Question Reports ({reports.length})
            </h2>
            {reports.length === 0 ? (
              <p className="mt-3 text-xs text-slate-500">No question error reports submitted yet.</p>
            ) : (
              <div className="mt-3 space-y-3">
                {reports.map((rep) => (
                  <div
                    key={rep.id}
                    className="rounded-xl border border-slate-200 bg-slate-50/60 p-3.5 text-xs dark:border-slate-800 dark:bg-slate-950/40"
                  >
                    <div className="flex items-center justify-between font-mono text-[11px]">
                      <span>{rep.mcqId} (v{rep.mcqVersion})</span>
                      <span className={rep.status === 'PENDING' ? 'text-amber-600 font-bold' : 'text-emerald-600'}>
                        {rep.status}
                      </span>
                    </div>
                    <p className="mt-1 font-semibold">{rep.category}</p>
                    {rep.note ? <p className="mt-1 text-slate-600 dark:text-slate-300">{rep.note}</p> : null}

                    {rep.status === 'PENDING' ? (
                      resolvingId === rep.id ? (
                        <div className="mt-3 space-y-2 border-t border-slate-200 pt-2 dark:border-slate-800">
                          <input
                            type="text"
                            placeholder="Resolution note..."
                            value={resolutionNote}
                            onChange={(e) => setResolutionNote(e.target.value)}
                            className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs dark:border-slate-800 dark:bg-slate-900"
                          />
                          <textarea
                            rows={2}
                            placeholder="Optional explanation patch (Hindi)..."
                            value={patchExplanation}
                            onChange={(e) => setPatchExplanation(e.target.value)}
                            className="w-full rounded-lg border border-slate-200 bg-white p-2 text-xs dark:border-slate-800 dark:bg-slate-900"
                          />
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() => handleResolveReport(rep.id, 'RESOLVED')}
                              className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white"
                            >
                              Resolve & Bump Pack
                            </button>
                            <button
                              type="button"
                              onClick={() => handleResolveReport(rep.id, 'DISMISSED')}
                              className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                            >
                              Dismiss
                            </button>
                          </div>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setResolvingId(rep.id)}
                          className="mt-2 text-xs font-semibold text-blue-600 hover:underline"
                        >
                          Review & Resolve
                        </button>
                      )
                    ) : null}
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 lg:col-span-6">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Recent Admin Audit Log
            </h2>
            {!overview?.auditLogs.length ? (
              <p className="mt-3 text-xs text-slate-500">No admin actions logged yet.</p>
            ) : (
              <div className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
                {overview.auditLogs.map((log) => (
                  <div key={log.id} className="py-2 text-xs">
                    <div className="flex items-center justify-between font-mono text-[11px] text-slate-500">
                      <span>{log.actorRole} · {log.action}</span>
                      <span>{new Date(log.createdAt).toLocaleTimeString()}</span>
                    </div>
                    <p className="mt-0.5 text-slate-700 dark:text-slate-300">{log.summary}</p>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      ) : null}
    </div>
  );
};
