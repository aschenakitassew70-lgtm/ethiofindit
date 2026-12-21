import { collection, doc, getCountFromServer, setDoc } from 'firebase/firestore';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';

export interface JijiScoutCloudCounts {
  authenticated: boolean;
  emailVerified: boolean;
  email: string | null;
  counts: Record<string, number | null>;
  error?: string;
}

const ALL_11_COLLECTIONS = [
  'motorcycle_sources',
  'motorcycle_import_jobs',
  'motorcycle_listings',
  'motorcycle_images',
  'motorcycle_sellers',
  'motorcycle_price_history',
  'motorcycle_duplicates',
  'motorcycle_permissions',
  'motorcycle_inquiries',
  'motorcycle_sync_logs',
  'motorcycle_opportunities',
] as const;

function waitForAuth(): Promise<User | null> {
  if (auth.currentUser) return Promise.resolve(auth.currentUser);
  return new Promise((resolve) => {
    let settled = false;
    const t = setTimeout(() => {
      if (!settled) {
        settled = true;
        unsub();
        resolve(auth.currentUser);
      }
    }, 1800);
    const unsub = onAuthStateChanged(auth, (u) => {
      if (!settled) {
        settled = true;
        clearTimeout(t);
        unsub();
        resolve(u);
      }
    });
  });
}

function safeId(raw: unknown, prefix: string): string {
  const cleaned = String(raw ?? prefix)
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 92);
  return cleaned.length >= 3 ? cleaned : `${prefix}_${cleaned || '001'}`;
}

function cap(raw: unknown, max: number): string {
  return String(raw ?? '').slice(0, max);
}

export async function fetchJijiScoutCloudCounts(): Promise<JijiScoutCloudCounts> {
  const user = await waitForAuth();
  if (!user || !user.emailVerified) {
    return {
      authenticated: Boolean(user),
      emailVerified: Boolean(user?.emailVerified),
      email: user?.email ?? null,
      counts: {},
      error: 'Sign in with a verified Google Admin account to inspect all 11 live Firestore collections.',
    };
  }

  try {
    const entries = await Promise.all(
      ALL_11_COLLECTIONS.map(async (name) => {
        const snap = await getCountFromServer(collection(db, name));
        return [name, snap.data().count] as const;
      }),
    );
    return {
      authenticated: true,
      emailVerified: true,
      email: user.email ?? null,
      counts: Object.fromEntries(entries),
    };
  } catch (err) {
    return {
      authenticated: true,
      emailVerified: true,
      email: user.email ?? null,
      counts: {},
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

export async function syncJijiScoutBundleToFirestore(
  bundle: Record<string, Array<Record<string, unknown>>>,
): Promise<{ synced: number; skippedReason?: string }> {
  const user = await waitForAuth();
  if (!user || !user.emailVerified) {
    return {
      synced: 0,
      skippedReason: 'Sign in with a verified Google Admin account to sync all 11 collections into Firestore.',
    };
  }

  let synced = 0;
  const writeOne = async (colName: string, docId: string, data: Record<string, unknown>) => {
    try {
      await setDoc(doc(db, colName, docId), data, { merge: true });
      synced += 1;
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `${colName}/${docId}`);
    }
  };

  for (const s of (bundle.motorcycle_sources || []).slice(0, 30)) {
    const id = safeId(s.source_key, 'src');
    const st = ['active', 'blocked_bot_challenge', 'unreachable', 'manual_partner', 'paused'].includes(String(s.status))
      ? String(s.status)
      : 'active';
    await writeOne('motorcycle_sources', id, {
      source_key: id,
      name: cap(s.name || id, 140),
      access_method: cap(s.access_method || 'authorized_import', 64),
      api_available: Boolean(s.api_available),
      requires_permission: Boolean(s.requires_permission),
      status: st,
      last_http_status: Math.max(0, Number(s.last_http_status || 0)),
      discovered_count: Math.max(0, Number(s.discovered_count || 0)),
      imported_count: Math.max(0, Number(s.imported_count || 0)),
      last_checked_at: cap(s.last_checked_at || new Date().toISOString(), 64),
    });
  }

  for (const j of (bundle.motorcycle_import_jobs || []).slice(0, 30)) {
    const id = safeId(j.job_uid, 'job');
    const st = ['running', 'completed', 'partial', 'failed'].includes(String(j.status)) ? String(j.status) : 'completed';
    await writeOne('motorcycle_import_jobs', id, {
      job_uid: id,
      job_type: cap(j.job_type || 'authorized_import', 64),
      status: st,
      discovered_count: Math.max(0, Number(j.discovered_count || 0)),
      imported_count: Math.max(0, Number(j.imported_count || 0)),
      rejected_count: Math.max(0, Number(j.rejected_count || 0)),
      missing_gap: Math.max(0, Number(j.missing_gap || 0)),
      finished_at: cap(j.finished_at || new Date().toISOString(), 64),
    });
  }

  for (const l of (bundle.motorcycle_listings || []).slice(0, 100)) {
    const id = safeId(l.listing_uid, 'jmc');
    const cond = ['new', 'used', 'refurbished', 'service'].includes(String(l.condition)) ? String(l.condition) : 'used';
    const pt = ['petrol', 'electric', 'hybrid', 'accessory', 'service'].includes(String(l.powertrain))
      ? String(l.powertrain)
      : 'petrol';
    const pub = ['published', 'review_queue', 'external_opportunity', 'rejected', 'expired'].includes(
      String(l.publication_status),
    )
      ? String(l.publication_status)
      : l.publication_status === 'attributed_preview'
        ? 'external_opportunity'
        : 'review_queue';
    const authSt = ['authorized', 'pending_permission', 'external_attributed'].includes(String(l.permission_status))
      ? String(l.permission_status)
      : 'pending_permission';

    await writeOne('motorcycle_listings', id, {
      listing_uid: id,
      title: cap(l.title || 'Motorcycle', 180),
      brand: cap(l.brand || 'Other', 80),
      model: cap(l.model || 'Not provided', 96),
      category_slug: cap(l.category_slug || 'motorcycle', 64),
      condition: cond,
      ...(l.year ? { year: Math.min(2030, Math.max(1990, Number(l.year))) } : {}),
      ...(l.engine_cc ? { engine_cc: Math.min(5000, Math.max(0, Number(l.engine_cc))) } : {}),
      powertrain: pt,
      asking_price_etb: Math.max(0, Number(l.asking_price_etb || 0)),
      city: cap(l.city || 'Not provided', 80),
      source_key: cap(l.source_key || 'jiji_seller_direct_import', 64),
      source_url: cap(l.original_url || '', 320),
      original_posted_at: cap(l.original_posted_at || '', 64),
      last_updated_at: cap(l.last_updated_at || '', 64),
      discovered_at: cap(l.collected_at || new Date().toISOString(), 64),
      publication_status: pub,
      authorization_status: authSt,
      verification_level: l.verification_status === 'verified' ? 2 : 0,
      is_external_attributed: Boolean(l.is_external_attributed),
    });
  }

  for (const im of (bundle.motorcycle_images || []).slice(0, 100)) {
    const id = safeId(im.image_uid, 'img');
    const perm = ['authorized', 'attributed_preview_only', 'pending_permission', 'rejected'].includes(
      String(im.permission_status),
    )
      ? String(im.permission_status)
      : 'pending_permission';
    await writeOne('motorcycle_images', id, {
      image_uid: id,
      listing_uid: safeId(im.listing_uid, 'jmc'),
      source_key: cap(im.source_key || 'jiji_seller_direct_import', 64),
      image_url: perm === 'authorized' ? cap(im.image_url || '', 600) : '',
      attribution_text: cap(im.attribution_text || '', 240),
      original_listing_url: cap(im.original_listing_url || '', 500),
      sha256_hash: cap(im.sha256_hash || '', 128),
      permission_status: perm,
      is_primary: Boolean(im.is_primary),
      sort_order: Math.max(0, Math.min(100, Number(im.sort_order || 0))),
      verified_at: cap(im.verified_at || new Date().toISOString(), 64),
    });
  }

  for (const s of (bundle.motorcycle_sellers || []).slice(0, 50)) {
    const id = safeId(s.seller_uid, 'msel');
    const st = ['dealer', 'individual', 'verified_workshop', 'importer'].includes(String(s.seller_type))
      ? String(s.seller_type)
      : 'individual';
    const pm = ['authorized', 'pending_permission', 'external_attributed'].includes(String(s.permission_status))
      ? String(s.permission_status)
      : 'pending_permission';
    await writeOne('motorcycle_sellers', id, {
      seller_uid: id,
      name: cap(s.name || 'Seller', 140),
      seller_type: st,
      city: cap(s.city || 'Not provided', 80),
      source_key: cap(s.source_key || 'jiji_seller_direct_import', 64),
      verification_level: Math.min(5, Math.max(0, Number(s.verification_level || 0))),
      permission_status: pm,
      total_listings: Math.max(0, Number(s.total_listings || 0)),
      updated_at: cap(s.updated_at || new Date().toISOString(), 64),
    });
  }

  for (const ph of (bundle.motorcycle_price_history || []).slice(0, 80)) {
    const id = safeId(ph.history_uid, 'ph');
    await writeOne('motorcycle_price_history', id, {
      history_uid: id,
      listing_uid: safeId(ph.listing_uid, 'jmc'),
      asking_price_etb: Math.max(0, Number(ph.asking_price_etb || 0)),
      ...(ph.previous_price_etb != null ? { previous_price_etb: Math.max(0, Number(ph.previous_price_etb)) } : {}),
      recorded_at: cap(ph.recorded_at || new Date().toISOString(), 64),
    });
  }

  for (const d of (bundle.motorcycle_duplicates || []).slice(0, 60)) {
    const id = safeId(d.duplicate_uid, 'dup');
    const reason = [
      'listing_id',
      'normalized_url',
      'seller_model_match',
      'image_hash',
      'price_description_similarity',
      'repost_retained',
    ].includes(String(d.match_reason))
      ? String(d.match_reason)
      : 'normalized_url';
    await writeOne('motorcycle_duplicates', id, {
      duplicate_uid: id,
      canonical_listing_uid: safeId(d.canonical_listing_uid, 'jmc'),
      external_listing_id: cap(d.external_listing_id || '', 128),
      original_url: cap(d.original_url || '', 500),
      source_key: cap(d.source_key || '', 64),
      match_reason: reason,
      similarity_score: Math.min(1, Math.max(0, Number(d.similarity_score || 1))),
      is_repost: Boolean(d.is_repost),
      detected_at: cap(d.detected_at || new Date().toISOString(), 64),
    });
  }

  for (const p of (bundle.motorcycle_permissions || []).slice(0, 60)) {
    const id = safeId(p.permission_uid, 'perm');
    await writeOne('motorcycle_permissions', id, {
      permission_uid: id,
      listing_uid: safeId(p.listing_uid, 'jmc'),
      source_key: cap(p.source_key || 'jiji_seller_direct_import', 64),
      seller_display_name: cap(p.seller_display_name || '', 140),
      original_listing_url: cap(p.original_listing_url || '', 500),
      permission_scope: ['preview_link_only', 'text_only', 'photos_and_text', 'full_republish'].includes(
        String(p.permission_scope),
      )
        ? String(p.permission_scope)
        : 'preview_link_only',
      permission_status: ['pending_permission', 'requested', 'granted', 'denied', 'revoked'].includes(
        String(p.permission_status),
      )
        ? String(p.permission_status)
        : 'pending_permission',
      notes: cap(p.notes || '', 500),
      requested_at: cap(p.requested_at || new Date().toISOString(), 64),
      resolved_at: cap(p.resolved_at || '', 64),
    });
  }

  for (const l of (bundle.motorcycle_sync_logs || []).slice(0, 60)) {
    const id = safeId(l.log_uid, 'slog');
    await writeOne('motorcycle_sync_logs', id, {
      log_uid: id,
      source_key: cap(l.source_key || 'jiji_et', 64),
      run_type: ['scheduled_15m', 'manual_probe', 'authorized_import', 'permission_check', 'availability_check'].includes(
        String(l.run_type),
      )
        ? String(l.run_type)
        : 'manual_probe',
      status: ['ok', 'blocked_bot_challenge', 'partial', 'failed', 'skipped_backoff'].includes(String(l.status))
        ? String(l.status)
        : 'failed',
      http_status: Math.min(599, Math.max(0, Number(l.http_status || 0))),
      discovered_count: Math.max(0, Number(l.discovered_count || 0)),
      imported_count: Math.max(0, Number(l.imported_count || 0)),
      duplicates_count: Math.max(0, Number(l.duplicates_count || 0)),
      summary: cap(l.summary || '', 500),
      created_at: cap(l.created_at || new Date().toISOString(), 64),
    });
  }

  for (const o of (bundle.motorcycle_opportunities || []).slice(0, 80)) {
    const id = safeId(o.opp_uid, 'opp');
    await writeOne('motorcycle_opportunities', id, {
      opp_uid: id,
      listing_uid: safeId(o.listing_uid, 'jmc'),
      opportunity_type: [
        'underpriced',
        'high_demand_model',
        'near_arba_minch',
        'wholesale_lead',
        'dealer_partner',
        'spare_parts_cross_sell',
      ].includes(String(o.opportunity_type))
        ? String(o.opportunity_type)
        : 'high_demand_model',
      title: cap(o.title || 'Opportunity', 180),
      city: cap(o.city || 'Not provided', 80),
      asking_price_etb: Math.max(0, Number(o.asking_price_etb || 0)),
      ...(o.comparable_median_etb != null
        ? { comparable_median_etb: Math.max(0, Number(o.comparable_median_etb)) }
        : {}),
      ...(o.spread_etb != null ? { spread_etb: Number(o.spread_etb) } : {}),
      assumptions_note: cap(o.assumptions_note || '', 400),
      visibility_status: ['published', 'review_queue', 'archived'].includes(String(o.visibility_status))
        ? String(o.visibility_status)
        : 'published',
      detected_at: cap(o.detected_at || new Date().toISOString(), 64),
    });
  }

  return { synced };
}
