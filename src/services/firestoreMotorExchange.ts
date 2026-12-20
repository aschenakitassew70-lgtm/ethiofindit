import { collection, doc, getCountFromServer, setDoc } from 'firebase/firestore';
import { GoogleAuthProvider, onAuthStateChanged, signInWithPopup, type User } from 'firebase/auth';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';

export interface MotorExchangeCloudStatus {
  authenticated: boolean;
  emailVerified: boolean;
  email: string | null;
  listingsCount: number | null;
  sourcesCount: number | null;
  jobsCount: number | null;
  error?: string;
}

function waitForFirebaseAuthUser(): Promise<User | null> {
  if (auth.currentUser) return Promise.resolve(auth.currentUser);
  return new Promise((resolve) => {
    let settled = false;
    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        unsub();
        resolve(auth.currentUser);
      }
    }, 1800);
    const unsub = onAuthStateChanged(auth, (u) => {
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        unsub();
        resolve(u);
      }
    });
  });
}

export async function connectFirebaseGooglePopup(): Promise<{ email: string | null; verified: boolean }> {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const cred = await signInWithPopup(auth, provider);
  return {
    email: cred.user?.email ?? null,
    verified: Boolean(cred.user?.emailVerified),
  };
}

export async function fetchMotorExchangeCloudStatus(): Promise<MotorExchangeCloudStatus> {
  const user = await waitForFirebaseAuthUser();
  if (!user || !user.emailVerified) {
    return {
      authenticated: Boolean(user),
      emailVerified: Boolean(user?.emailVerified),
      email: user?.email ?? null,
      listingsCount: null,
      sourcesCount: null,
      jobsCount: null,
      error: user
        ? 'Google account email must be verified before querying Firestore.'
        : 'Sign in with Google Admin account to view live Firestore collection counts.',
    };
  }

  try {
    const [listingsSnap, sourcesSnap, jobsSnap] = await Promise.all([
      getCountFromServer(collection(db, 'motorcycle_listings')),
      getCountFromServer(collection(db, 'motorcycle_sources')),
      getCountFromServer(collection(db, 'motorcycle_import_jobs')),
    ]);
    return {
      authenticated: true,
      emailVerified: true,
      email: user.email ?? null,
      listingsCount: listingsSnap.data().count,
      sourcesCount: sourcesSnap.data().count,
      jobsCount: jobsSnap.data().count,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return {
      authenticated: true,
      emailVerified: true,
      email: user.email ?? null,
      listingsCount: null,
      sourcesCount: null,
      jobsCount: null,
      error: message.includes('permission') || message.includes('Missing or insufficient')
        ? `Signed in as ${user.email || 'user'}, which does not have Firestore Admin write/audit access.`
        : message,
    };
  }
}

function safeId(raw: unknown, fallback = 'item'): string {
  const cleaned = String(raw ?? fallback)
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 92);
  return cleaned.length >= 3 ? cleaned : `${fallback}_${cleaned || '001'}`;
}

function cap(raw: unknown, max: number): string {
  return String(raw ?? '').slice(0, max);
}

export interface MotorExchangeFirestoreBundle {
  motorcycle_listings: Array<Record<string, unknown>>;
  motorcycle_sources: Array<Record<string, unknown>>;
  motorcycle_sellers: Array<Record<string, unknown>>;
  motorcycle_verifications: Array<Record<string, unknown>>;
  motorcycle_price_history: Array<Record<string, unknown>>;
  motorcycle_import_jobs: Array<Record<string, unknown>>;
  motorcycle_deduplication: Array<Record<string, unknown>>;
  motorcycle_audit_logs: Array<Record<string, unknown>>;
}

/**
 * Idempotently syncs bounded Motor Exchange discovery, verification, pricing,
 * source registry, and audit collections into the live Firestore database
 * (`ai-studio-finditethio-ef8c7517-0610-44e7-ab69-69ddec2abfc7`) using the
 * verified Admin Google session.
 */
export async function syncMotorExchangeBundleToFirestore(
  bundle: MotorExchangeFirestoreBundle,
): Promise<{ synced: number; skippedReason?: string }> {
  const currentUser = await waitForFirebaseAuthUser();
  if (!currentUser || !currentUser.emailVerified) {
    return {
      synced: 0,
      skippedReason: 'Sign in with verified Firebase Admin Google account to sync Motor Exchange directly to Firestore.',
    };
  }

  let synced = 0;

  const writeSafe = async (colName: string, id: string, payload: Record<string, unknown>) => {
    try {
      await setDoc(doc(db, colName, id), payload, { merge: true });
      synced += 1;
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `${colName}/${id}`);
    }
  };

  for (const l of (bundle.motorcycle_listings || []).slice(0, 100)) {
    const id = safeId(l.listing_uid || `mx_${l.id}`, 'mx_item');
    const cond = ['new', 'used', 'refurbished', 'service'].includes(String(l.condition))
      ? String(l.condition)
      : 'used';
    const powertrain = ['petrol', 'electric', 'hybrid', 'accessory', 'service'].includes(String(l.powertrain))
      ? String(l.powertrain)
      : 'petrol';
    const pubStatus = ['published', 'review_queue', 'external_opportunity', 'rejected', 'expired'].includes(
      String(l.publication_status),
    )
      ? String(l.publication_status)
      : 'review_queue';
    const authStatus = ['authorized', 'pending_permission', 'external_attributed'].includes(
      String(l.authorization_status),
    )
      ? String(l.authorization_status)
      : 'external_attributed';

    await writeSafe('motorcycle_listings', id, {
      listing_uid: id,
      title: cap(l.title || 'Motorcycle Listing', 180),
      brand: cap(l.brand || 'Unknown', 80),
      model: cap(l.model || '', 96),
      category_slug: cap(l.category_slug || 'commuter', 64),
      condition: cond,
      year: Math.min(2030, Math.max(1990, Number(l.year || 2025))),
      engine_cc: Math.min(5000, Math.max(0, Number(l.engine_cc || 0))),
      powertrain,
      asking_price_etb: Math.max(0, Number(l.asking_price_etb ?? l.price_etb ?? 0)),
      estimated_market_price_etb: Math.max(0, Number(l.estimated_market_price_etb || 0)),
      expected_resale_etb: Math.max(0, Number(l.expected_resale_etb || 0)),
      est_net_profit_etb: Number(l.est_net_profit_etb || 0),
      city: cap(l.city || 'Addis Ababa', 80),
      source_key: cap(l.source_key || 'findit_seller', 64),
      source_url: cap(l.source_url || l.original_listing_url || '', 320),
      original_posted_at: cap(l.original_posted_at || new Date().toISOString(), 64),
      last_updated_at: cap(l.last_updated_at || new Date().toISOString(), 64),
      discovered_at: cap(l.discovered_at || new Date().toISOString(), 64),
      expires_at: cap(l.expires_at || '', 64),
      publication_status: pubStatus,
      authorization_status: authStatus,
      verification_level: Math.min(5, Math.max(0, Math.round(Number(l.verification_level || 0)))),
      is_external_attributed: Boolean(l.is_external_attributed),
    });
  }

  for (const s of (bundle.motorcycle_sources || []).slice(0, 30)) {
    const id = safeId(s.source_key, 'src');
    const status = ['active', 'blocked_bot_challenge', 'unreachable', 'manual_partner', 'paused'].includes(
      String(s.status),
    )
      ? String(s.status)
      : 'active';
    await writeSafe('motorcycle_sources', id, {
      source_key: id,
      name: cap(s.name || id, 140),
      access_method: cap(s.access_method || 'public_sitemap', 64),
      api_available: Boolean(s.api_available),
      requires_permission: Boolean(s.requires_permission),
      status,
      last_http_status: Math.max(0, Number(s.last_http_status || 0)),
      discovered_count: Math.max(0, Number(s.discovered_count || 0)),
      imported_count: Math.max(0, Number(s.imported_count || 0)),
      last_checked_at: cap(s.last_checked_at || new Date().toISOString(), 64),
    });
  }

  for (const sel of (bundle.motorcycle_sellers || []).slice(0, 40)) {
    const id = safeId(sel.seller_uid || sel.seller_key, 'seller');
    const sellerType = ['dealer', 'individual', 'verified_workshop', 'importer'].includes(String(sel.seller_type))
      ? String(sel.seller_type)
      : 'dealer';
    const perm = ['authorized', 'pending_permission', 'external_attributed'].includes(String(sel.permission_status))
      ? String(sel.permission_status)
      : 'external_attributed';
    await writeSafe('motorcycle_sellers', id, {
      seller_uid: id,
      name: cap(sel.name || 'Seller', 140),
      seller_type: sellerType,
      city: cap(sel.city || 'Addis Ababa', 80),
      source_key: cap(sel.source_key || 'findit_seller', 64),
      verification_level: Math.min(5, Math.max(0, Math.round(Number(sel.verification_level || 1)))),
      permission_status: perm,
      total_listings: Math.max(0, Number(sel.total_listings || 0)),
      updated_at: cap(sel.updated_at || new Date().toISOString(), 64),
    });
  }

  for (const v of (bundle.motorcycle_verifications || []).slice(0, 50)) {
    const id = safeId(v.ver_uid, 'ver');
    await writeSafe('motorcycle_verifications', id, {
      ver_uid: id,
      listing_uid: safeId(v.listing_uid, 'mx_item'),
      verification_level: Math.min(5, Math.max(0, Math.round(Number(v.verification_level || 0)))),
      level1_source_verified: Boolean(v.level1_source_verified),
      level2_identity_checked: Boolean(v.level2_identity_checked),
      level3_availability_confirmed: Boolean(v.level3_availability_confirmed),
      level4_docs_inspected: Boolean(v.level4_docs_inspected),
      level5_physical_inspected: Boolean(v.level5_physical_inspected),
      risk_score: Math.min(100, Math.max(0, Number(v.risk_score || 0))),
      checked_at: cap(v.checked_at || new Date().toISOString(), 64),
    });
  }

  for (const ph of (bundle.motorcycle_price_history || []).slice(0, 50)) {
    const id = safeId(ph.history_uid, 'ph');
    await writeSafe('motorcycle_price_history', id, {
      history_uid: id,
      listing_uid: safeId(ph.listing_uid, 'mx_item'),
      asking_price_etb: Math.max(0, Number(ph.asking_price_etb || 0)),
      previous_price_etb: Math.max(0, Number(ph.previous_price_etb || 0)),
      recorded_at: cap(ph.recorded_at || new Date().toISOString(), 64),
    });
  }

  for (const j of (bundle.motorcycle_import_jobs || []).slice(0, 20)) {
    const id = safeId(j.job_uid, 'job');
    const status = ['running', 'completed', 'partial', 'failed'].includes(String(j.status))
      ? String(j.status)
      : 'completed';
    await writeSafe('motorcycle_import_jobs', id, {
      job_uid: id,
      job_type: cap(j.job_type || 'discovery_scan', 64),
      status,
      discovered_count: Math.max(0, Number(j.discovered_count || 0)),
      imported_count: Math.max(0, Number(j.imported_count || 0)),
      rejected_count: Math.max(0, Number(j.rejected_count || 0)),
      missing_gap: Math.max(0, Number(j.missing_gap || 0)),
      finished_at: cap(j.finished_at || new Date().toISOString(), 64),
    });
  }

  for (const d of (bundle.motorcycle_deduplication || []).slice(0, 40)) {
    const id = safeId(d.dedup_uid, 'dedup');
    await writeSafe('motorcycle_deduplication', id, {
      dedup_uid: id,
      canonical_listing_uid: safeId(d.canonical_listing_uid, 'mx_item'),
      source_url: cap(d.source_url || '', 320),
      reason: cap(d.reason || 'matched_fingerprint', 160),
      detected_at: cap(d.detected_at || new Date().toISOString(), 64),
    });
  }

  for (const log of (bundle.motorcycle_audit_logs || []).slice(0, 30)) {
    const id = safeId(log.log_uid, 'audit');
    const severity = ['info', 'warn', 'error'].includes(String(log.severity)) ? String(log.severity) : 'info';
    await writeSafe('motorcycle_audit_logs', id, {
      log_uid: id,
      action: cap(log.action || 'SCAN', 80),
      summary: cap(log.summary || '', 500),
      severity,
      created_at: cap(log.created_at || new Date().toISOString(), 64),
    });
  }

  return { synced };
}
