import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  setDoc,
  where,
} from 'firebase/firestore';
import {
  auth,
  db,
  handleFirestoreError,
  isFirebaseVerifiedOwner,
  OperationType,
} from '../lib/firebase';
import type { FunnelEventStage } from '../lib/desireToRevenueEngine';
import type { LanguageCode, Product } from '../types/marketplace';

export type D2RCustomerRecordType =
  | 'saved_search'
  | 'price_alert'
  | 'reorder_reminder'
  | 'review'
  | 'referral_request'
  | 'loyalty_entry';

export interface D2RCustomerRecord {
  record_uid: string;
  owner_uid: string;
  record_type: D2RCustomerRecordType;
  title: string;
  query_text?: string;
  product_id?: number;
  category_slug?: string;
  city?: string;
  target_price_etb?: number;
  current_price_etb?: number;
  rating?: number;
  feedback_text?: string;
  points_delta?: number;
  reward_etb?: number;
  referral_code?: string;
  interval_days?: number;
  next_due_at?: string;
  status:
    | 'active'
    | 'triggered'
    | 'paused'
    | 'pending_verification'
    | 'verified'
    | 'redeemed'
    | 'rejected';
  created_at: string;
  updated_at: string;
}

export interface D2RFunnelEvent {
  event_uid: string;
  actor_uid: string;
  session_id?: string;
  stage: FunnelEventStage;
  product_id?: number;
  product_title?: string;
  category_slug?: string;
  city?: string;
  problem_query?: string;
  budget_etb?: number;
  value_etb?: number;
  commission_etb?: number;
  reason?: string;
  language?: LanguageCode;
  matched_count?: number;
  created_at: string;
}

export type D2ROwnerRecordType =
  | 'daily_analysis'
  | 'improvement_proposal'
  | 'cac_expense'
  | 'seller_coaching_note';

export interface D2ROwnerRecord {
  record_uid: string;
  record_type: D2ROwnerRecordType;
  title: string;
  category?: string;
  summary?: string;
  evidence?: string;
  impact_stage?: string;
  amount_etb?: number;
  estimated_cost_etb?: number;
  requires_owner_approval?: boolean;
  priority?: 'high' | 'medium' | 'low';
  product_id?: number;
  seller_name?: string;
  status: 'pending_approval' | 'approved' | 'applied' | 'rejected' | 'logged';
  channel?: string;
  period_key?: string;
  metrics_json?: string;
  created_at: string;
  updated_at: string;
}

const LOCAL_SESSION_KEY = 'findit_d2r_session_id';
const LOCAL_EVENTS_KEY = 'findit_d2r_local_events';

function makeUid(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

function prune<T extends object>(obj: T): T {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) out[k] = v;
  }
  return out as T;
}

export function getD2RSessionId(): string {
  try {
    let sid = localStorage.getItem(LOCAL_SESSION_KEY);
    if (!sid) {
      sid = makeUid('sess');
      localStorage.setItem(LOCAL_SESSION_KEY, sid);
    }
    return sid;
  } catch {
    return 'sess_browser';
  }
}

export function readLocalD2REvents(): D2RFunnelEvent[] {
  try {
    const raw = localStorage.getItem(LOCAL_EVENTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as D2RFunnelEvent[]) : [];
  } catch {
    return [];
  }
}

function appendLocalD2REvent(ev: D2RFunnelEvent): void {
  try {
    const current = readLocalD2REvents();
    const next = [ev, ...current].slice(0, 120);
    localStorage.setItem(LOCAL_EVENTS_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota issues
  }
}

/**
 * Non-blocking real commercial funnel logger.
 * Writes directly to Firestore when signed in; keeps local browser-session events otherwise
 * so unauthenticated browsing is never blocked and DB rules stay protected against spam.
 */
export async function trackD2REvent(
  input: Omit<D2RFunnelEvent, 'event_uid' | 'actor_uid' | 'session_id' | 'created_at'>,
): Promise<void> {
  const actorUid = auth.currentUser?.uid || 'anonymous_local';
  const ev: D2RFunnelEvent = prune<D2RFunnelEvent>({
    event_uid: makeUid('d2r'),
    actor_uid: actorUid,
    session_id: getD2RSessionId(),
    stage: input.stage,
    product_id: input.product_id,
    product_title: input.product_title ? input.product_title.slice(0, 180) : undefined,
    category_slug: input.category_slug ? input.category_slug.slice(0, 80) : undefined,
    city: input.city ? input.city.slice(0, 80) : undefined,
    problem_query: input.problem_query ? input.problem_query.slice(0, 300) : undefined,
    budget_etb: input.budget_etb,
    value_etb: input.value_etb,
    commission_etb: input.commission_etb,
    reason: input.reason ? input.reason.slice(0, 200) : undefined,
    language: input.language,
    matched_count: input.matched_count,
    created_at: new Date().toISOString(),
  });

  appendLocalD2REvent(ev);

  if (!auth.currentUser) return;

  try {
    await setDoc(doc(db, 'd2r_events', ev.event_uid), ev);
  } catch (err) {
    // Never break storefront shopping flows because of analytics persistence
    console.warn('D2R event write skipped:', err instanceof Error ? err.message : err);
  }
}

// ── Customer Return Engine Records (user-owned or admin) ────────────────────
export async function loadMyD2RCustomerRecords(ownerUid: string): Promise<D2RCustomerRecord[]> {
  try {
    const q = query(
      collection(db, 'd2r_customer_records'),
      where('owner_uid', '==', ownerUid),
      limit(150),
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as D2RCustomerRecord)
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'd2r_customer_records');
    throw error;
  }
}

export async function loadAllD2RCustomerRecordsAdmin(): Promise<D2RCustomerRecord[]> {
  if (!isFirebaseVerifiedOwner(auth.currentUser)) {
    return [];
  }
  try {
    const q = query(
      collection(db, 'd2r_customer_records'),
      orderBy('created_at', 'desc'),
      limit(300),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as D2RCustomerRecord);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'd2r_customer_records');
    throw error;
  }
}

export async function saveD2RCustomerRecord(
  input: Omit<D2RCustomerRecord, 'record_uid' | 'created_at' | 'updated_at'>,
): Promise<D2RCustomerRecord> {
  const now = new Date().toISOString();
  const record: D2RCustomerRecord = prune<D2RCustomerRecord>({
    ...input,
    record_uid: makeUid('cust'),
    title: input.title.slice(0, 200),
    query_text: input.query_text ? input.query_text.slice(0, 400) : undefined,
    feedback_text: input.feedback_text ? input.feedback_text.slice(0, 800) : undefined,
    created_at: now,
    updated_at: now,
  });
  try {
    await setDoc(doc(db, 'd2r_customer_records', record.record_uid), record);
    return record;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `d2r_customer_records/${record.record_uid}`);
    throw error;
  }
}

export async function updateD2RCustomerRecord(
  record: D2RCustomerRecord,
): Promise<D2RCustomerRecord> {
  const next: D2RCustomerRecord = prune<D2RCustomerRecord>({
    ...record,
    updated_at: new Date().toISOString(),
  });
  try {
    await setDoc(doc(db, 'd2r_customer_records', next.record_uid), next);
    return next;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `d2r_customer_records/${next.record_uid}`);
    throw error;
  }
}

export async function deleteD2RCustomerRecord(recordUid: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'd2r_customer_records', recordUid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `d2r_customer_records/${recordUid}`);
    throw error;
  }
}

// ── Admin / Owner Analytics & Autonomous Improvement Records ────────────────
export async function loadD2REventsAdmin(): Promise<D2RFunnelEvent[]> {
  if (!isFirebaseVerifiedOwner(auth.currentUser)) {
    return [];
  }
  try {
    const q = query(collection(db, 'd2r_events'), orderBy('created_at', 'desc'), limit(400));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as D2RFunnelEvent);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'd2r_events');
    throw error;
  }
}

export async function loadD2ROwnerRecords(): Promise<D2ROwnerRecord[]> {
  if (!isFirebaseVerifiedOwner(auth.currentUser)) {
    return [];
  }
  try {
    const q = query(
      collection(db, 'd2r_owner_records'),
      orderBy('created_at', 'desc'),
      limit(250),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as D2ROwnerRecord);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'd2r_owner_records');
    throw error;
  }
}

export async function saveD2ROwnerRecord(
  input: Omit<D2ROwnerRecord, 'record_uid' | 'created_at' | 'updated_at'>,
): Promise<D2ROwnerRecord> {
  const now = new Date().toISOString();
  const record: D2ROwnerRecord = prune<D2ROwnerRecord>({
    ...input,
    record_uid: makeUid('own'),
    title: input.title.slice(0, 200),
    summary: input.summary ? input.summary.slice(0, 1200) : undefined,
    evidence: input.evidence ? input.evidence.slice(0, 800) : undefined,
    metrics_json: input.metrics_json ? input.metrics_json.slice(0, 2000) : undefined,
    created_at: now,
    updated_at: now,
  });
  try {
    await setDoc(doc(db, 'd2r_owner_records', record.record_uid), record);
    return record;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `d2r_owner_records/${record.record_uid}`);
    throw error;
  }
}

export async function updateD2ROwnerRecord(record: D2ROwnerRecord): Promise<D2ROwnerRecord> {
  const next: D2ROwnerRecord = prune<D2ROwnerRecord>({
    ...record,
    updated_at: new Date().toISOString(),
  });
  try {
    await setDoc(doc(db, 'd2r_owner_records', next.record_uid), next);
    return next;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `d2r_owner_records/${next.record_uid}`);
    throw error;
  }
}

export async function deleteD2ROwnerRecord(recordUid: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'd2r_owner_records', recordUid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `d2r_owner_records/${recordUid}`);
    throw error;
  }
}

// ── Real Autonomous Improvement Scan (zero invented numbers!) ───────────────
export interface AutonomousScanProposal {
  title: string;
  category: string;
  summary: string;
  evidence: string;
  impact_stage: string;
  estimated_cost_etb: number;
  requires_owner_approval: boolean;
  priority: 'high' | 'medium' | 'low';
  product_id?: number;
  seller_name?: string;
}

export function runAutonomousImprovementScan(
  products: Product[],
  events: D2RFunnelEvent[],
  customerRecords: D2RCustomerRecord[],
): {
  summary: string;
  proposals: AutonomousScanProposal[];
  metrics: {
    totalListings: number;
    missingPhotos: number;
    weakDescriptions: number;
    unverifiedSellers: number;
    missingAmharicTitles: number;
    unansweredSearches: number;
    abandonEvents: number;
    lowRatings: number;
  };
} {
  const missingPhotos = products.filter((p) => !p.image_url || p.image_url.trim().length < 5);
  const weakDescriptions = products.filter((p) => !p.description || p.description.trim().length < 60);
  const unverifiedSellers = products.filter((p) => !p.seller_verified);
  const missingAmharicTitles = products.filter((p) => !p.title_am || p.title_am.trim().length < 3);
  const unansweredSearches = events.filter((e) => e.stage === 'search' && (e.matched_count ?? 1) === 0);
  const abandonEvents = events.filter((e) => e.stage === 'abandon');
  const lowRatings = customerRecords.filter(
    (r) => r.record_type === 'review' && typeof r.rating === 'number' && r.rating <= 3,
  );

  const proposals: AutonomousScanProposal[] = [];

  if (unansweredSearches.length > 0) {
    const sample = unansweredSearches
      .slice(0, 3)
      .map((e) => `"${e.problem_query || e.category_slug || 'unknown'}"`)
      .join(', ');
    proposals.push({
      title: `Fill unanswered customer demand (${unansweredSearches.length} zero-match searches)`,
      category: 'missing_supply',
      summary: 'Source or invite sellers covering exact requests shoppers searched for with zero results.',
      evidence: `Recorded searches: ${sample}`,
      impact_stage: 'discover',
      estimated_cost_etb: 0,
      requires_owner_approval: false,
      priority: 'high',
    });
  }

  if (missingPhotos.length > 0) {
    const p = missingPhotos[0];
    proposals.push({
      title: `Request real photos for ${missingPhotos.length} listing(s) missing imagery`,
      category: 'weak_presentation',
      summary: 'Listings without real photos lose buyer trust during comparison. Contact sellers with the Seller Success photography checklist.',
      evidence: `Example: "${p.title}" (${p.seller_name || 'Seller'}) has no image_url recorded.`,
      impact_stage: 'compare',
      estimated_cost_etb: 0,
      requires_owner_approval: false,
      priority: 'high',
      product_id: p.id,
      seller_name: p.seller_name,
    });
  }

  if (weakDescriptions.length > 0) {
    const p = weakDescriptions[0];
    proposals.push({
      title: `Upgrade descriptions for ${weakDescriptions.length} weak listing(s)`,
      category: 'weak_presentation',
      summary: 'Use the Seller Success Engine structured template (Problem → Solution → Specs → Honest Limitations) to raise buyer clarity.',
      evidence: `Example: "${p.title}" has only ${(p.description || '').trim().length} description characters.`,
      impact_stage: 'convince',
      estimated_cost_etb: 0,
      requires_owner_approval: false,
      priority: 'medium',
      product_id: p.id,
      seller_name: p.seller_name,
    });
  }

  if (missingAmharicTitles.length > 0) {
    proposals.push({
      title: `Add Amharic titles to ${missingAmharicTitles.length} listing(s)`,
      category: 'bilingual_gap',
      summary: 'Translating titles improves Smart Solutions matching for Amharic-speaking customers across Ethiopia.',
      evidence: `${missingAmharicTitles.length} of ${products.length} listings lack title_am.`,
      impact_stage: 'understand',
      estimated_cost_etb: 0,
      requires_owner_approval: false,
      priority: 'medium',
    });
  }

  if (unverifiedSellers.length > 0) {
    proposals.push({
      title: `Verify ${unverifiedSellers.length} unverified seller listing(s)`,
      category: 'trust_barrier',
      summary: 'Unverified seller labels are a primary purchase barrier. Prioritize ID & phone checks before paid promotions.',
      evidence: `${unverifiedSellers.length} of ${products.length} live listings are not marked seller_verified.`,
      impact_stage: 'convince',
      estimated_cost_etb: 0,
      requires_owner_approval: false,
      priority: 'high',
    });
  }

  if (abandonEvents.length > 0) {
    const reasons = Array.from(
      new Set(abandonEvents.map((e) => e.reason || 'Unrecorded reason')),
    ).slice(0, 3);
    proposals.push({
      title: `Address ${abandonEvents.length} abandoned journey event(s)`,
      category: 'abandoned_journey',
      summary: 'Simplify pricing clarity, delivery confirmation, or suggest lower-budget peers where customers stepped back.',
      evidence: `Recorded reasons: ${reasons.join(' · ')}`,
      impact_stage: 'purchase',
      estimated_cost_etb: 0,
      requires_owner_approval: false,
      priority: 'high',
    });
  }

  if (lowRatings.length > 0) {
    proposals.push({
      title: `Follow up on ${lowRatings.length} customer satisfaction review(s) rated ≤ 3/5`,
      category: 'customer_feedback',
      summary: 'Review feedback directly with the seller to resolve product condition or delivery gaps.',
      evidence: `Latest low rating: "${lowRatings[0].feedback_text || lowRatings[0].title}"`,
      impact_stage: 'review',
      estimated_cost_etb: 0,
      requires_owner_approval: false,
      priority: 'high',
    });
  }

  // Flagged paid/financial opportunity — STRICTLY gated for owner approval!
  if (products.length > 0) {
    const catCounts: Record<string, number> = {};
    for (const p of products) {
      const key = p.category_name || p.category_slug || 'general';
      catCounts[key] = (catCounts[key] || 0) + 1;
    }
    const smallest = Object.entries(catCounts).sort((a, b) => a[1] - b[1])[0];
    if (smallest && smallest[1] <= 3) {
      proposals.push({
        title: `Approve seller-acquisition promo test for "${smallest[0]}" (${smallest[1]} listings)`,
        category: 'commercial_opportunity',
        summary: 'Category has thin inventory relative to marketplace demand. Any paid promotion or ad spend requires explicit owner authorization first.',
        evidence: `Only ${smallest[1]} approved listing(s) currently exist in ${smallest[0]}.`,
        impact_stage: 'discover',
        estimated_cost_etb: 500,
        requires_owner_approval: true,
        priority: 'medium',
      });
    }
  }

  const summary = `Scanned ${products.length} real listings, ${events.length} logged funnel events, and ${customerRecords.length} customer records. Found ${missingPhotos.length} missing photos, ${weakDescriptions.length} short descriptions, ${unverifiedSellers.length} unverified listings, and ${unansweredSearches.length} zero-match searches.`;

  return {
    summary,
    proposals,
    metrics: {
      totalListings: products.length,
      missingPhotos: missingPhotos.length,
      weakDescriptions: weakDescriptions.length,
      unverifiedSellers: unverifiedSellers.length,
      missingAmharicTitles: missingAmharicTitles.length,
      unansweredSearches: unansweredSearches.length,
      abandonEvents: abandonEvents.length,
      lowRatings: lowRatings.length,
    },
  };
}
