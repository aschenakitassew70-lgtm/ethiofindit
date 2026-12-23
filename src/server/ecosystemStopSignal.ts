import fs from 'node:fs';
import path from 'node:path';
import { openSafeDatabase } from './safeSqlite.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const INF_DB_PATH = path.resolve(DATA_DIR, 'findit_infinity.db');

/**
 * Shared read-only check for FINDIT ∞'s global STOP ALL AUTOMATIONS emergency flag.
 * Kept isolated in a tiny leaf module so all child schedulers (2070, EMPIRE, CIVILIZATION, ∞)
 * can honor the global stop switch with zero circular module imports.
 */
export function isEcosystemAutomationsStopped(): boolean {
  try {
    if (!INF_DB_PATH.startsWith(DATA_DIR + path.sep) || !fs.existsSync(INF_DB_PATH)) {
      return false;
    }
    const db = openSafeDatabase(INF_DB_PATH, { busyTimeoutMs: 1500 });
    try {
      const row = db
        .prepare("SELECT state_value FROM inf_governance_state WHERE state_key = 'STOP_ALL_AUTOMATIONS'")
        .get() as { state_value?: string } | undefined;
      return row?.state_value === 'true';
    } finally {
      db.close();
    }
  } catch {
    return false;
  }
}
