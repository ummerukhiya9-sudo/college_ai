import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import multer from 'multer';
import { createServer as createViteServer } from 'vite';
import {
  type AuthenticatedRequest,
  authenticateAdmin,
  claimFirstAdmin,
  hasConfiguredEnvPasscode,
  hashPassword,
  needsAdminSetup,
  requireAdmin,
  verifyAdminToken,
} from './server/auth.ts';
import {
  createNotification,
  db,
  getRagSettings,
  SAMPLE_DOCS_DIR,
  seedInstitutionalMetadata,
  UPLOADS_DIR,
} from './server/db.ts';
import {
  computeSha256,
  extractPagesFromBuffer,
  MAX_FILE_SIZE_BYTES,
  resolveSafeUploadPath,
  saveBufferToDisk,
  validateUploadedFile,
} from './server/pdf.ts';
import {
  answerQuestionWithRag,
  detectDocumentConflictsOnIngest,
  indexDocumentPages,
} from './server/rag.ts';
import { ensureSampleDocumentsSeeded } from './server/seed.ts';

const PORT = Number(process.env.PORT || 3000);
const app = express();

app.use(express.json({ limit: '2mb' }));

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_SIZE_BYTES },
});

// ---------------------------------------------------------------------------
// Public Institutional & Student Endpoints
// ---------------------------------------------------------------------------

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'CampusConnect AI' });
});

app.get('/api/public/summary', (_req, res) => {
  const docs = db
    .prepare("SELECT COUNT(*) as c, COALESCE(SUM(page_count), 0) as pages FROM documents WHERE status = 'indexed' AND is_active_policy = 1")
    .get() as { c: number; pages: number };
  const depts = db.prepare('SELECT COUNT(*) as c FROM departments').get() as { c: number };
  const queries = db.prepare('SELECT COUNT(*) as c FROM student_queries').get() as { c: number };
  const answered = db
    .prepare('SELECT COUNT(*) as c FROM student_queries WHERE answered = 1')
    .get() as { c: number };

  res.json({
    activeDocuments: docs.c,
    indexedPages: docs.pages,
    departmentsCount: depts.c,
    totalQueries: queries.c,
    answeredQueries: answered.c,
    supportedLanguages: ['English', 'Hindi', 'Kannada'],
  });
});

app.get('/api/departments', (_req, res) => {
  const rows = db.prepare('SELECT * FROM departments ORDER BY name ASC').all();
  res.json({ departments: rows });
});

app.get('/api/announcements', (_req, res) => {
  const rows = db
    .prepare(
      `SELECT a.*, d.name as department_name, d.code as department_code
       FROM announcements a
       LEFT JOIN departments d ON d.id = a.department_id
       ORDER BY a.pinned DESC, a.created_at DESC`
    )
    .all();
  res.json({ announcements: rows });
});

app.get('/api/sample-docs/:filename', (req, res) => {
  const requested = path.basename(req.params.filename);
  const resolved = path.resolve(SAMPLE_DOCS_DIR, requested);
  const baseWithSep = SAMPLE_DOCS_DIR.endsWith(path.sep)
    ? SAMPLE_DOCS_DIR
    : SAMPLE_DOCS_DIR + path.sep;
  if (!resolved.startsWith(baseWithSep) || !fs.existsSync(resolved)) {
    res.status(404).json({ error: 'Sample document not found.' });
    return;
  }
  res.download(resolved, requested);
});

app.post('/api/chat', async (req, res) => {
  try {
    const body = req.body as {
      question?: string;
      language?: 'en' | 'hi' | 'kn';
      departmentFilter?: string;
      semesterFilter?: string;
      academicYear?: string;
    };

    const question = typeof body.question === 'string' ? body.question.trim() : '';
    if (question.length < 2 || question.length > 800) {
      res.status(400).json({ error: 'Please enter a valid question between 2 and 800 characters.' });
      return;
    }

    const allowedLangs = new Set(['en', 'hi', 'kn']);
    const language = body.language && allowedLangs.has(body.language) ? body.language : 'en';

    const result = await answerQuestionWithRag({
      question,
      language,
      departmentFilter: body.departmentFilter?.trim() || undefined,
      semesterFilter: body.semesterFilter?.trim() || undefined,
      academicYear: body.academicYear?.trim() || undefined,
    });

    res.json(result);
  } catch (err) {
    console.error('Chat RAG error:', err);
    const raw = err instanceof Error ? err.message : 'Unable to process question.';
    let cleanMsg = raw;
    try {
      const jsonStart = raw.indexOf('{');
      const parsed = JSON.parse(jsonStart >= 0 ? raw.slice(jsonStart) : raw) as {
        error?: { message?: string };
      };
      if (parsed?.error?.message) cleanMsg = parsed.error.message;
    } catch {
      // keep raw message
    }
    if (raw.includes('GEMINI_API_KEY')) {
      cleanMsg =
        'The AI service is not configured. Please add a valid GEMINI_API_KEY to the .env file and restart the server.';
    }
    if (raw.includes('503') || raw.includes('high demand') || raw.includes('UNAVAILABLE')) {
      cleanMsg =
        'The AI service is temporarily busy right now. Please try your question again in a few moments.';
    }
    const status = raw.includes('GEMINI_API_KEY') || raw.includes('503') || raw.includes('UNAVAILABLE') ? 503 : 500;
    res.status(status).json({ error: cleanMsg });
  }
});

app.post('/api/feedback', (req, res) => {
  const body = req.body as { queryId?: number; rating?: string; comment?: string };
  const queryId = Number(body.queryId);
  if (!Number.isInteger(queryId) || queryId <= 0) {
    res.status(400).json({ error: 'Valid queryId is required.' });
    return;
  }
  if (body.rating !== 'up' && body.rating !== 'down') {
    res.status(400).json({ error: 'Rating must be "up" or "down".' });
    return;
  }
  const exists = db.prepare('SELECT id FROM student_queries WHERE id = ?').get(queryId);
  if (!exists) {
    res.status(404).json({ error: 'Query record not found.' });
    return;
  }
  const cleanComment = typeof body.comment === 'string' ? body.comment.trim().slice(0, 500) : null;
  db.prepare('INSERT INTO feedback (query_id, rating, comment) VALUES (?, ?, ?)').run(
    queryId,
    body.rating,
    cleanComment || null
  );
  res.status(201).json({ ok: true });
});

// ---------------------------------------------------------------------------
// Authentication Endpoints
// ---------------------------------------------------------------------------

app.get('/api/auth/status', (req, res) => {
  const header = req.headers.authorization;
  let user = null;
  if (header && header.startsWith('Bearer ')) {
    const payload = verifyAdminToken(header.slice(7).trim());
    if (payload) {
      user = { id: payload.userId, email: payload.email, name: payload.name, role: payload.role };
    }
  }
  res.json({
    needsSetup: needsAdminSetup(),
    usesEnvPasscode: hasConfiguredEnvPasscode(),
    authenticated: Boolean(user),
    user,
  });
});

app.post('/api/auth/setup', (req, res) => {
  const body = req.body as { name?: string; email?: string; password?: string };
  const result = claimFirstAdmin(body.name ?? '', body.email ?? '', body.password ?? '');
  if (!result.ok) {
    res.status(400).json({ error: result.error });
    return;
  }
  res.status(201).json({ token: result.token, user: result.user });
});

app.post('/api/auth/login', (req, res) => {
  const body = req.body as { email?: string; password?: string };
  const result = authenticateAdmin(body.email ?? '', body.password ?? '');
  if (!result.ok) {
    res.status(401).json({ error: result.error });
    return;
  }
  res.json({ token: result.token, user: result.user });
});

app.post('/api/auth/change-password', requireAdmin, (req: AuthenticatedRequest, res) => {
  if (hasConfiguredEnvPasscode()) {
    res.status(400).json({
      error: 'Administrator passcode is managed via server environment configuration.',
    });
    return;
  }
  const body = req.body as { newPassword?: string };
  const newPassword = body.newPassword ?? '';
  if (newPassword.length < 8) {
    res.status(400).json({ error: 'New password must be at least 8 characters.' });
    return;
  }
  if (!req.admin || req.admin.userId <= 0) {
    res.status(400).json({ error: 'Cannot update password for environment-based admin.' });
    return;
  }
  const newHash = hashPassword(newPassword);
  db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(newHash, req.admin.userId);
  res.json({ ok: true });
});

// ---------------------------------------------------------------------------
// Protected Administrator Endpoints
// ---------------------------------------------------------------------------

app.get('/api/admin/overview', requireAdmin, (_req, res) => {
  const totalQueries = (db.prepare('SELECT COUNT(*) as c FROM student_queries').get() as { c: number }).c;
  const answeredQueries = (
    db.prepare('SELECT COUNT(*) as c FROM student_queries WHERE answered = 1').get() as { c: number }
  ).c;
  const unansweredQueries = (
    db.prepare("SELECT COUNT(*) as c FROM unanswered_questions WHERE status = 'open'").get() as { c: number }
  ).c;
  const totalDocuments = (db.prepare('SELECT COUNT(*) as c FROM documents').get() as { c: number }).c;
  const activeDocuments = (
    db.prepare("SELECT COUNT(*) as c FROM documents WHERE is_active_policy = 1 AND status = 'indexed'").get() as {
      c: number;
    }
  ).c;
  const avgLatencyRow = db
    .prepare('SELECT COALESCE(AVG(response_time_ms), 0) as avg_ms FROM student_queries')
    .get() as { avg_ms: number };

  const recentQueries = db
    .prepare(
      `SELECT id, question, language, department_filter, answered, category, confidence_score, conflict_detected, response_time_ms, created_at
       FROM student_queries
       ORDER BY created_at DESC, id DESC
       LIMIT 8`
    )
    .all();

  const recentDocuments = db
    .prepare(
      `SELECT d.id, d.title, d.filename, d.category, d.version, d.effective_date, d.is_active_policy, d.status, d.page_count, d.chunk_count, d.created_at,
              dep.name as department_name
       FROM documents d
       LEFT JOIN departments dep ON dep.id = d.department_id
       ORDER BY d.created_at DESC, d.id DESC
       LIMIT 6`
    )
    .all();

  const topFaqs = db
    .prepare(
      `SELECT question, category, COUNT(*) as ask_count, MAX(answered) as answered
       FROM student_queries
       GROUP BY lower(trim(question))
       ORDER BY ask_count DESC, MAX(id) DESC
       LIMIT 6`
    )
    .all();

  const openGaps = db
    .prepare(
      `SELECT * FROM unanswered_questions
       WHERE status = 'open'
       ORDER BY occurrence_count DESC, created_at DESC
       LIMIT 6`
    )
    .all();

  const notifications = db
    .prepare('SELECT * FROM notifications ORDER BY is_read ASC, created_at DESC, id DESC LIMIT 10')
    .all();

  const dailyTrends = db
    .prepare(
      `SELECT date(created_at) as day,
              COUNT(*) as total,
              SUM(CASE WHEN answered = 1 THEN 1 ELSE 0 END) as answered,
              SUM(CASE WHEN answered = 0 THEN 1 ELSE 0 END) as unanswered
       FROM student_queries
       GROUP BY date(created_at)
       ORDER BY day ASC
       LIMIT 14`
    )
    .all();

  const studentActivity = db
    .prepare(
      `SELECT COALESCE(department_filter, 'All Departments') as department,
              COALESCE(semester_filter, 'Unspecified') as semester,
              COUNT(*) as query_count
       FROM student_queries
       GROUP BY department, semester
       ORDER BY query_count DESC
       LIMIT 6`
    )
    .all();

  res.json({
    stats: {
      totalQueries,
      totalDocuments,
      activeDocuments,
      answeredQueries,
      unansweredQueries,
      avgResponseTimeMs: Math.round(avgLatencyRow.avg_ms),
    },
    recentQueries,
    recentDocuments,
    topFaqs,
    openGaps,
    notifications,
    dailyTrends,
    studentActivity,
  });
});

app.get('/api/documents', requireAdmin, (req, res) => {
  const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';
  const category = typeof req.query.category === 'string' ? req.query.category.trim() : '';

  const rows = db
    .prepare(
      `SELECT d.*, dep.name as department_name, dep.code as department_code,
              (SELECT MAX(conflict_detected) FROM document_versions dv WHERE dv.document_id = d.id) as has_conflict
       FROM documents d
       LEFT JOIN departments dep ON dep.id = d.department_id
       ORDER BY d.created_at DESC, d.id DESC`
    )
    .all() as Array<Record<string, unknown>>;

  const filtered = rows.filter((r) => {
    const matchesSearch =
      !search ||
      String(r.title).toLowerCase().includes(search) ||
      String(r.filename).toLowerCase().includes(search) ||
      String(r.category).toLowerCase().includes(search);
    const matchesCat = !category || category === 'All' || r.category === category;
    return matchesSearch && matchesCat;
  });

  res.json({ documents: filtered });
});

app.get('/api/documents/:id', requireAdmin, (req, res) => {
  const docId = Number(req.params.id);
  if (!Number.isInteger(docId) || docId <= 0) {
    res.status(400).json({ error: 'Invalid document ID.' });
    return;
  }

  const doc = db
    .prepare(
      `SELECT d.*, dep.name as department_name, dep.code as department_code
       FROM documents d
       LEFT JOIN departments dep ON dep.id = d.department_id
       WHERE d.id = ?`
    )
    .get(docId);

  if (!doc) {
    res.status(404).json({ error: 'Document not found.' });
    return;
  }

  const pages = db
    .prepare('SELECT page_number, text_content FROM document_pages WHERE document_id = ? ORDER BY page_number ASC')
    .all(docId);
  const versions = db
    .prepare('SELECT * FROM document_versions WHERE document_id = ? ORDER BY created_at DESC, id DESC')
    .all(docId);

  res.json({ document: doc, pages, versions });
});

app.post('/api/documents/upload', requireAdmin, (req: AuthenticatedRequest, res) => {
  upload.single('file')(req, res, async (multerErr) => {
    if (multerErr) {
      res.status(400).json({ error: multerErr.message || 'File upload failed.' });
      return;
    }

    const file = req.file;
    if (!file) {
      res.status(400).json({ error: 'Please select a PDF, TXT, or MD file to upload.' });
      return;
    }

    const title = String(req.body.title || path.parse(file.originalname).name).trim();
    const category = String(req.body.category || 'College Circulars').trim();
    const version = String(req.body.version || '1.0').trim();
    const effectiveDate = req.body.effectiveDate ? String(req.body.effectiveDate).trim() : null;
    const departmentId = req.body.departmentId ? Number(req.body.departmentId) : null;
    const replaceDocumentId = req.body.replaceDocumentId ? Number(req.body.replaceDocumentId) : null;
    const activateImmediately = req.body.activateImmediately !== 'false';

    const validation = validateUploadedFile(file.originalname, file.mimetype, file.buffer);
    if (!validation.valid) {
      createNotification(
        'upload_error',
        `Upload Rejected: ${file.originalname}`,
        validation.error
      );
      res.status(400).json({ error: validation.error });
      return;
    }

    const fileHash = computeSha256(file.buffer);
    const duplicate = db
      .prepare('SELECT id, title FROM documents WHERE file_hash = ?')
      .get(fileHash) as { id: number; title: string } | undefined;

    if (duplicate) {
      res.status(409).json({
        error: `Duplicate document detected. Identical content already exists as "${duplicate.title}" (Document #${duplicate.id}).`,
      });
      return;
    }

    let safePath = '';
    let docId = 0;

    try {
      safePath = resolveSafeUploadPath(file.originalname);
      saveBufferToDisk(file.buffer, safePath);

      const insertDoc = db
        .prepare(
          `INSERT INTO documents
            (title, filename, stored_path, file_hash, category, department_id, version, effective_date, is_active_policy, status, file_size, uploaded_by)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'processing', ?, ?)`
        )
        .run(
          title,
          file.originalname,
          safePath,
          fileHash,
          category,
          departmentId && Number.isInteger(departmentId) ? departmentId : null,
          version,
          effectiveDate || null,
          activateImmediately ? 1 : 0,
          file.size,
          req.admin?.name || 'Administrator'
        );

      docId = Number(insertDoc.lastInsertRowid);

      const extracted = await extractPagesFromBuffer(file.buffer, validation.ext);
      const indexed = await indexDocumentPages(docId, extracted.pages);

      const fullText = extracted.pages.map((p) => p.text).join('\n');
      const conflict = await detectDocumentConflictsOnIngest(
        docId,
        title,
        category,
        effectiveDate,
        fullText,
        replaceDocumentId
      );

      if (replaceDocumentId && Number.isInteger(replaceDocumentId) && activateImmediately) {
        db.prepare('UPDATE documents SET is_active_policy = 0, updated_at = datetime(\'now\') WHERE id = ?').run(
          replaceDocumentId
        );
      }

      db.prepare(
        `INSERT INTO document_versions
          (document_id, replaced_document_id, version_label, effective_date, change_summary, conflict_detected, conflict_details, confirmed_valid)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        docId,
        replaceDocumentId && Number.isInteger(replaceDocumentId) ? replaceDocumentId : null,
        version,
        effectiveDate || null,
        conflict.changeSummary,
        conflict.conflictDetected ? 1 : 0,
        conflict.conflictDetails,
        activateImmediately ? 1 : 0
      );

      if (conflict.conflictDetected) {
        createNotification(
          'version_conflict',
          `Possible Conflict Detected: ${title}`,
          conflict.conflictDetails ?? `Review policy differences in ${category}.`,
          docId
        );
      } else if (!activateImmediately) {
        createNotification(
          'review_required',
          `Staged Document Pending Review: ${title}`,
          `Uploaded as inactive draft. Confirm active status in Document Explorer to enable student retrieval.`,
          docId
        );
      }

      const created = db.prepare('SELECT * FROM documents WHERE id = ?').get(docId);
      res.status(201).json({
        document: created,
        chunkCount: indexed.chunkCount,
        conflictDetected: conflict.conflictDetected,
        conflictDetails: conflict.conflictDetails,
      });
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : 'Document text extraction failed.';
      if (docId > 0) {
        db.prepare(
          "UPDATE documents SET status = 'failed', error_message = ?, is_active_policy = 0, updated_at = datetime('now') WHERE id = ?"
        ).run(errorMsg, docId);
      }
      createNotification('upload_error', `Processing Failed: ${title}`, errorMsg, docId || undefined);
      res.status(422).json({ error: errorMsg, documentId: docId || null });
    }
  });
});

app.patch('/api/documents/:id/active', requireAdmin, (req, res) => {
  const docId = Number(req.params.id);
  const { isActivePolicy } = req.body as { isActivePolicy?: boolean };
  const doc = db.prepare('SELECT id, status FROM documents WHERE id = ?').get(docId) as
    | { id: number; status: string }
    | undefined;
  if (!doc) {
    res.status(404).json({ error: 'Document not found.' });
    return;
  }
  if (isActivePolicy && doc.status !== 'indexed') {
    res.status(400).json({ error: 'Only successfully indexed documents can be set as active.' });
    return;
  }
  db.prepare("UPDATE documents SET is_active_policy = ?, updated_at = datetime('now') WHERE id = ?").run(
    isActivePolicy ? 1 : 0,
    docId
  );
  db.prepare('UPDATE document_versions SET confirmed_valid = ? WHERE document_id = ?').run(
    isActivePolicy ? 1 : 0,
    docId
  );
  res.json({ ok: true, isActivePolicy: Boolean(isActivePolicy) });
});

app.delete('/api/documents/:id', requireAdmin, (req, res) => {
  const docId = Number(req.params.id);
  const doc = db.prepare('SELECT stored_path FROM documents WHERE id = ?').get(docId) as
    | { stored_path: string }
    | undefined;
  if (!doc) {
    res.status(404).json({ error: 'Document not found.' });
    return;
  }
  db.prepare('DELETE FROM documents WHERE id = ?').run(docId);

  // Safely delete uploaded file only if located inside UPLOADS_DIR
  const resolved = path.resolve(doc.stored_path);
  const uploadsWithSep = UPLOADS_DIR.endsWith(path.sep) ? UPLOADS_DIR : UPLOADS_DIR + path.sep;
  if (resolved.startsWith(uploadsWithSep) && fs.existsSync(resolved)) {
    fs.unlinkSync(resolved);
  }
  res.json({ ok: true });
});

app.get('/api/analytics', requireAdmin, (req, res) => {
  const days = Math.min(90, Math.max(7, Number(req.query.days) || 30));

  const totals = db
    .prepare(
      `SELECT COUNT(*) as total,
              SUM(CASE WHEN answered = 1 THEN 1 ELSE 0 END) as answered,
              SUM(CASE WHEN answered = 0 THEN 1 ELSE 0 END) as unanswered,
              COALESCE(AVG(response_time_ms), 0) as avg_ms
       FROM student_queries
       WHERE created_at >= datetime('now', ?)`
    )
    .get(`-${days} days`) as {
    total: number;
    answered: number;
    unanswered: number;
    avg_ms: number;
  };

  const dailyTrends = db
    .prepare(
      `SELECT date(created_at) as day,
              COUNT(*) as total,
              SUM(CASE WHEN answered = 1 THEN 1 ELSE 0 END) as answered,
              SUM(CASE WHEN answered = 0 THEN 1 ELSE 0 END) as unanswered
       FROM student_queries
       WHERE created_at >= datetime('now', ?)
       GROUP BY date(created_at)
       ORDER BY day ASC`
    )
    .all(`-${days} days`);

  const topCategories = db
    .prepare(
      `SELECT category, COUNT(*) as count
       FROM student_queries
       WHERE created_at >= datetime('now', ?)
       GROUP BY category
       ORDER BY count DESC
       LIMIT 8`
    )
    .all(`-${days} days`);

  const topQuestions = db
    .prepare(
      `SELECT question, category, COUNT(*) as count, MAX(answered) as answered
       FROM student_queries
       WHERE created_at >= datetime('now', ?)
       GROUP BY lower(trim(question))
       ORDER BY count DESC, MAX(id) DESC
       LIMIT 10`
    )
    .all(`-${days} days`);

  const languageBreakdown = db
    .prepare(
      `SELECT language, COUNT(*) as count
       FROM student_queries
       WHERE created_at >= datetime('now', ?)
       GROUP BY language
       ORDER BY count DESC`
    )
    .all(`-${days} days`);

  const feedbackSummary = db
    .prepare(
      `SELECT SUM(CASE WHEN rating = 'up' THEN 1 ELSE 0 END) as positive,
              SUM(CASE WHEN rating = 'down' THEN 1 ELSE 0 END) as negative,
              COUNT(*) as total
       FROM feedback`
    )
    .get();

  const recentFeedback = db
    .prepare(
      `SELECT f.*, q.question, q.category
       FROM feedback f
       JOIN student_queries q ON q.id = f.query_id
       ORDER BY f.created_at DESC, f.id DESC
       LIMIT 10`
    )
    .all();

  // Compute document citation usage from real query citation JSON
  const queryRows = db
    .prepare('SELECT citations_json FROM student_queries WHERE answered = 1')
    .all() as Array<{ citations_json: string }>;
  const docHits = new Map<number, { documentId: number; documentName: string; citations: number }>();
  for (const row of queryRows) {
    try {
      const cits = JSON.parse(row.citations_json) as Array<{
        documentId: number;
        documentName: string;
      }>;
      for (const c of cits) {
        const cur = docHits.get(c.documentId) ?? {
          documentId: c.documentId,
          documentName: c.documentName,
          citations: 0,
        };
        cur.citations += 1;
        docHits.set(c.documentId, cur);
      }
    } catch {
      // ignore malformed JSON
    }
  }
  const documentUsage = Array.from(docHits.values()).sort((a, b) => b.citations - a.citations);

  res.json({
    totals: {
      total: totals.total || 0,
      answered: totals.answered || 0,
      unanswered: totals.unanswered || 0,
      avgResponseTimeMs: Math.round(totals.avg_ms || 0),
    },
    dailyTrends,
    topCategories,
    topQuestions,
    languageBreakdown,
    feedbackSummary,
    recentFeedback,
    documentUsage,
  });
});

app.get('/api/questions/unanswered', requireAdmin, (_req, res) => {
  const questions = db
    .prepare(
      `SELECT uq.*, sq.department_filter, sq.semester_filter, sq.academic_year
       FROM unanswered_questions uq
       LEFT JOIN student_queries sq ON sq.id = uq.query_id
       ORDER BY CASE WHEN uq.status = 'open' THEN 0 ELSE 1 END, uq.occurrence_count DESC, uq.created_at DESC`
    )
    .all();

  const gapRecommendations = db
    .prepare(
      `SELECT category, COUNT(*) as open_count, SUM(occurrence_count) as total_asks
       FROM unanswered_questions
       WHERE status = 'open'
       GROUP BY category
       ORDER BY total_asks DESC`
    )
    .all();

  res.json({ questions, gapRecommendations });
});

app.patch('/api/questions/:id/resolve', requireAdmin, (req: AuthenticatedRequest, res) => {
  const id = Number(req.params.id);
  const { resolutionNote, category } = req.body as { resolutionNote?: string; category?: string };
  const row = db.prepare('SELECT id FROM unanswered_questions WHERE id = ?').get(id);
  if (!row) {
    res.status(404).json({ error: 'Unanswered question not found.' });
    return;
  }
  db.prepare(
    `UPDATE unanswered_questions
     SET status = 'resolved',
         resolution_note = ?,
         category = COALESCE(?, category),
         resolved_by = ?,
         resolved_at = datetime('now')
     WHERE id = ?`
  ).run(
    resolutionNote?.trim() || 'Resolved after updating institutional documentation.',
    category?.trim() || null,
    req.admin?.name || 'Administrator',
    id
  );
  res.json({ ok: true });
});

app.get('/api/admin/queries', requireAdmin, (req, res) => {
  const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';
  const status = typeof req.query.status === 'string' ? req.query.status : 'all';

  const rows = db
    .prepare(
      `SELECT q.*,
              (SELECT rating FROM feedback f WHERE f.query_id = q.id ORDER BY f.id DESC LIMIT 1) as feedback_rating
       FROM student_queries q
       ORDER BY q.created_at DESC, q.id DESC
       LIMIT 200`
    )
    .all() as Array<Record<string, unknown>>;

  const filtered = rows.filter((r) => {
    const matchText =
      !search ||
      String(r.question).toLowerCase().includes(search) ||
      String(r.answer).toLowerCase().includes(search) ||
      String(r.category).toLowerCase().includes(search);
    const matchStatus =
      status === 'all' ||
      (status === 'answered' && Number(r.answered) === 1) ||
      (status === 'unanswered' && Number(r.answered) === 0);
    return matchText && matchStatus;
  });

  res.json({ queries: filtered });
});

app.get('/api/admin/students-activity', requireAdmin, (_req, res) => {
  const byContext = db
    .prepare(
      `SELECT COALESCE(department_filter, 'General / Unspecified') as department,
              COALESCE(semester_filter, 'All Semesters') as semester,
              COALESCE(academic_year, '2026-27') as academic_year,
              language,
              COUNT(*) as total_queries,
              SUM(CASE WHEN answered = 1 THEN 1 ELSE 0 END) as answered_queries,
              MAX(created_at) as last_active
       FROM student_queries
       GROUP BY department, semester, academic_year, language
       ORDER BY total_queries DESC`
    )
    .all();
  res.json({ activity: byContext });
});

app.post('/api/announcements', requireAdmin, (req: AuthenticatedRequest, res) => {
  const body = req.body as {
    title?: string;
    body?: string;
    category?: string;
    departmentId?: number | null;
    pinned?: boolean;
  };
  const title = body.title?.trim() ?? '';
  const content = body.body?.trim() ?? '';
  if (title.length < 3 || content.length < 5) {
    res.status(400).json({ error: 'Announcement title and body are required.' });
    return;
  }
  const result = db
    .prepare(
      'INSERT INTO announcements (title, body, category, department_id, published_by, pinned) VALUES (?, ?, ?, ?, ?, ?)'
    )
    .run(
      title,
      content,
      body.category?.trim() || 'General',
      body.departmentId ? Number(body.departmentId) : null,
      req.admin?.name || 'Administrator',
      body.pinned ? 1 : 0
    );
  const created = db.prepare('SELECT * FROM announcements WHERE id = ?').get(Number(result.lastInsertRowid));
  res.status(201).json({ announcement: created });
});

app.delete('/api/announcements/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  db.prepare('DELETE FROM announcements WHERE id = ?').run(id);
  res.json({ ok: true });
});

app.post('/api/departments', requireAdmin, (req, res) => {
  const body = req.body as {
    code?: string;
    name?: string;
    headName?: string;
    building?: string;
    contactEmail?: string;
    description?: string;
  };
  const code = body.code?.trim().toUpperCase() ?? '';
  const name = body.name?.trim() ?? '';
  if (code.length < 2 || name.length < 3) {
    res.status(400).json({ error: 'Department code and name are required.' });
    return;
  }
  try {
    const result = db
      .prepare(
        'INSERT INTO departments (code, name, head_name, building, contact_email, description) VALUES (?, ?, ?, ?, ?, ?)'
      )
      .run(
        code,
        name,
        body.headName?.trim() || 'Department Chair',
        body.building?.trim() || 'Main Academic Block',
        body.contactEmail?.trim() || `${code.toLowerCase()}@campusconnect.edu`,
        body.description?.trim() || 'Academic department.'
      );
    const created = db.prepare('SELECT * FROM departments WHERE id = ?').get(Number(result.lastInsertRowid));
    res.status(201).json({ department: created });
  } catch {
    res.status(409).json({ error: `Department code "${code}" already exists.` });
  }
});

app.delete('/api/departments/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  db.prepare('DELETE FROM departments WHERE id = ?').run(id);
  res.json({ ok: true });
});

app.patch('/api/notifications/:id/read', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  db.prepare('UPDATE notifications SET is_read = 1 WHERE id = ?').run(id);
  res.json({ ok: true });
});

app.get('/api/admin/settings', requireAdmin, (_req, res) => {
  res.json({ settings: getRagSettings() });
});

app.patch('/api/admin/settings', requireAdmin, (req, res) => {
  const body = req.body as {
    chunkSize?: number;
    chunkOverlap?: number;
    topK?: number;
    relevanceThreshold?: number;
    conflictDetectionEnabled?: boolean;
  };
  const current = getRagSettings();
  const chunkSize = Math.max(300, Math.min(1800, Number(body.chunkSize ?? current.chunk_size)));
  const chunkOverlap = Math.max(0, Math.min(400, Number(body.chunkOverlap ?? current.chunk_overlap)));
  const topK = Math.max(2, Math.min(12, Number(body.topK ?? current.top_k)));
  const threshold = Math.max(0.05, Math.min(0.85, Number(body.relevanceThreshold ?? current.relevance_threshold)));
  const conflictEnabled =
    body.conflictDetectionEnabled !== undefined
      ? body.conflictDetectionEnabled
        ? 1
        : 0
      : current.conflict_detection_enabled;

  db.prepare(
    `UPDATE rag_settings
     SET chunk_size = ?, chunk_overlap = ?, top_k = ?, relevance_threshold = ?, conflict_detection_enabled = ?, updated_at = datetime('now')
     WHERE id = 1`
  ).run(chunkSize, chunkOverlap, topK, threshold, conflictEnabled);

  res.json({ settings: getRagSettings() });
});

app.post('/api/admin/reindex', requireAdmin, async (_req, res) => {
  try {
    const docs = db
      .prepare("SELECT id FROM documents WHERE status = 'indexed'")
      .all() as Array<{ id: number }>;
    let totalChunks = 0;
    for (const d of docs) {
      const pages = db
        .prepare('SELECT page_number as pageNumber, text_content as text FROM document_pages WHERE document_id = ? ORDER BY page_number ASC')
        .all(d.id) as Array<{ pageNumber: number; text: string }>;
      const resIdx = await indexDocumentPages(d.id, pages);
      totalChunks += resIdx.chunkCount;
    }
    res.json({ ok: true, documentsReindexed: docs.length, totalChunks });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Re-index failed.' });
  }
});

// ---------------------------------------------------------------------------
// Vite Dev Middleware & Production Static Server
// ---------------------------------------------------------------------------

async function startServer() {
  seedInstitutionalMetadata();

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`CampusConnect AI server running on http://0.0.0.0:${PORT}`);
    // Seed sample official PDFs after server starts listening so boot stays instantaneous
    ensureSampleDocumentsSeeded().catch((err) => {
      console.error('Sample document seeding error:', err);
    });
  });
}

startServer();
