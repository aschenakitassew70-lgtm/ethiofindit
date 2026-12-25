import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  runTransaction,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {
  auth,
  db,
  handleFirestoreError,
  isFirebaseVerifiedOwner,
  OperationType,
} from '../lib/firebase';

export const PORTFOLIO_OWNER_LEGAL_NAME = 'ASCHENAKI TASSEW ANDARGE';

export const WEALTH_WORKFLOW_STAGES = [
  'DISCOVERED',
  'RESEARCHED',
  'VERIFIED',
  'VALUED',
  'APPROVED',
  'PURCHASED',
  'REGISTERED',
  'DOCUMENTED',
  'MANAGED',
] as const;

export type WealthWorkflowStage = (typeof WEALTH_WORKFLOW_STAGES)[number];

export type WealthAssetCategory =
  | 'land_development'
  | 'buildings_apartments'
  | 'commercial_property'
  | 'agricultural_asset'
  | 'business_ownership'
  | 'vehicles_equipment'
  | 'financial_investment'
  | 'digital_ip'
  | 'other_verified';

export type EthiopiaRightClass =
  | 'not_ethiopia'
  | 'leasehold_land_use_only'
  | 'private_building_on_leasehold'
  | 'building_and_leasehold_verified'
  | 'non_land_asset';

export type WealthCostTier = 'free' | 'low_cost' | 'premium';

export type WealthIncomeEntryType =
  | 'realized_received'
  | 'confirmed_unpaid'
  | 'projected_estimate'
  | 'operating_expense'
  | 'invested_capital';

export type WealthDocVerificationStatus =
  | 'pending_verification'
  | 'verified_original'
  | 'lawyer_reviewed'
  | 'rejected';

export interface WealthEmpireMeta {
  meta_id: string;
  next_seq_num?: number;
  owner_legal_name?: string;
  owner_id_verified?: boolean;
  owner_id_verification_note?: string;
  owner_id_verified_at?: string;
  operating_scope?: string;
  guardian_paused?: boolean;
  updated_at: string;
}

export interface WealthEmpireAsset {
  asset_uid: string;
  seq_num: number;
  asset_number: string;
  asset_name: string;
  asset_category: WealthAssetCategory;
  workflow_stage: WealthWorkflowStage;
  is_acquired: boolean;
  is_free_acquisition?: boolean;
  is_income_generating?: boolean;
  is_disposed?: boolean;
  country?: string;
  city?: string;
  district?: string;
  exact_location?: string;
  latitude?: number;
  longitude?: number;
  coord_verified?: boolean;
  description?: string;
  land_area?: string;
  building_area?: string;
  purchase_price?: number;
  currency?: string;
  exchange_rate_to_usd?: number;
  acquisition_date?: string;
  seller_identity?: string;
  previous_ownership?: string;
  legal_owner: string;
  ownership_pct?: number;
  ownership_type?: string;
  ethiopia_right_class?: EthiopiaRightClass;
  company_vs_beneficial_note?: string;
  registration_ref?: string;
  title_status?: string;
  supporting_docs_summary?: string;
  media_summary?: string;
  inspection_report_note?: string;
  independent_valuation_usd?: number;
  taxes_fees_costs_usd?: number;
  maintenance_obligations?: string;
  monthly_income_usd?: number;
  outstanding_liabilities_usd?: number;
  insurance_info?: string;
  legal_restrictions?: string;
  current_market_value_usd?: number;
  estimated_net_equity_usd?: number;
  expected_annual_return_pct?: number;
  verification_history?: string;
  document_folder?: string;
  verification_status?: WealthDocVerificationStatus;
  is_test_record?: boolean;
  next_action?: string;
  owner_authorized?: boolean;
  owner_authorized_at?: string;
  updated_at: string;
}

export interface WealthEmpireOpportunity {
  opp_uid: string;
  title: string;
  asset_category: WealthAssetCategory;
  cost_tier: WealthCostTier;
  workflow_stage: WealthWorkflowStage;
  country?: string;
  city?: string;
  exact_location?: string;
  source_name: string;
  source_url?: string;
  discovered_date: string;
  asking_price_usd?: number;
  initial_capital_usd?: number;
  operating_expenses_monthly_usd?: number;
  revenue_potential_monthly_usd?: number;
  expected_profit_monthly_usd?: number;
  time_to_first_revenue?: string;
  risks_summary?: string;
  legal_requirements?: string;
  capital_recovery_months?: number;
  reinvestment_potential?: string;
  ethiopia_right_note?: string;
  owner_authorized?: boolean;
  owner_authorized_at?: string;
  promoted_asset_number?: string;
  updated_at: string;
}

export interface WealthEmpireIncomeEntry {
  entry_uid: string;
  asset_number?: string;
  entry_type: WealthIncomeEntryType;
  label: string;
  source_or_tenant?: string;
  amount_usd: number;
  original_currency?: string;
  entry_date: string;
  evidence_ref?: string;
  notes?: string;
  created_at: string;
}

export interface WealthEmpireDocument {
  doc_uid: string;
  asset_number?: string;
  root_folder: string;
  subfolder_name: string;
  filename: string;
  doc_type?: string;
  verification_status: WealthDocVerificationStatus;
  sha256_hash?: string;
  source?: string;
  doc_date?: string;
  version_number?: number;
  notes?: string;
  created_at: string;
}

export interface WealthEmpireAuditLog {
  log_uid: string;
  action_type: string;
  target_ref?: string;
  summary: string;
  actor_email?: string;
  created_at: string;
}

export interface WealthEmpireSnapshot {
  meta: WealthEmpireMeta;
  assets: WealthEmpireAsset[];
  opportunities: WealthEmpireOpportunity[];
  incomeEntries: WealthEmpireIncomeEntry[];
  documents: WealthEmpireDocument[];
  auditLogs: WealthEmpireAuditLog[];
}

export const PROPERTY_ROOT_FOLDERS = [
  '00_MASTER_ASSET_REGISTER',
  '01_REAL_ESTATE',
  '02_LAND_AND_DEVELOPMENT',
  '03_COMMERCIAL_PROPERTIES',
  '04_AGRICULTURAL_ASSETS',
  '05_BUSINESSES_AND_COMPANIES',
  '06_VEHICLES_AND_EQUIPMENT',
  '07_FINANCIAL_INVESTMENTS',
  '08_DIGITAL_ASSETS_AND_IP',
  '09_INCOME_AND_TENANCY',
  '10_LEGAL_AND_COMPLIANCE',
  '11_INSURANCE_AND_PROTECTION',
] as const;

export const THIRTEEN_ASSET_SUBFOLDERS = [
  '01_OWNERSHIP_TITLES',
  '02_PURCHASE_CONTRACTS',
  '03_PAYMENT_RECEIPTS',
  '04_GOVERNMENT_REGISTRATIONS',
  '05_SURVEY_AND_MAPS',
  '06_PHOTOS_AND_VIDEOS',
  '07_VALUATION_REPORTS',
  '08_INSPECTION_REPORTS',
  '09_INSURANCE_POLICIES',
  '10_TAX_AND_FEE_RECORDS',
  '11_TENANCY_AND_INCOME',
  '12_MAINTENANCE_AND_REPAIRS',
  '13_CORRESPONDENCE_AND_LEGAL',
] as const;

function sanitizeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

function formatAssetNumber(seq: number): string {
  return String(Math.max(1, Math.floor(seq))).padStart(3, '0');
}

function pruneUndefined<T extends object>(obj: T): T {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) out[k] = v;
  }
  return out as T;
}

export async function sha256Hex(text: string): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const encoded = new TextEncoder().encode(text);
    const hash = await crypto.subtle.digest('SHA-256', encoded);
    return Array.from(new Uint8Array(hash))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  return 'sha256_unavailable';
}

export function isEthiopiaCountry(country?: string): boolean {
  if (!country) return false;
  return country.trim().toLowerCase().includes('ethiopia');
}

export function formatEthiopiaRightLabel(rightClass?: EthiopiaRightClass): string {
  switch (rightClass) {
    case 'leasehold_land_use_only':
      return 'Land-use / Leasehold Right Only (Not Freehold)';
    case 'private_building_on_leasehold':
      return 'Private Building Ownership on Leasehold Land';
    case 'building_and_leasehold_verified':
      return 'Verified Private Building + Leasehold Certificate';
    case 'non_land_asset':
      return 'Non-Land Movable / Business / Digital Asset';
    default:
      return 'Non-Ethiopia Jurisdiction (Verify Local Title)';
  }
}

export async function loadWealthEmpireSnapshot(): Promise<WealthEmpireSnapshot> {
  const metaRef = doc(db, 'wealth_empire_meta', 'owner_profile');
  const now = new Date().toISOString();
  const defaultMeta: WealthEmpireMeta = {
    meta_id: 'owner_profile',
    next_seq_num: 1,
    owner_legal_name: PORTFOLIO_OWNER_LEGAL_NAME,
    owner_id_verified: false,
    owner_id_verification_note: 'Legal identity verification pending independent document review before any ownership deed is prepared.',
    operating_scope: 'GLOBAL',
    guardian_paused: false,
    updated_at: now,
  };

  if (!isFirebaseVerifiedOwner(auth.currentUser)) {
    return {
      meta: defaultMeta,
      assets: [],
      opportunities: [],
      incomeEntries: [],
      documents: [],
      auditLogs: [],
    };
  }

  try {
    const [metaSnap, assetsSnap, oppsSnap, incomeSnap, docsSnap, logsSnap] = await Promise.all([
      getDoc(metaRef),
      getDocs(query(collection(db, 'wealth_empire_assets'), orderBy('seq_num', 'asc'), limit(200))),
      getDocs(query(collection(db, 'wealth_empire_opportunities'), orderBy('updated_at', 'desc'), limit(200))),
      getDocs(query(collection(db, 'wealth_empire_income_ledger'), orderBy('entry_date', 'desc'), limit(250))),
      getDocs(query(collection(db, 'wealth_empire_documents'), orderBy('created_at', 'desc'), limit(250))),
      getDocs(query(collection(db, 'wealth_empire_audit_log'), orderBy('created_at', 'desc'), limit(150))),
    ]);

    return {
      meta: metaSnap.exists() ? (metaSnap.data() as WealthEmpireMeta) : defaultMeta,
      assets: assetsSnap.docs.map((d) => d.data() as WealthEmpireAsset),
      opportunities: oppsSnap.docs.map((d) => d.data() as WealthEmpireOpportunity),
      incomeEntries: incomeSnap.docs.map((d) => d.data() as WealthEmpireIncomeEntry),
      documents: docsSnap.docs.map((d) => d.data() as WealthEmpireDocument),
      auditLogs: logsSnap.docs.map((d) => d.data() as WealthEmpireAuditLog),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'wealth_empire_assets');
    throw error;
  }
}

export async function appendWealthAuditLog(
  actionType: string,
  summary: string,
  targetRef?: string,
): Promise<WealthEmpireAuditLog> {
  const log: WealthEmpireAuditLog = pruneUndefined({
    log_uid: sanitizeId('log'),
    action_type: actionType.slice(0, 80),
    target_ref: targetRef?.slice(0, 96),
    summary: summary.slice(0, 500),
    actor_email: auth.currentUser?.email || 'owner',
    created_at: new Date().toISOString(),
  });
  try {
    await setDoc(doc(db, 'wealth_empire_audit_log', log.log_uid), log);
    return log;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `wealth_empire_audit_log/${log.log_uid}`);
    throw error;
  }
}

export async function updateWealthOwnerMeta(
  patch: Partial<Omit<WealthEmpireMeta, 'meta_id' | 'updated_at'>>,
): Promise<WealthEmpireMeta> {
  const metaRef = doc(db, 'wealth_empire_meta', 'owner_profile');
  const now = new Date().toISOString();
  try {
    const snap = await getDoc(metaRef);
    const base: WealthEmpireMeta = snap.exists()
      ? (snap.data() as WealthEmpireMeta)
      : {
          meta_id: 'owner_profile',
          next_seq_num: 1,
          owner_legal_name: PORTFOLIO_OWNER_LEGAL_NAME,
          owner_id_verified: false,
          operating_scope: 'GLOBAL',
          guardian_paused: false,
          updated_at: now,
        };
    const next: WealthEmpireMeta = pruneUndefined({
      ...base,
      ...patch,
      meta_id: 'owner_profile',
      updated_at: now,
    });
    await setDoc(metaRef, next);
    await appendWealthAuditLog(
      patch.owner_id_verified !== undefined ? 'OWNER_ID_STATUS' : 'META_UPDATED',
      patch.guardian_paused !== undefined
        ? patch.guardian_paused
          ? 'Owner activated Emergency Pause on AI Asset Guardian operations.'
          : 'Owner resumed AI Asset Guardian operations.'
        : `Updated owner legal profile / verification status for ${next.owner_legal_name || PORTFOLIO_OWNER_LEGAL_NAME}.`,
      'owner_profile',
    );
    return next;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'wealth_empire_meta/owner_profile');
    throw error;
  }
}

export async function createWealthOpportunity(
  input: Omit<WealthEmpireOpportunity, 'opp_uid' | 'updated_at' | 'workflow_stage'>,
): Promise<WealthEmpireOpportunity> {
  const now = new Date().toISOString();
  const opp: WealthEmpireOpportunity = pruneUndefined<WealthEmpireOpportunity>({
    ...input,
    opp_uid: sanitizeId('opp'),
    workflow_stage: 'DISCOVERED' as WealthWorkflowStage,
    owner_authorized: false,
    updated_at: now,
  });
  try {
    await setDoc(doc(db, 'wealth_empire_opportunities', opp.opp_uid), opp);
    await appendWealthAuditLog(
      'OPPORTUNITY_DISCOVERED',
      `Logged global opportunity "${opp.title}" (${opp.cost_tier}) from ${opp.source_name}. Not yet acquired.`,
      opp.opp_uid,
    );
    return opp;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `wealth_empire_opportunities/${opp.opp_uid}`);
    throw error;
  }
}

export async function advanceWealthOpportunityStage(
  opp: WealthEmpireOpportunity,
  nextStage: WealthWorkflowStage,
  ownerAuthorized: boolean,
): Promise<WealthEmpireOpportunity> {
  const now = new Date().toISOString();
  const updated: WealthEmpireOpportunity = pruneUndefined({
    ...opp,
    workflow_stage: nextStage,
    owner_authorized: ownerAuthorized || Boolean(opp.owner_authorized),
    owner_authorized_at: ownerAuthorized ? now : opp.owner_authorized_at,
    updated_at: now,
  });
  try {
    await updateDoc(doc(db, 'wealth_empire_opportunities', opp.opp_uid), {
      workflow_stage: updated.workflow_stage,
      owner_authorized: updated.owner_authorized,
      ...(updated.owner_authorized_at ? { owner_authorized_at: updated.owner_authorized_at } : {}),
      updated_at: updated.updated_at,
    });
    await appendWealthAuditLog(
      'WORKFLOW_STAGE_CHANGED',
      `Moved opportunity "${opp.title}" to ${nextStage}${ownerAuthorized ? ' with explicit owner authorization' : ''}.`,
      opp.opp_uid,
    );
    return updated;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `wealth_empire_opportunities/${opp.opp_uid}`);
    throw error;
  }
}

export function checkDuplicateOpportunity(
  opportunities: WealthEmpireOpportunity[],
  title: string,
  sourceUrl?: string,
): WealthEmpireOpportunity | null {
  const normTitle = title.trim().toLowerCase();
  const normUrl = (sourceUrl || '').trim().toLowerCase().replace(/\/+$/, '');
  return (
    opportunities.find((o) => {
      const sameTitle = normTitle.length >= 4 && o.title.trim().toLowerCase() === normTitle;
      const sameUrl =
        normUrl.length >= 10 &&
        (o.source_url || '').trim().toLowerCase().replace(/\/+$/, '') === normUrl;
      return sameTitle || sameUrl;
    }) || null
  );
}

export interface RegisterAssetOptions {
  fromOppUid?: string;
  availableFundsUsd?: number;
  existingAssets?: WealthEmpireAsset[];
}

/**
 * Mints the next permanent, sequential, non-reusable asset number (001, 002, 003, ...)
 * inside a Firestore transaction to prevent duplicate numbers across devices.
 * Enforces owner authorization, duplicate-purchase blocking, and verified funds for paid acquisitions.
 */
export async function registerPermanentAsset(
  input: Omit<WealthEmpireAsset, 'asset_uid' | 'seq_num' | 'asset_number' | 'updated_at'>,
  fromOppUidOrOptions?: string | RegisterAssetOptions,
): Promise<WealthEmpireAsset> {
  if (!isFirebaseVerifiedOwner(auth.currentUser)) {
    throw new Error('Verified owner Google sign-in is required to register a permanent asset.');
  }
  const opts: RegisterAssetOptions =
    typeof fromOppUidOrOptions === 'string'
      ? { fromOppUid: fromOppUidOrOptions }
      : fromOppUidOrOptions || {};

  const isFree = Boolean(input.is_free_acquisition) || Number(input.purchase_price || 0) <= 0;
  if (!isFree && !input.owner_authorized) {
    throw new Error('Paid acquisitions require explicit owner approval before registration.');
  }
  if (
    !isFree &&
    typeof opts.availableFundsUsd === 'number' &&
    Number(input.purchase_price || 0) > opts.availableFundsUsd
  ) {
    throw new Error(
      `Insufficient verified available funds ($${Math.round(opts.availableFundsUsd).toLocaleString('en-US')}) for purchase ($${Math.round(Number(input.purchase_price || 0)).toLocaleString('en-US')}). Start with zero-cost opportunities or add verified cleared revenue.`,
    );
  }
  if (opts.existingAssets && opts.existingAssets.length > 0) {
    const normName = input.asset_name.trim().toLowerCase();
    const normRef = (input.registration_ref || '').trim().toLowerCase();
    const duplicate = opts.existingAssets.find(
      (a) =>
        !a.is_disposed &&
        ((normRef && (a.registration_ref || '').trim().toLowerCase() === normRef) ||
          (normName.length >= 6 &&
            a.asset_name.trim().toLowerCase() === normName &&
            (a.city || '').trim().toLowerCase() === (input.city || '').trim().toLowerCase())),
    );
    if (duplicate) {
      throw new Error(
        `Duplicate purchase blocked: "${duplicate.asset_name}" is already registered as Asset #${duplicate.asset_number}.`,
      );
    }
  }

  const fromOppUid = opts.fromOppUid;
  const seqRef = doc(db, 'wealth_empire_meta', 'owner_profile');
  const assetUid = sanitizeId('asset');
  const now = new Date().toISOString();

  try {
    const created = await runTransaction(db, async (tx) => {
      if (fromOppUid) {
        const oppRef = doc(db, 'wealth_empire_opportunities', fromOppUid);
        const oppSnap = await tx.get(oppRef);
        if (oppSnap.exists()) {
          const oppData = oppSnap.data() as WealthEmpireOpportunity;
          if (oppData.promoted_asset_number) {
            throw new Error(
              `Duplicate acquisition blocked: this opportunity was already promoted to Asset #${oppData.promoted_asset_number}.`,
            );
          }
        }
      }

      const metaSnap = await tx.get(seqRef);
      const currentMeta = metaSnap.exists() ? (metaSnap.data() as WealthEmpireMeta) : null;
      const nextSeq = currentMeta?.next_seq_num && currentMeta.next_seq_num >= 1 ? currentMeta.next_seq_num : 1;
      const assetNumber = formatAssetNumber(nextSeq);

      const safeRightClass: EthiopiaRightClass = isEthiopiaCountry(input.country)
        ? input.ethiopia_right_class && input.ethiopia_right_class !== 'not_ethiopia'
          ? input.ethiopia_right_class
          : 'leasehold_land_use_only'
        : input.ethiopia_right_class || 'not_ethiopia';

      const newAsset: WealthEmpireAsset = pruneUndefined({
        ...input,
        asset_uid: assetUid,
        seq_num: nextSeq,
        asset_number: assetNumber,
        ethiopia_right_class: safeRightClass,
        legal_owner: input.legal_owner.trim() || PORTFOLIO_OWNER_LEGAL_NAME,
        document_folder: input.document_folder?.trim() || `FINDIT-VAULT/ASSET-${assetNumber}`,
        verification_status: input.verification_status || 'pending_verification',
        is_free_acquisition: isFree,
        updated_at: now,
      });

      tx.set(
        seqRef,
        pruneUndefined({
          ...(currentMeta || {
            meta_id: 'owner_profile',
            owner_legal_name: PORTFOLIO_OWNER_LEGAL_NAME,
            owner_id_verified: false,
            operating_scope: 'GLOBAL',
            guardian_paused: false,
          }),
          meta_id: 'owner_profile',
          next_seq_num: nextSeq + 1,
          updated_at: now,
        }),
      );

      tx.set(doc(db, 'wealth_empire_assets', assetUid), newAsset);

      if (fromOppUid) {
        tx.update(doc(db, 'wealth_empire_opportunities', fromOppUid), {
          promoted_asset_number: assetNumber,
          workflow_stage: newAsset.workflow_stage,
          owner_authorized: true,
          owner_authorized_at: now,
          updated_at: now,
        });
      }

      return newAsset;
    });

    await appendWealthAuditLog(
      'ASSET_NUMBER_ASSIGNED',
      `Assigned permanent non-reusable Asset ID #${created.asset_number} — "${created.asset_name}" (${created.workflow_stage}, owner: ${created.legal_owner}).`,
      created.asset_number,
    );
    return created;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'wealth_empire_assets');
    throw error;
  }
}

export async function updateWealthAssetFields(
  asset: WealthEmpireAsset,
  patch: Partial<Omit<WealthEmpireAsset, 'asset_uid' | 'seq_num' | 'asset_number'>>,
): Promise<WealthEmpireAsset> {
  const now = new Date().toISOString();
  const safeRightClass: EthiopiaRightClass | undefined =
    patch.country && isEthiopiaCountry(patch.country) && (!patch.ethiopia_right_class || patch.ethiopia_right_class === 'not_ethiopia')
      ? 'leasehold_land_use_only'
      : patch.ethiopia_right_class;

  const updated: WealthEmpireAsset = pruneUndefined({
    ...asset,
    ...patch,
    ...(safeRightClass ? { ethiopia_right_class: safeRightClass } : {}),
    asset_uid: asset.asset_uid,
    seq_num: asset.seq_num,
    asset_number: asset.asset_number,
    updated_at: now,
  });
  try {
    await setDoc(doc(db, 'wealth_empire_assets', asset.asset_uid), updated);
    await appendWealthAuditLog(
      'ASSET_UPDATED',
      `Updated Asset #${asset.asset_number} (${asset.asset_name}) — stage: ${updated.workflow_stage}.`,
      asset.asset_number,
    );
    return updated;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `wealth_empire_assets/${asset.asset_uid}`);
    throw error;
  }
}

export async function addWealthIncomeEntry(
  input: Omit<WealthEmpireIncomeEntry, 'entry_uid' | 'created_at'>,
): Promise<WealthEmpireIncomeEntry> {
  const entry: WealthEmpireIncomeEntry = pruneUndefined({
    ...input,
    entry_uid: sanitizeId('inc'),
    created_at: new Date().toISOString(),
  });
  try {
    await setDoc(doc(db, 'wealth_empire_income_ledger', entry.entry_uid), entry);
    await appendWealthAuditLog(
      'INCOME_LEDGER_ENTRY',
      `Recorded ${entry.entry_type} $${entry.amount_usd.toLocaleString()} — "${entry.label}"${entry.asset_number ? ` (Asset #${entry.asset_number})` : ''}.`,
      entry.entry_uid,
    );
    return entry;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `wealth_empire_income_ledger/${entry.entry_uid}`);
    throw error;
  }
}

export async function addWealthDocumentMeta(
  input: Omit<WealthEmpireDocument, 'doc_uid' | 'created_at'>,
): Promise<WealthEmpireDocument> {
  const hash = input.sha256_hash || (await sha256Hex(`${input.root_folder}/${input.subfolder_name}/${input.filename}/${input.doc_date || ''}`));
  const docRecord: WealthEmpireDocument = pruneUndefined({
    ...input,
    doc_uid: sanitizeId('doc'),
    sha256_hash: hash,
    version_number: input.version_number || 1,
    created_at: new Date().toISOString(),
  });
  try {
    await setDoc(doc(db, 'wealth_empire_documents', docRecord.doc_uid), docRecord);
    await appendWealthAuditLog(
      'DOCUMENT_REGISTERED',
      `Filed "${docRecord.filename}" in PROPERTY & ASSETS/${docRecord.root_folder}/${docRecord.subfolder_name} (${docRecord.verification_status}).`,
      docRecord.doc_uid,
    );
    return docRecord;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `wealth_empire_documents/${docRecord.doc_uid}`);
    throw error;
  }
}
