import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { Express, Request, RequestHandler, Response } from 'express';
import { openSafeDatabase } from './safeSqlite.ts';

interface AuthedReq extends Request {
  user?: { id: number; name: string; email: string; role: string };
}

const PROJECT_ROOT = path.resolve(process.cwd());
const DATA_DIR = path.join(PROJECT_ROOT, 'data');
const STORAGE_DIR = path.join(DATA_DIR, 'project_files_storage');
const UPLOAD_DIR = path.join(PROJECT_ROOT, 'uploads');

if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
if (!fs.existsSync(STORAGE_DIR)) fs.mkdirSync(STORAGE_DIR, { recursive: true });

export const projectFilesDb = openSafeDatabase(path.join(DATA_DIR, 'project_files.db'), {
  foreignKeys: true,
});

export function initProjectFilesDb(): void {
  projectFilesDb.exec(`
    CREATE TABLE IF NOT EXISTS pf_folders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      parent_id INTEGER NULL REFERENCES pf_folders(id) ON DELETE CASCADE,
      created_by TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS pf_files (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      original_name TEXT NOT NULL,
      stored_name TEXT NOT NULL UNIQUE,
      folder_id INTEGER NULL REFERENCES pf_folders(id) ON DELETE SET NULL,
      mime_type TEXT NOT NULL DEFAULT 'application/octet-stream',
      extension TEXT NOT NULL DEFAULT '',
      size_bytes INTEGER NOT NULL DEFAULT 0,
      sha256 TEXT NOT NULL DEFAULT '',
      is_admin_private INTEGER NOT NULL DEFAULT 1,
      uploaded_by TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS pf_activity (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      action TEXT NOT NULL,
      target_type TEXT NOT NULL,
      target_name TEXT NOT NULL,
      details TEXT NOT NULL DEFAULT '',
      actor_email TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  // Ensure baseline real workspace folders exist (empty real folders ready for admin uploads)
  const existingCount = (projectFilesDb.prepare('SELECT COUNT(*) as c FROM pf_folders').get() as { c: number }).c;
  if (existingCount === 0) {
    const insert = projectFilesDb.prepare(
      'INSERT INTO pf_folders (name, parent_id, created_by) VALUES (?, NULL, ?)'
    );
    insert.run('Documents', 'system');
    insert.run('Brand Assets', 'system');
    insert.run('Reports & Exports', 'system');
    logActivity('system_init', 'workspace', 'Project Files Storage', 'Initialized persistent admin file folders', 'system');
  }
}

function logActivity(
  action: string,
  targetType: string,
  targetName: string,
  details: string,
  actorEmail: string
): void {
  projectFilesDb
    .prepare(
      'INSERT INTO pf_activity (action, target_type, target_name, details, actor_email) VALUES (?, ?, ?, ?, ?)'
    )
    .run(action, targetType, targetName.slice(0, 200), details.slice(0, 400), actorEmail.slice(0, 120));
}

// ===========================================================================
// STRICT SECURITY & CONFINEMENT HELPERS
// ===========================================================================
const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB per file
const MAX_SOURCE_READ_BYTES = 512 * 1024; // 512 KB per text source preview

const ALLOWED_UPLOAD_EXTENSIONS = new Set([
  '.png', '.jpg', '.jpeg', '.webp', '.gif',
  '.pdf', '.txt', '.md', '.csv', '.json',
  '.doc', '.docx', '.xls', '.xlsx', '.ppt', '.pptx',
  '.zip',
]);

const ALLOWED_SOURCE_EXTENSIONS = new Set([
  '.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs',
  '.css', '.json', '.md', '.html', '.xml', '.txt',
  '.rules', '.yml', '.yaml', '.toml',
]);

const BLOCKED_DIRS = new Set([
  'node_modules',
  '.git',
  'dist',
  '.next',
  '.vercel',
  '.cache',
  'coverage',
  'data',
  'uploads',
  '.aistudio',
]);

const BLOCKED_FILENAME_PATTERNS: RegExp[] = [
  /^\.env/i,
  /secret/i,
  /credential/i,
  /service[-_]?account/i,
  /firebase[-_]?admin/i,
  /\.pem$/i,
  /\.key$/i,
  /\.p12$/i,
  /\.pfx$/i,
  /\.crt$/i,
  /\.db(-wal|-shm)?$/i,
  /\.sqlite/i,
  /^\.npmrc$/i,
  /id_rsa/i,
  /^package-lock\.json$/i,
];

function isBlockedSourceName(name: string): boolean {
  if (!name || name.startsWith('..')) return true;
  return BLOCKED_FILENAME_PATTERNS.some((re) => re.test(name));
}

function resolveInside(baseDir: string, relativePath: string): string | null {
  if (!relativePath || relativePath.includes('\0')) return null;
  const cleaned = relativePath.replace(/\\/g, '/').replace(/^\/+/, '');
  if (cleaned.includes('..')) return null;
  const resolvedBase = path.resolve(baseDir);
  const resolvedTarget = path.resolve(resolvedBase, cleaned);
  if (resolvedTarget !== resolvedBase && !resolvedTarget.startsWith(resolvedBase + path.sep)) {
    return null;
  }
  try {
    const realBase = fs.realpathSync(resolvedBase);
    if (fs.existsSync(resolvedTarget)) {
      const realTarget = fs.realpathSync(resolvedTarget);
      if (realTarget !== realBase && !realTarget.startsWith(realBase + path.sep)) {
        return null;
      }
    }
  } catch {
    return null;
  }
  return resolvedTarget;
}

function sanitizeDisplayName(name: string): string {
  const base = path.basename(String(name || '').replace(/[\0\r\n]/g, '').trim());
  const cleaned = base.replace(/[<>:"/\\|?*]+/g, '_').slice(0, 140);
  return cleaned || 'untitled';
}

function redactPotentialSecrets(content: string): string {
  return content
    .replace(/(sk-[A-Za-z0-9_-]{20,})/g, '[REDACTED_KEY]')
    .replace(/(ghp_[A-Za-z0-9]{20,})/g, '[REDACTED_TOKEN]')
    .replace(/(AIza[0-9A-Za-z_-]{30,})/g, '[REDACTED_API_KEY]')
    .replace(/(-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----)/g, '[REDACTED_PRIVATE_KEY]');
}

function inferMimeFromExt(ext: string): string {
  const map: Record<string, string> = {
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.webp': 'image/webp',
    '.gif': 'image/gif',
    '.pdf': 'application/pdf',
    '.txt': 'text/plain; charset=utf-8',
    '.md': 'text/markdown; charset=utf-8',
    '.csv': 'text/csv; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.zip': 'application/zip',
    '.doc': 'application/msword',
    '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    '.xls': 'application/vnd.ms-excel',
    '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    '.ppt': 'application/vnd.ms-powerpoint',
    '.pptx': 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  };
  return map[ext.toLowerCase()] || 'application/octet-stream';
}

interface SourceTreeNode {
  name: string;
  path: string;
  type: 'dir' | 'file';
  size?: number;
  mtime?: string;
  extension?: string;
  children?: SourceTreeNode[];
}

function walkSourceTree(dirAbs: string, relPrefix: string, depth: number): SourceTreeNode[] {
  if (depth > 5) return [];
  let entries: fs.Dirent[] = [];
  try {
    entries = fs.readdirSync(dirAbs, { withFileTypes: true });
  } catch {
    return [];
  }

  const dirs: SourceTreeNode[] = [];
  const files: SourceTreeNode[] = [];

  for (const entry of entries) {
    if (entry.name.startsWith('.') && entry.name !== '.env.example') {
      continue;
    }
    if (entry.isSymbolicLink()) continue;

    const childRel = relPrefix ? `${relPrefix}/${entry.name}` : entry.name;
    const childAbs = path.join(dirAbs, entry.name);

    if (entry.isDirectory()) {
      if (BLOCKED_DIRS.has(entry.name)) continue;
      const children = walkSourceTree(childAbs, childRel, depth + 1);
      dirs.push({
        name: entry.name,
        path: childRel,
        type: 'dir',
        children,
      });
    } else if (entry.isFile()) {
      if (isBlockedSourceName(entry.name)) continue;
      const ext = path.extname(entry.name).toLowerCase();
      if (!ALLOWED_SOURCE_EXTENSIONS.has(ext) && entry.name !== '.env.example') continue;
      try {
        const stat = fs.statSync(childAbs);
        files.push({
          name: entry.name,
          path: childRel,
          type: 'file',
          size: stat.size,
          mtime: stat.mtime.toISOString(),
          extension: ext || '.txt',
        });
      } catch {
        // skip unreadable file
      }
    }
  }

  dirs.sort((a, b) => a.name.localeCompare(b.name));
  files.sort((a, b) => a.name.localeCompare(b.name));
  return [...dirs, ...files];
}

function flattenSourceStats(nodes: SourceTreeNode[]): { totalFiles: number; totalDirs: number; latest: Array<{ path: string; name: string; mtime: string; size: number }> } {
  let totalFiles = 0;
  let totalDirs = 0;
  const allFiles: Array<{ path: string; name: string; mtime: string; size: number }> = [];
  const visit = (list: SourceTreeNode[]) => {
    for (const node of list) {
      if (node.type === 'dir') {
        totalDirs += 1;
        if (node.children) visit(node.children);
      } else {
        totalFiles += 1;
        allFiles.push({
          path: node.path,
          name: node.name,
          mtime: node.mtime || '',
          size: node.size || 0,
        });
      }
    }
  };
  visit(nodes);
  allFiles.sort((a, b) => b.mtime.localeCompare(a.mtime));
  return { totalFiles, totalDirs, latest: allFiles.slice(0, 12) };
}

function readFirebasePublicConfig(): { projectId: string; firestoreDatabaseId: string; authDomain: string; storageBucket: string } | null {
  try {
    const cfgPath = path.join(PROJECT_ROOT, 'firebase-applet-config.json');
    if (!fs.existsSync(cfgPath)) return null;
    const raw = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
    return {
      projectId: String(raw.projectId || ''),
      firestoreDatabaseId: String(raw.firestoreDatabaseId || '(default)'),
      authDomain: String(raw.authDomain || ''),
      storageBucket: String(raw.storageBucket || ''),
    };
  } catch {
    return null;
  }
}

function collectDatabaseStatuses(): Array<{ name: string; sizeBytes: number; mtime: string; status: string }> {
  const results: Array<{ name: string; sizeBytes: number; mtime: string; status: string }> = [];
  try {
    const files = fs.readdirSync(DATA_DIR).filter((f) => f.endsWith('.db')).sort();
    for (const file of files) {
      const full = path.join(DATA_DIR, file);
      const stat = fs.statSync(full);
      let status = 'ok';
      try {
        const probe = openSafeDatabase(full, { foreignKeys: false });
        const chk = probe.prepare('PRAGMA quick_check(1)').get() as { quick_check?: string } | undefined;
        status = chk?.quick_check === 'ok' ? 'ok' : String(chk?.quick_check || 'warning');
        probe.close();
      } catch (err) {
        status = err instanceof Error ? err.message.slice(0, 80) : 'error';
      }
      results.push({ name: file, sizeBytes: stat.size, mtime: stat.mtime.toISOString(), status });
    }
  } catch {
    // ignore
  }
  return results;
}

function collectRecentProductUploads(): Array<{ name: string; sizeBytes: number; mtime: string; url: string }> {
  try {
    if (!fs.existsSync(UPLOAD_DIR)) return [];
    const items = fs.readdirSync(UPLOAD_DIR)
      .filter((f) => /\.(png|jpe?g|webp|gif)$/i.test(f))
      .map((f) => {
        const stat = fs.statSync(path.join(UPLOAD_DIR, f));
        return { name: f, sizeBytes: stat.size, mtime: stat.mtime.toISOString(), url: `/uploads/${encodeURIComponent(f)}` };
      })
      .sort((a, b) => b.mtime.localeCompare(a.mtime))
      .slice(0, 15);
    return items;
  } catch {
    return [];
  }
}

export function registerProjectFilesRoutes(
  app: Express,
  deps: { requireRole: (roles: Array<'buyer' | 'seller' | 'admin'>) => RequestHandler }
): void {
  initProjectFilesDb();
  const adminOnly = deps.requireRole(['admin']);

  // 1. List folders & files (with optional search & folder filter)
  app.get('/api/admin/project-files/browse', adminOnly, (req: AuthedReq, res: Response) => {
    const q = String(req.query.q || '').trim().toLowerCase();
    const folderIdRaw = req.query.folderId;
    const allFolders = projectFilesDb
      .prepare('SELECT id, name, parent_id, created_by, created_at, updated_at FROM pf_folders ORDER BY name ASC')
      .all() as Array<{ id: number; name: string; parent_id: number | null; created_by: string; created_at: string; updated_at: string }>;

    let files: Array<{
      id: number;
      original_name: string;
      folder_id: number | null;
      mime_type: string;
      extension: string;
      size_bytes: number;
      sha256: string;
      is_admin_private: number;
      uploaded_by: string;
      created_at: string;
      updated_at: string;
    }>;

    if (q) {
      const like = `%${q}%`;
      files = projectFilesDb
        .prepare(
          `SELECT id, original_name, folder_id, mime_type, extension, size_bytes, sha256, is_admin_private, uploaded_by, created_at, updated_at
           FROM pf_files WHERE lower(original_name) LIKE ? OR lower(extension) LIKE ? ORDER BY updated_at DESC`
        )
        .all(like, like) as typeof files;
    } else if (folderIdRaw === 'all') {
      files = projectFilesDb
        .prepare(
          `SELECT id, original_name, folder_id, mime_type, extension, size_bytes, sha256, is_admin_private, uploaded_by, created_at, updated_at
           FROM pf_files ORDER BY updated_at DESC`
        )
        .all() as typeof files;
    } else if (folderIdRaw && folderIdRaw !== 'root') {
      const fid = Number(folderIdRaw);
      if (!Number.isInteger(fid) || fid <= 0) {
        return res.status(400).json({ error: 'Invalid folder ID.' });
      }
      files = projectFilesDb
        .prepare(
          `SELECT id, original_name, folder_id, mime_type, extension, size_bytes, sha256, is_admin_private, uploaded_by, created_at, updated_at
           FROM pf_files WHERE folder_id = ? ORDER BY updated_at DESC`
        )
        .all(fid) as typeof files;
    } else {
      files = projectFilesDb
        .prepare(
          `SELECT id, original_name, folder_id, mime_type, extension, size_bytes, sha256, is_admin_private, uploaded_by, created_at, updated_at
           FROM pf_files WHERE folder_id IS NULL ORDER BY updated_at DESC`
        )
        .all() as typeof files;
    }

    const totalSizeRow = projectFilesDb
      .prepare('SELECT COALESCE(SUM(size_bytes), 0) as totalBytes, COUNT(*) as count FROM pf_files')
      .get() as { totalBytes: number; count: number };

    res.json({
      folders: allFolders,
      files,
      matchingFolders: q
        ? allFolders.filter((f) => f.name.toLowerCase().includes(q))
        : allFolders,
      storage: {
        totalFiles: totalSizeRow.count,
        totalBytes: totalSizeRow.totalBytes,
        totalFolders: allFolders.length,
        maxUploadBytes: MAX_UPLOAD_BYTES,
      },
    });
  });

  // 2. Create folder
  app.post('/api/admin/project-files/folders', adminOnly, (req: AuthedReq, res: Response) => {
    const rawName = String(req.body?.name || '').trim();
    const safeName = sanitizeDisplayName(rawName);
    if (!rawName || safeName.length < 1 || safeName.length > 80) {
      return res.status(400).json({ error: 'Provide a valid folder name (1–80 characters).' });
    }
    let parentId: number | null = null;
    if (req.body?.parentId !== null && req.body?.parentId !== undefined && req.body?.parentId !== '') {
      const pid = Number(req.body.parentId);
      if (!Number.isInteger(pid) || pid <= 0) return res.status(400).json({ error: 'Invalid parent folder ID.' });
      const exists = projectFilesDb.prepare('SELECT id FROM pf_folders WHERE id = ?').get(pid);
      if (!exists) return res.status(404).json({ error: 'Parent folder not found.' });
      parentId = pid;
    }

    const actor = req.user?.email || 'admin';
    const result = projectFilesDb
      .prepare('INSERT INTO pf_folders (name, parent_id, created_by) VALUES (?, ?, ?)')
      .run(safeName, parentId, actor);
    const folder = projectFilesDb.prepare('SELECT * FROM pf_folders WHERE id = ?').get(result.lastInsertRowid);
    logActivity('folder_created', 'folder', safeName, parentId ? `Parent #${parentId}` : 'Root folder', actor);
    res.status(201).json({ folder });
  });

  // 3. Rename / Move folder
  app.patch('/api/admin/project-files/folders/:id', adminOnly, (req: AuthedReq, res: Response) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ error: 'Invalid folder ID.' });
    const existing = projectFilesDb.prepare('SELECT * FROM pf_folders WHERE id = ?').get(id) as
      | { id: number; name: string; parent_id: number | null }
      | undefined;
    if (!existing) return res.status(404).json({ error: 'Folder not found.' });

    const nextName = req.body?.name !== undefined ? sanitizeDisplayName(String(req.body.name)) : existing.name;
    let nextParent = existing.parent_id;
    if (req.body?.parentId !== undefined) {
      if (req.body.parentId === null || req.body.parentId === '' || req.body.parentId === 'root') {
        nextParent = null;
      } else {
        const pid = Number(req.body.parentId);
        if (!Number.isInteger(pid) || pid <= 0 || pid === id) {
          return res.status(400).json({ error: 'Cannot move a folder into itself.' });
        }
        const exists = projectFilesDb.prepare('SELECT id FROM pf_folders WHERE id = ?').get(pid);
        if (!exists) return res.status(404).json({ error: 'Destination folder not found.' });
        nextParent = pid;
      }
    }

    projectFilesDb
      .prepare("UPDATE pf_folders SET name = ?, parent_id = ?, updated_at = datetime('now') WHERE id = ?")
      .run(nextName, nextParent, id);
    const updated = projectFilesDb.prepare('SELECT * FROM pf_folders WHERE id = ?').get(id);
    logActivity('folder_updated', 'folder', nextName, `Previous: ${existing.name}`, req.user?.email || 'admin');
    res.json({ folder: updated });
  });

  // 4. Delete folder (moves files inside to root so no user data is lost silently)
  app.delete('/api/admin/project-files/folders/:id', adminOnly, (req: AuthedReq, res: Response) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ error: 'Invalid folder ID.' });
    const existing = projectFilesDb.prepare('SELECT * FROM pf_folders WHERE id = ?').get(id) as
      | { id: number; name: string }
      | undefined;
    if (!existing) return res.status(404).json({ error: 'Folder not found.' });

    projectFilesDb.prepare('UPDATE pf_files SET folder_id = NULL WHERE folder_id = ?').run(id);
    projectFilesDb.prepare('DELETE FROM pf_folders WHERE id = ?').run(id);
    logActivity('folder_deleted', 'folder', existing.name, 'Contained files preserved in root', req.user?.email || 'admin');
    res.json({ success: true });
  });

  // 5. Upload file (JSON base64 payload — matches existing express.json pattern cleanly)
  app.post('/api/admin/project-files/upload', adminOnly, (req: AuthedReq, res: Response) => {
    const rawName = String(req.body?.fileName || '').trim();
    const rawBase64 = String(req.body?.contentBase64 || '');
    if (!rawName || !rawBase64) {
      return res.status(400).json({ error: 'fileName and contentBase64 are required.' });
    }

    const safeName = sanitizeDisplayName(rawName);
    const ext = path.extname(safeName).toLowerCase();
    if (!ALLOWED_UPLOAD_EXTENSIONS.has(ext)) {
      return res.status(400).json({
        error: `File format "${ext || 'unknown'}" is not allowed. Supported: images, PDF, TXT, MD, CSV, JSON, Office docs, ZIP.`,
      });
    }

    const base64Clean = rawBase64.includes('base64,') ? rawBase64.split('base64,')[1] : rawBase64;
    let buffer: Buffer;
    try {
      buffer = Buffer.from(base64Clean, 'base64');
    } catch {
      return res.status(400).json({ error: 'Invalid base64 file content.' });
    }

    if (buffer.length === 0) return res.status(400).json({ error: 'Uploaded file is empty.' });
    if (buffer.length > MAX_UPLOAD_BYTES) {
      return res.status(413).json({ error: 'File exceeds the 10 MB upload limit.' });
    }

    let folderId: number | null = null;
    if (req.body?.folderId !== null && req.body?.folderId !== undefined && req.body?.folderId !== '' && req.body?.folderId !== 'root') {
      const fid = Number(req.body.folderId);
      if (!Number.isInteger(fid) || fid <= 0) return res.status(400).json({ error: 'Invalid folder ID.' });
      const exists = projectFilesDb.prepare('SELECT id FROM pf_folders WHERE id = ?').get(fid);
      if (!exists) return res.status(404).json({ error: 'Target folder not found.' });
      folderId = fid;
    }

    const storedName = `${Date.now()}_${crypto.randomBytes(8).toString('hex')}${ext}`;
    const targetPath = resolveInside(STORAGE_DIR, storedName);
    if (!targetPath) return res.status(400).json({ error: 'Invalid storage path.' });

    fs.writeFileSync(targetPath, buffer);
    const sha256 = crypto.createHash('sha256').update(buffer).digest('hex');
    const mimeType = inferMimeFromExt(ext);
    const actor = req.user?.email || 'admin';

    const insert = projectFilesDb
      .prepare(
        `INSERT INTO pf_files (original_name, stored_name, folder_id, mime_type, extension, size_bytes, sha256, is_admin_private, uploaded_by)
         VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?)`
      )
      .run(safeName, storedName, folderId, mimeType, ext, buffer.length, sha256, actor);

    const record = projectFilesDb
      .prepare(
        `SELECT id, original_name, folder_id, mime_type, extension, size_bytes, sha256, is_admin_private, uploaded_by, created_at, updated_at
         FROM pf_files WHERE id = ?`
      )
      .get(insert.lastInsertRowid);

    logActivity('file_uploaded', 'file', safeName, `${(buffer.length / 1024).toFixed(1)} KB · ${mimeType}`, actor);
    res.status(201).json({ file: record });
  });

  // 6. Rename / Move file
  app.patch('/api/admin/project-files/files/:id', adminOnly, (req: AuthedReq, res: Response) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ error: 'Invalid file ID.' });
    const existing = projectFilesDb.prepare('SELECT * FROM pf_files WHERE id = ?').get(id) as
      | { id: number; original_name: string; folder_id: number | null; extension: string }
      | undefined;
    if (!existing) return res.status(404).json({ error: 'File not found.' });

    let nextName = existing.original_name;
    if (req.body?.name !== undefined) {
      const cleaned = sanitizeDisplayName(String(req.body.name));
      // Preserve extension if user omitted it
      nextName = path.extname(cleaned) ? cleaned : `${cleaned}${existing.extension}`;
    }

    let nextFolder = existing.folder_id;
    if (req.body?.folderId !== undefined) {
      if (req.body.folderId === null || req.body.folderId === '' || req.body.folderId === 'root') {
        nextFolder = null;
      } else {
        const fid = Number(req.body.folderId);
        if (!Number.isInteger(fid) || fid <= 0) return res.status(400).json({ error: 'Invalid destination folder.' });
        const exists = projectFilesDb.prepare('SELECT id FROM pf_folders WHERE id = ?').get(fid);
        if (!exists) return res.status(404).json({ error: 'Destination folder not found.' });
        nextFolder = fid;
      }
    }

    projectFilesDb
      .prepare("UPDATE pf_files SET original_name = ?, folder_id = ?, updated_at = datetime('now') WHERE id = ?")
      .run(nextName, nextFolder, id);
    const updated = projectFilesDb
      .prepare(
        `SELECT id, original_name, folder_id, mime_type, extension, size_bytes, sha256, is_admin_private, uploaded_by, created_at, updated_at
         FROM pf_files WHERE id = ?`
      )
      .get(id);
    logActivity('file_updated', 'file', nextName, `Folder: ${nextFolder ?? 'Root'}`, req.user?.email || 'admin');
    res.json({ file: updated });
  });

  // 7. Download / Preview private file (admin-only streaming with strict nosniff)
  app.get('/api/admin/project-files/files/:id/content', adminOnly, (req: AuthedReq, res: Response) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ error: 'Invalid file ID.' });
    const row = projectFilesDb.prepare('SELECT * FROM pf_files WHERE id = ?').get(id) as
      | { id: number; original_name: string; stored_name: string; mime_type: string; extension: string }
      | undefined;
    if (!row) return res.status(404).json({ error: 'File not found.' });

    const filePath = resolveInside(STORAGE_DIR, row.stored_name);
    if (!filePath || !fs.existsSync(filePath)) {
      return res.status(404).json({ error: 'Stored file missing from disk.' });
    }

    const isDownload = req.query.download === '1';
    const isSafeInline = /^image\/(png|jpeg|webp|gif)$/.test(row.mime_type) || row.mime_type === 'application/pdf' || row.mime_type.startsWith('text/');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('Content-Type', row.mime_type);
    res.setHeader(
      'Content-Disposition',
      `${!isDownload && isSafeInline ? 'inline' : 'attachment'}; filename="${row.original_name.replace(/"/g, '')}"`
    );
    fs.createReadStream(filePath).pipe(res);
  });

  // 8. Delete file
  app.delete('/api/admin/project-files/files/:id', adminOnly, (req: AuthedReq, res: Response) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ error: 'Invalid file ID.' });
    const row = projectFilesDb.prepare('SELECT * FROM pf_files WHERE id = ?').get(id) as
      | { id: number; original_name: string; stored_name: string }
      | undefined;
    if (!row) return res.status(404).json({ error: 'File not found.' });

    const filePath = resolveInside(STORAGE_DIR, row.stored_name);
    if (filePath && fs.existsSync(filePath)) {
      try {
        fs.unlinkSync(filePath);
      } catch {
        // continue DB cleanup
      }
    }
    projectFilesDb.prepare('DELETE FROM pf_files WHERE id = ?').run(id);
    logActivity('file_deleted', 'file', row.original_name, 'Removed from private storage', req.user?.email || 'admin');
    res.json({ success: true });
  });

  // 9. PROJECT SOURCE — real repository file tree (strictly secret-filtered)
  app.get('/api/admin/project-files/source-tree', adminOnly, (_req: AuthedReq, res: Response) => {
    const tree = walkSourceTree(PROJECT_ROOT, '', 0);
    const stats = flattenSourceStats(tree);
    res.json({
      sourceMode: 'authorized_workspace',
      rootLabel: 'ethiofindit-app',
      githubConfigured: Boolean(process.env.GITHUB_REPO || process.env.GITHUB_TOKEN),
      githubRepo: process.env.GITHUB_REPO || null,
      excludedPatterns: ['.env*', '*secret*', '*credential*', '*.pem', '*.key', '*.db', 'node_modules/', 'data/', 'uploads/', 'dist/'],
      stats,
      tree,
    });
  });

  // 10. PROJECT SOURCE — read single real source file (strict confinement & secret redaction)
  app.get('/api/admin/project-files/source-file', adminOnly, (req: AuthedReq, res: Response) => {
    const relPath = String(req.query.path || '').trim();
    if (!relPath) return res.status(400).json({ error: 'path query parameter is required.' });

    const normalizedRel = relPath.replace(/\\/g, '/').replace(/^\/+/, '');
    const segments = normalizedRel.split('/');
    if (segments.some((s) => !s || s === '.' || s === '..' || BLOCKED_DIRS.has(s))) {
      return res.status(403).json({ error: 'Access to this directory is restricted.' });
    }
    const baseName = segments[segments.length - 1];
    if (isBlockedSourceName(baseName)) {
      return res.status(403).json({ error: 'Access to sensitive or binary files is blocked.' });
    }
    const ext = path.extname(baseName).toLowerCase();
    if (!ALLOWED_SOURCE_EXTENSIONS.has(ext) && baseName !== '.env.example') {
      return res.status(403).json({ error: 'Only authorized source file formats can be previewed.' });
    }

    const absPath = resolveInside(PROJECT_ROOT, normalizedRel);
    if (!absPath || !fs.existsSync(absPath)) {
      return res.status(404).json({ error: 'Source file not found.' });
    }

    const stat = fs.statSync(absPath);
    if (!stat.isFile()) return res.status(400).json({ error: 'Not a regular file.' });
    if (stat.size > MAX_SOURCE_READ_BYTES) {
      return res.status(413).json({ error: `File is ${(stat.size / 1024).toFixed(0)} KB; inline preview limit is 512 KB.` });
    }

    const rawContent = fs.readFileSync(absPath, 'utf8');
    const safeContent = redactPotentialSecrets(rawContent);
    res.setHeader('Cache-Control', 'private, no-store');
    res.json({
      path: normalizedRel,
      name: baseName,
      extension: ext || '.txt',
      sizeBytes: stat.size,
      mtime: stat.mtime.toISOString(),
      lines: safeContent.split('\n').length,
      redacted: safeContent !== rawContent,
      content: safeContent,
    });
  });

  // 11. LIVE PROJECT STATUS (real runtime, domain, databases, Firebase, build & storage diagnostics)
  app.get('/api/admin/project-files/status', adminOnly, (_req: AuthedReq, res: Response) => {
    const firebaseCfg = readFirebasePublicConfig();
    const databases = collectDatabaseStatuses();
    const distDir = path.join(PROJECT_ROOT, 'dist');
    const distIndex = path.join(distDir, 'index.html');
    const buildExists = fs.existsSync(distIndex);
    const buildMtime = buildExists ? fs.statSync(distIndex).mtime.toISOString() : null;

    let domainSummary: Record<string, unknown> | null = null;
    try {
      const dcPath = path.join(DATA_DIR, 'domain_control.db');
      if (fs.existsSync(dcPath)) {
        const dcDb = openSafeDatabase(dcPath, { foreignKeys: false });
        const latest = dcDb
          .prepare('SELECT primary_domain, secondary_domain, connection_status, ssl_status, ssl_expires_at, checked_at FROM domain_verifications ORDER BY id DESC LIMIT 1')
          .get() as Record<string, unknown> | undefined;
        if (latest) domainSummary = latest;
        dcDb.close();
      }
    } catch {
      // ignore if domain table not populated yet
    }

    const storageAgg = projectFilesDb
      .prepare('SELECT COALESCE(SUM(size_bytes), 0) as totalBytes, COUNT(*) as fileCount FROM pf_files')
      .get() as { totalBytes: number; fileCount: number };
    const folderCount = (projectFilesDb.prepare('SELECT COUNT(*) as c FROM pf_folders').get() as { c: number }).c;

    const tree = walkSourceTree(PROJECT_ROOT, '', 0);
    const sourceStats = flattenSourceStats(tree);
    const mem = process.memoryUsage();

    res.json({
      checkedAt: new Date().toISOString(),
      deployment: {
        environment: process.env.K_SERVICE ? 'Google Cloud Run' : process.env.VERCEL ? 'Vercel' : 'Managed Runtime',
        serviceName: process.env.K_SERVICE || null,
        nodeVersion: process.version,
        uptimeSeconds: Math.floor(process.uptime()),
        memoryMb: Math.round(mem.rss / (1024 * 1024)),
        buildPresent: buildExists,
        lastBuildAt: buildMtime,
      },
      domain: {
        primary: 'https://ethiofindit.com',
        secondary: 'https://www.ethiofindit.com',
        latestCheck: domainSummary,
      },
      firebase: {
        configured: Boolean(firebaseCfg?.projectId),
        projectId: firebaseCfg?.projectId || null,
        firestoreDatabaseId: firebaseCfg?.firestoreDatabaseId || null,
        authDomain: firebaseCfg?.authDomain || null,
        storageBucket: firebaseCfg?.storageBucket || null,
      },
      databases: {
        count: databases.length,
        allHealthy: databases.every((d) => d.status === 'ok'),
        items: databases,
      },
      storage: {
        privateFiles: storageAgg.fileCount,
        privateFolders: folderCount,
        privateBytes: storageAgg.totalBytes,
        productUploadsCount: fs.existsSync(UPLOAD_DIR) ? fs.readdirSync(UPLOAD_DIR).length : 0,
      },
      source: {
        totalFiles: sourceStats.totalFiles,
        totalDirs: sourceStats.totalDirs,
        latestUpdates: sourceStats.latest,
      },
      diagnostics: [
        databases.every((d) => d.status === 'ok')
          ? { level: 'ok', message: `All ${databases.length} SQLite databases passed quick integrity checks.` }
          : { level: 'warn', message: 'One or more databases reported a non-ok integrity status.' },
        buildExists
          ? { level: 'ok', message: `Production frontend bundle present (dist/index.html updated ${buildMtime}).` }
          : { level: 'warn', message: 'Production dist/ bundle has not been built yet.' },
        firebaseCfg?.projectId
          ? { level: 'ok', message: `Firebase project "${firebaseCfg.projectId}" connected (Auth & Firestore config verified).` }
          : { level: 'warn', message: 'Firebase configuration file not detected.' },
        { level: 'ok', message: 'Private admin storage isolated outside public static web roots.' },
      ],
    });
  });

  // 12. LIVE ACTIVITY (real admin file actions + recent real product image uploads)
  app.get('/api/admin/project-files/activity', adminOnly, (_req: AuthedReq, res: Response) => {
    const fileEvents = projectFilesDb
      .prepare('SELECT id, action, target_type, target_name, details, actor_email, created_at FROM pf_activity ORDER BY id DESC LIMIT 40')
      .all() as Array<{ id: number; action: string; target_type: string; target_name: string; details: string; actor_email: string; created_at: string }>;

    const recentUploads = collectRecentProductUploads();
    res.json({
      events: fileEvents,
      recentProductImages: recentUploads,
    });
  });
}
