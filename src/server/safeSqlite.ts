import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';

export interface SafeDatabaseOptions {
  foreignKeys?: boolean;
  busyTimeoutMs?: number;
  journalMode?: 'WAL' | 'DELETE';
}

function isCorruptionError(err: unknown): boolean {
  const message = err instanceof Error ? err.message : String(err || '');
  const code = typeof err === 'object' && err !== null && 'code' in err ? String((err as { code?: unknown }).code) : '';
  return (
    code === 'SQLITE_CORRUPT' ||
    code === 'SQLITE_NOTADB' ||
    /malformed|corrupt|not a database/i.test(message)
  );
}

function moveCorruptDbFilesToBackup(dbFilePath: string): void {
  const dir = path.dirname(dbFilePath);
  const base = path.basename(dbFilePath);
  const backupDir = path.join(dir, 'corrupt_backups');
  if (!fs.existsSync(backupDir)) {
    fs.mkdirSync(backupDir, { recursive: true });
  }
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  for (const suffix of ['', '-wal', '-shm']) {
    const target = `${dbFilePath}${suffix}`;
    if (fs.existsSync(target)) {
      const dest = path.join(backupDir, `${base}${suffix}.corrupt-${stamp}`);
      try {
        fs.renameSync(target, dest);
      } catch {
        try {
          fs.unlinkSync(target);
        } catch {
          // Ignore unremovable leftover file
        }
      }
    }
  }
}

function configureConnection(db: Database.Database, options: SafeDatabaseOptions): void {
  const journalMode = options.journalMode ?? 'DELETE';
  db.pragma(`busy_timeout = ${options.busyTimeoutMs ?? 10000}`);
  db.pragma(`journal_mode = ${journalMode}`);
  db.pragma('synchronous = FULL');
  if (options.foreignKeys) {
    db.pragma('foreign_keys = ON');
  }
  // Force reading sqlite_master + quick_check to detect corrupt headers, B-trees, or drifted indices immediately on boot
  db.prepare('SELECT name FROM sqlite_master LIMIT 1').get();
  const checks = db.pragma('quick_check(20)') as Array<{ quick_check?: string }>;
  const messages = checks.map((c) => String(c.quick_check || '')).filter(Boolean);
  const isOk = messages.length === 1 && messages[0].toLowerCase() === 'ok';
  if (!isOk) {
    const joined = messages.join('\n');
    const isIndexOnly =
      /wrong # of entries in index|missing from index|non-unique entry/i.test(joined) &&
      !/error code 11|malformed|btreeInitPage|corrupt|never used/i.test(joined);
    if (isIndexOnly) {
      console.warn('[safeSqlite] Detected index drift; running REINDEX self-heal.');
      db.pragma('reindex');
      const after = db.pragma('quick_check(20)') as Array<{ quick_check?: string }>;
      const afterMsg = after.map((c) => String(c.quick_check || '')).join('\n');
      if (afterMsg.trim().toLowerCase() === 'ok') {
        return;
      }
      throw new Error(`SQLITE_CORRUPT: database remains malformed after REINDEX: ${afterMsg}`);
    }
    throw new Error(`SQLITE_CORRUPT: quick_check failed: ${joined.slice(0, 400)}`);
  }
}

/**
 * Opens a SQLite database safely. Uses DELETE journal mode by default so each
 * .db file is self-contained with zero uncheckpointed -wal/-shm files that can
 * desync during container snapshots/restarts. Automatically heals index-only
 * drift via REINDEX and backs up/recreates unrecoverable files.
 */
export function openSafeDatabase(
  dbFilePath: string,
  options: SafeDatabaseOptions = {}
): Database.Database {
  const dir = path.dirname(dbFilePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  let db: Database.Database | null = null;
  try {
    db = new Database(dbFilePath);
    configureConnection(db, options);
    return db;
  } catch (err) {
    if (db) {
      try {
        db.close();
      } catch {
        // Ignore close error on corrupt handle
      }
    }
    if (!isCorruptionError(err)) {
      throw err;
    }
    console.error(
      `[safeSqlite] Detected corrupted SQLite database at ${dbFilePath}; backing up and recreating cleanly.`
    );
    moveCorruptDbFilesToBackup(dbFilePath);
    const freshDb = new Database(dbFilePath);
    configureConnection(freshDb, options);
    return freshDb;
  }
}
