import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { Router } from 'express';
import multer from 'multer';
import db, { getUploadsDir } from '../config/db.ts';
import { optionalAuth, requireAuth } from '../middleware/auth.ts';
import { logAudit } from '../services/auditService.ts';
import { sanitizeString } from '../utils/validators.ts';

const router = Router();

const ALLOWED_EXTENSIONS = new Set(['.pdf', '.doc', '.docx', '.ppt', '.pptx', '.txt', '.md', '.zip', '.png', '.jpg', '.jpeg']);
const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'text/plain',
  'text/markdown',
  'application/zip',
  'application/x-zip-compressed',
  'image/png',
  'image/jpeg',
  'application/octet-stream',
]);

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, getUploadsDir());
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const safeName = `${Date.now()}-${crypto.randomBytes(10).toString('hex')}${ext}`;
    cb(null, safeName);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10 MB limit
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (!ALLOWED_EXTENSIONS.has(ext)) {
      cb(new Error('Unsupported file extension. Allowed: PDF, DOC/DOCX, PPT/PPTX, TXT, MD, ZIP, PNG, JPG.'));
      return;
    }
    if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
      cb(new Error('Invalid file MIME type.'));
      return;
    }
    cb(null, true);
  },
});

const VALID_CATEGORIES = new Set(['PYQ', 'Notes', 'Lab Manual', 'Cheat Sheet', 'Slides', 'Project Report']);

router.get('/', optionalAuth, (req, res) => {
  const search = sanitizeString(req.query.search, 120).toLowerCase();
  const subject = sanitizeString(req.query.subject, 120);
  const category = sanitizeString(req.query.category, 60);
  const semester = req.query.semester ? Number(req.query.semester) : null;
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 12));
  const offset = (page - 1) * limit;

  const conditions: string[] = ["r.status = 'ACTIVE'"];
  const params: Array<string | number> = [];

  if (!req.user) {
    conditions.push('r.is_public_preview = 1');
  }
  if (subject) {
    conditions.push('r.subject = ?');
    params.push(subject);
  }
  if (category) {
    conditions.push('r.category = ?');
    params.push(category);
  }
  if (semester && Number.isInteger(semester)) {
    conditions.push('r.semester = ?');
    params.push(semester);
  }
  if (search) {
    conditions.push('(LOWER(r.title) LIKE ? OR LOWER(r.description) LIKE ? OR LOWER(r.subject) LIKE ?)');
    const like = `%${search}%`;
    params.push(like, like, like);
  }

  const whereClause = `WHERE ${conditions.join(' AND ')}`;

  const totalRow = db
    .prepare(`SELECT COUNT(*) as cnt FROM resources r ${whereClause}`)
    .get(...params) as { cnt: number };

  const rows = db
    .prepare(
      `SELECT r.id, r.title, r.description, r.subject, r.semester, r.category,
              r.file_name, r.mime_type, r.file_size, r.download_count,
              r.is_public_preview, r.uploaded_by, r.created_at,
              u.full_name as uploader_name
       FROM resources r
       JOIN users u ON u.id = r.uploaded_by
       ${whereClause}
       ORDER BY r.created_at DESC, r.id DESC
       LIMIT ? OFFSET ?`
    )
    .all(...params, limit, offset) as Array<{
    id: number;
    title: string;
    description: string;
    subject: string;
    semester: number;
    category: string;
    file_name: string;
    mime_type: string;
    file_size: number;
    download_count: number;
    is_public_preview: number;
    uploaded_by: number;
    created_at: string;
    uploader_name: string;
  }>;

  const subjects = db
    .prepare("SELECT DISTINCT subject FROM resources WHERE status = 'ACTIVE' ORDER BY subject ASC")
    .all() as Array<{ subject: string }>;

  res.json({
    items: rows.map((r) => ({
      id: r.id,
      title: r.title,
      description: r.description,
      subject: r.subject,
      semester: r.semester,
      category: r.category,
      fileName: r.file_name,
      mimeType: r.mime_type,
      fileSize: r.file_size,
      downloadCount: r.download_count,
      isPublicPreview: r.is_public_preview === 1,
      uploadedBy: r.uploaded_by,
      uploaderName: r.uploader_name,
      createdAt: r.created_at,
    })),
    total: totalRow.cnt,
    page,
    limit,
    subjects: subjects.map((s) => s.subject),
  });
});

router.post('/', requireAuth, (req, res) => {
  upload.single('file')(req, res, (err) => {
    if (err) {
      res.status(400).json({ error: err.message || 'File upload failed.' });
      return;
    }

    if (!req.file) {
      res.status(400).json({ error: 'Please attach a valid resource file.' });
      return;
    }

    const title = sanitizeString(req.body?.title, 180);
    const description = sanitizeString(req.body?.description, 1000);
    const subject = sanitizeString(req.body?.subject, 120);
    const semester = Math.min(8, Math.max(1, Number(req.body?.semester) || 1));
    const category = sanitizeString(req.body?.category, 60);
    const isPublicPreview = req.body?.isPublicPreview === 'false' || req.body?.isPublicPreview === false ? 0 : 1;

    if (title.length < 3 || subject.length < 2 || !VALID_CATEGORIES.has(category)) {
      fs.unlinkSync(req.file.path);
      res.status(400).json({ error: 'Title, subject, and a valid category are required.' });
      return;
    }

    const result = db
      .prepare(
        `INSERT INTO resources
         (title, description, subject, semester, category, file_name, stored_name, mime_type, file_size, uploaded_by, is_public_preview, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'ACTIVE')`
      )
      .run(
        title,
        description || 'Uploaded academic resource',
        subject,
        semester,
        category,
        req.file.originalname,
        req.file.filename,
        req.file.mimetype,
        req.file.size,
        req.user!.id,
        isPublicPreview
      );

    const resourceId = Number(result.lastInsertRowid);
    logAudit(req.user!.id, 'RESOURCE_UPLOAD', 'resource', resourceId, `Uploaded ${title} (${category})`);

    res.status(201).json({
      id: resourceId,
      title,
      description,
      subject,
      semester,
      category,
      fileName: req.file.originalname,
      fileSize: req.file.size,
    });
  });
});

router.get('/:id/download', requireAuth, (req, res) => {
  const resourceId = Number(req.params.id);
  if (!Number.isInteger(resourceId) || resourceId <= 0) {
    res.status(400).json({ error: 'Invalid resource ID.' });
    return;
  }

  const resource = db
    .prepare("SELECT id, file_name, stored_name, mime_type FROM resources WHERE id = ? AND status = 'ACTIVE'")
    .get(resourceId) as
    | { id: number; file_name: string; stored_name: string; mime_type: string }
    | undefined;

  if (!resource) {
    res.status(404).json({ error: 'Resource not found.' });
    return;
  }

  const safePath = path.join(getUploadsDir(), path.basename(resource.stored_name));
  if (!fs.existsSync(safePath)) {
    res.status(404).json({ error: 'Stored file missing on server.' });
    return;
  }

  db.prepare('UPDATE resources SET download_count = download_count + 1 WHERE id = ?').run(resourceId);

  res.setHeader('Content-Type', resource.mime_type || 'application/octet-stream');
  res.download(safePath, resource.file_name);
});

router.delete('/:id', requireAuth, (req, res) => {
  const resourceId = Number(req.params.id);
  const resource = db
    .prepare('SELECT id, uploaded_by, title FROM resources WHERE id = ?')
    .get(resourceId) as { id: number; uploaded_by: number; title: string } | undefined;

  if (!resource) {
    res.status(404).json({ error: 'Resource not found.' });
    return;
  }

  if (resource.uploaded_by !== req.user!.id && req.user!.role !== 'ADMIN') {
    res.status(403).json({ error: 'You do not have permission to archive this resource.' });
    return;
  }

  db.prepare("UPDATE resources SET status = 'ARCHIVED', updated_at = datetime('now') WHERE id = ?").run(resourceId);
  logAudit(req.user!.id, 'RESOURCE_ARCHIVE', 'resource', resourceId, `Archived resource: ${resource.title}`);
  res.json({ ok: true });
});

export default router;
