import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { normalizeChapterId } from './src/constants/taxonomy.ts';
import type { AdminRole, QuizAttempt } from './src/types/vijeta.ts';
import { analyzeAdminPyqPattern, generateAdminContentFromMaterial } from './server/geminiAdmin.ts';
import { store } from './server/store.ts';

const PORT = 3000;

function requireAdminRole(allowed: AdminRole[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    const roleHeader = String(req.header('x-admin-role') ?? '').trim().toUpperCase() as AdminRole;
    if (!allowed.includes(roleHeader)) {
      res.status(403).json({
        error: `Forbidden: requires one of [${allowed.join(', ')}] admin roles.`,
      });
      return;
    }
    next();
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '4mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'vijeta-api', timestamp: new Date().toISOString() });
  });

  // ==================== STUDENT CONTENT & TEST ENDPOINTS (NO AI) ====================
  app.get('/api/content/manifest', (_req, res) => {
    res.json(store.getManifest());
  });

  app.get('/api/content/starter', (_req, res) => {
    res.json(store.getStarterPack());
  });

  app.get('/api/content/pack/:chapterId', (req, res) => {
    const chapterId = normalizeChapterId(req.params.chapterId);
    res.json(store.getChapterPack(chapterId));
  });

  app.get('/api/content/search', (req, res) => {
    const q = String(req.query.q ?? '');
    const chapterId = req.query.chapterId ? String(req.query.chapterId) : undefined;
    const difficulty = req.query.difficulty ? String(req.query.difficulty) : undefined;
    res.json(store.searchContent(q, chapterId, difficulty));
  });

  app.post('/api/quiz/submit', (req, res) => {
    const body = req.body as {
      attempt?: QuizAttempt;
      displayName?: string;
      photoInitials?: string;
      leaderboardOptIn?: boolean;
    };
    if (!body?.attempt || !Array.isArray(body.attempt.questionIds)) {
      res.status(400).json({ error: 'Invalid quiz attempt payload.' });
      return;
    }
    const finalized = store.submitQuizAttempt({
      attempt: body.attempt,
      displayName: body.displayName ?? 'VIJETA Learner',
      photoInitials: body.photoInitials ?? 'VJ',
      leaderboardOptIn: Boolean(body.leaderboardOptIn),
    });
    res.json({ attempt: finalized });
  });

  app.get('/api/leaderboard', (req, res) => {
    const currentUser = String(req.query.name ?? '');
    res.json({ entries: store.getLeaderboard(currentUser) });
  });

  app.post('/api/reports', (req, res) => {
    const body = req.body as {
      mcqId?: string;
      mcqVersion?: number;
      chapterId?: string;
      category?: 'WRONG_ANSWER' | 'WRONG_EXPLANATION' | 'OUTDATED' | 'LANGUAGE_ISSUE' | 'OTHER';
      note?: string;
    };
    if (!body?.mcqId || !body?.category) {
      res.status(400).json({ error: 'mcqId and category are required.' });
      return;
    }
    const created = store.submitReport({
      mcqId: body.mcqId,
      mcqVersion: Number(body.mcqVersion ?? 1),
      chapterId: normalizeChapterId(body.chapterId),
      category: body.category,
      note: String(body.note ?? '').slice(0, 600),
    });
    res.status(201).json({ report: created });
  });

  // ==================== ADMIN-ONLY ENDPOINTS ====================
  app.get(
    '/api/admin/overview',
    requireAdminRole(['SUPER_ADMIN', 'CONTENT_ADMIN', 'REVIEWER']),
    (_req, res) => {
      res.json(store.getAdminOverview());
    }
  );

  app.get(
    '/api/admin/queue',
    requireAdminRole(['SUPER_ADMIN', 'CONTENT_ADMIN', 'REVIEWER']),
    (_req, res) => {
      res.json({ items: store.getStagingQueue() });
    }
  );

  app.post(
    '/api/admin/ai/generate',
    requireAdminRole(['SUPER_ADMIN', 'CONTENT_ADMIN']),
    async (req, res) => {
      try {
        const actorRole = String(req.header('x-admin-role')).toUpperCase() as AdminRole;
        const body = req.body as {
          chapterId?: string;
          topicHi?: string;
          materialText?: string;
          mcqCount?: number;
          flashcardCount?: number;
          useWebSearch?: boolean;
          sourceBook?: string;
        };
        const chapterId = normalizeChapterId(body.chapterId);
        const { items, citations } = await generateAdminContentFromMaterial({
          chapterId,
          topicHi: String(body.topicHi ?? ''),
          materialText: String(body.materialText ?? ''),
          mcqCount: Number(body.mcqCount ?? 2),
          flashcardCount: Number(body.flashcardCount ?? 2),
          useWebSearch: body.useWebSearch !== false,
          sourceBook: String(body.sourceBook ?? 'Admin Authorized Source'),
        });
        const staged = store.stageGeneratedItems(items, actorRole);
        res.json({ generatedCount: staged.length, items: staged, citations });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Admin AI generation failed.';
        res.status(500).json({ error: message });
      }
    }
  );

  app.post(
    '/api/admin/ai/analyze-pyq',
    requireAdminRole(['SUPER_ADMIN', 'CONTENT_ADMIN']),
    async (req, res) => {
      try {
        const actorRole = String(req.header('x-admin-role')).toUpperCase() as AdminRole;
        const body = req.body as { examName?: string; pyqText?: string };
        if (!body.pyqText?.trim()) {
          res.status(400).json({ error: 'pyqText is required for internal pattern analysis.' });
          return;
        }
        const blueprint = await analyzeAdminPyqPattern({
          examName: String(body.examName ?? 'RPSC / RSSB Exam'),
          pyqText: body.pyqText,
        });
        const saved = store.savePyqBlueprint(blueprint, actorRole);
        res.json({ blueprint: saved });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'PYQ pattern analysis failed.';
        res.status(500).json({ error: message });
      }
    }
  );

  app.post(
    '/api/admin/queue/:id/approve',
    requireAdminRole(['SUPER_ADMIN', 'CONTENT_ADMIN', 'REVIEWER']),
    (req, res) => {
      try {
        const actorRole = String(req.header('x-admin-role')).toUpperCase() as AdminRole;
        const result = store.approveStagingItem(req.params.id, actorRole, req.body?.edits);
        if (!result) {
          res.status(404).json({ error: 'Staged item not found.' });
          return;
        }
        res.json(result);
      } catch (err) {
        res.status(409).json({ error: err instanceof Error ? err.message : 'Approval conflict.' });
      }
    }
  );

  app.post(
    '/api/admin/queue/bulk-approve',
    requireAdminRole(['SUPER_ADMIN', 'CONTENT_ADMIN', 'REVIEWER']),
    (req, res) => {
      const actorRole = String(req.header('x-admin-role')).toUpperCase() as AdminRole;
      const ids = Array.isArray(req.body?.ids) ? (req.body.ids as string[]) : [];
      let approvedCount = 0;
      const errors: string[] = [];
      for (const id of ids) {
        try {
          const resItem = store.approveStagingItem(id, actorRole);
          if (resItem) approvedCount++;
        } catch (err) {
          errors.push(`${id}: ${err instanceof Error ? err.message : 'Blocked'}`);
        }
      }
      res.json({ approvedCount, errors });
    }
  );

  app.post(
    '/api/admin/queue/:id/reject',
    requireAdminRole(['SUPER_ADMIN', 'CONTENT_ADMIN', 'REVIEWER']),
    (req, res) => {
      const actorRole = String(req.header('x-admin-role')).toUpperCase() as AdminRole;
      const item = store.rejectStagingItem(req.params.id, actorRole);
      if (!item) {
        res.status(404).json({ error: 'Staged item not found.' });
        return;
      }
      res.json({ item });
    }
  );

  app.post(
    '/api/admin/import/dry-run',
    requireAdminRole(['SUPER_ADMIN', 'CONTENT_ADMIN']),
    (req, res) => {
      const records = Array.isArray(req.body?.records) ? req.body.records : [];
      res.json(store.dryRunBulkImport(records));
    }
  );

  app.post(
    '/api/admin/import/commit',
    requireAdminRole(['SUPER_ADMIN', 'CONTENT_ADMIN']),
    (req, res) => {
      const actorRole = String(req.header('x-admin-role')).toUpperCase() as AdminRole;
      const records = Array.isArray(req.body?.records) ? req.body.records : [];
      res.json(store.commitBulkImport(records, actorRole));
    }
  );

  app.get(
    '/api/admin/reports',
    requireAdminRole(['SUPER_ADMIN', 'CONTENT_ADMIN', 'REVIEWER']),
    (_req, res) => {
      res.json({ reports: store.getReports() });
    }
  );

  app.post(
    '/api/admin/reports/:id/resolve',
    requireAdminRole(['SUPER_ADMIN', 'CONTENT_ADMIN', 'REVIEWER']),
    (req, res) => {
      const actorRole = String(req.header('x-admin-role')).toUpperCase() as AdminRole;
      const action = req.body?.action === 'DISMISSED' ? 'DISMISSED' : 'RESOLVED';
      const resolved = store.resolveReport(
        req.params.id,
        actorRole,
        action,
        String(req.body?.resolutionNote ?? ''),
        req.body?.mcqPatch
      );
      if (!resolved) {
        res.status(404).json({ error: 'Report not found.' });
        return;
      }
      res.json({ report: resolved });
    }
  );

  // ==================== VITE / STATIC SERVING ====================
  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`VIJETA server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start VIJETA server:', err);
  process.exit(1);
});
