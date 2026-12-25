import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  setDoc,
} from 'firebase/firestore';
import {
  auth,
  db,
  handleFirestoreError,
  isFirebaseVerifiedOwner,
  OperationType,
} from '../lib/firebase';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { appendWealthAuditLog } from './firestorePropertyEmpire';

export type EcosystemDomain =
  | 'zero_cap_property'
  | 'acquisition_fund'
  | 'treasury_ledger'
  | 'trade_opp'
  | 'infra_project'
  | 'ip_asset'
  | 'distribution_lead'
  | 'rd_concept'
  | 'enterprise_venture'
  | 'risk_alert'
  | 'custom_child'
  | 'owner_task'
  | 'approval_request'
  | 'shared_task'
  | 'job_run';

export interface EcosystemRecord {
  record_uid: string;
  domain: EcosystemDomain;
  child_id: string;
  title: string;
  status: string;
  amount_usd?: number;
  cost_usd?: number;
  is_realized_cash?: boolean;
  eliminated_intercompany?: boolean;
  category?: string;
  counterparty?: string;
  source_name?: string;
  source_url?: string;
  currency?: string;
  fx_rate?: number;
  evidence_ref?: string;
  risk_level?: string;
  mission?: string;
  responsibilities?: string;
  kpi_target?: string;
  budget_cap_usd?: number;
  permissions_note?: string;
  notes?: string;
  next_action?: string;
  scheduled_for?: string;
  created_at: string;
  updated_at: string;
}

export const ZERO_CAPITAL_PROPERTY_PATHWAYS = [
  'Property owners seeking marketing assistance',
  'Success-based sourcing commissions',
  'Property-management partnerships',
  'Revenue-sharing property arrangements',
  'Legally structured lease-management',
  'Joint ventures with property owners',
  'Development partnerships',
  'Vacant commercial property management',
  'Properties offered through lawful auctions',
  'Land & building development opportunities',
  'Properties with motivated sellers',
  'International property sourcing partnerships',
] as const;

export const ENTERPRISE_BUILDER_STEPS = [
  '1. Research Demand',
  '2. Identify Customers',
  '3. Calculate Startup Costs',
  '4. Develop Business Model',
  '5. Free / Low-Cost Launch Method',
  '6. Build Prototype',
  '7. Find First Paying Customer',
  '8. Measure Actual Revenue',
  '9. Improve Profitability',
  '10. Scale (Only When Justified)',
] as const;

export const CORE_CHILD_REGISTRY: Array<{
  id: string;
  name: string;
  scope: string;
}> = [
  { id: 'CHILD-01', name: 'FINDIT 2070 Revenue Engine', scope: 'Existing Child #1' },
  { id: 'CHILD-02', name: 'FINDIT Empire', scope: 'Existing Child #2' },
  { id: 'CHILD-03', name: 'FINDIT ∞ World Engine / Civilization', scope: 'Existing Child #3' },
  { id: 'CHILD-04', name: 'FINDIT AI World', scope: 'Existing Child #4' },
  { id: 'CHILD-05', name: 'FINDIT Venture Foundry', scope: 'Existing Child #5' },
  { id: 'CHILD-06', name: 'Property & Asset Empire', scope: 'Upgraded Child #6' },
  { id: 'CHILD-08', name: 'Global Capital & Treasury', scope: 'New Child #8' },
  { id: 'CHILD-09', name: 'Global Commerce & Trade', scope: 'New Child #9' },
  { id: 'CHILD-10', name: 'Infrastructure & Energy', scope: 'New Child #10' },
  { id: 'CHILD-11', name: 'Intellectual Property Empire', scope: 'New Child #11' },
  { id: 'CHILD-12', name: 'Global Distribution Network', scope: 'New Child #12' },
  { id: 'CHILD-13', name: 'Research & Technology', scope: 'New Child #13' },
  { id: 'CHILD-14', name: 'Global Enterprise Builder', scope: 'New Child #14' },
  { id: 'CHILD-15', name: 'Wealth Intelligence & Protection', scope: 'New Child #15' },
];

export const DEFAULT_REFERENCE_FX_RATES: Array<{ code: string; perUsd: string; note: string }> = [
  { code: 'USD', perUsd: '1.00', note: 'Reporting base currency' },
  { code: 'ETB', perUsd: 'Market', note: 'Update from official bank rate before conversion' },
  { code: 'EUR', perUsd: 'Market', note: 'Update from official FX source before booking' },
  { code: 'GBP', perUsd: 'Market', note: 'Update from official FX source before booking' },
  { code: 'AED', perUsd: '3.67', note: 'Pegged reference — confirm bank settlement rate' },
];

function sanitizeUid(prefix: string): string {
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

export async function loadEcosystemRecords(): Promise<EcosystemRecord[]> {
  if (!isFirebaseVerifiedOwner(auth.currentUser)) {
    return [];
  }
  try {
    const snap = await getDocs(
      query(collection(db, 'ecosystem_records'), orderBy('updated_at', 'desc'), limit(400)),
    );
    return snap.docs.map((d) => d.data() as EcosystemRecord);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'ecosystem_records');
    throw error;
  }
}

export async function createEcosystemRecord(
  input: Omit<EcosystemRecord, 'record_uid' | 'created_at' | 'updated_at'>,
): Promise<EcosystemRecord> {
  const now = new Date().toISOString();
  const record: EcosystemRecord = prune<EcosystemRecord>({
    ...input,
    record_uid: sanitizeUid('eco'),
    created_at: now,
    updated_at: now,
  });
  try {
    await setDoc(doc(db, 'ecosystem_records', record.record_uid), record);
    await appendWealthAuditLog(
      `ECO_${record.domain.toUpperCase()}`,
      `[${record.child_id}] Created "${record.title}" (status: ${record.status}${
        record.amount_usd !== undefined ? `, $${record.amount_usd.toLocaleString()}` : ''
      }).`,
      record.record_uid,
    );
    return record;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `ecosystem_records/${record.record_uid}`);
    throw error;
  }
}

export async function updateEcosystemRecord(
  existing: EcosystemRecord,
  patch: Partial<Omit<EcosystemRecord, 'record_uid' | 'created_at'>>,
): Promise<EcosystemRecord> {
  const now = new Date().toISOString();
  const next: EcosystemRecord = prune<EcosystemRecord>({
    ...existing,
    ...patch,
    record_uid: existing.record_uid,
    created_at: existing.created_at,
    updated_at: now,
  });
  try {
    await setDoc(doc(db, 'ecosystem_records', existing.record_uid), next);
    await appendWealthAuditLog(
      `ECO_UPDATE_${next.domain.toUpperCase()}`,
      `[${next.child_id}] Updated "${next.title}" → status: ${next.status}.`,
      next.record_uid,
    );
    return next;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `ecosystem_records/${existing.record_uid}`);
    throw error;
  }
}

export async function deleteEcosystemRecord(record: EcosystemRecord): Promise<void> {
  try {
    await deleteDoc(doc(db, 'ecosystem_records', record.record_uid));
    await appendWealthAuditLog(
      'ECO_DELETE',
      `[${record.child_id}] Removed record "${record.title}" (${record.domain}).`,
      record.record_uid,
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `ecosystem_records/${record.record_uid}`);
    throw error;
  }
}

export interface AcquisitionFundSummary {
  actualMoneyReceived: number;
  pendingCommissions: number;
  operatingCosts: number;
  taxes: number;
  approvedExpenditures: number;
  reservedAcquisitionCapital: number;
  expectedCashflow: number;
  availableBalance: number;
}

export function computeAcquisitionFundSummary(records: EcosystemRecord[]): AcquisitionFundSummary {
  const fund = records.filter((r) => r.domain === 'acquisition_fund');
  const sum = (cat: string) =>
    fund.filter((r) => r.category === cat).reduce((s, r) => s + (r.amount_usd || 0), 0);

  const actualMoneyReceived = sum('actual_received');
  const pendingCommissions = sum('pending_commission');
  const operatingCosts = sum('operating_cost');
  const taxes = sum('tax');
  const approvedExpenditures = sum('approved_expenditure');
  const reservedAcquisitionCapital = sum('reserved_capital');
  const expectedCashflow = sum('expected_cashflow');

  // Pending commissions & expected cashflow are STRICTLY EXCLUDED from available cash
  const availableBalance =
    actualMoneyReceived - operatingCosts - taxes - approvedExpenditures - reservedAcquisitionCapital;

  return {
    actualMoneyReceived,
    pendingCommissions,
    operatingCosts,
    taxes,
    approvedExpenditures,
    reservedAcquisitionCapital,
    expectedCashflow,
    availableBalance,
  };
}

export interface TreasuryTotals {
  grossRevenueAll: number;
  realizedCashReceived: number;
  expenses: number;
  netProfit: number;
  eliminatedIntercompanyCount: number;
  revenueToday: number;
  revenueThisMonth: number;
}

export function computeTreasuryTotals(records: EcosystemRecord[]): TreasuryTotals {
  const today = new Date().toISOString().slice(0, 10);
  const month = today.slice(0, 7);
  const entries = records.filter((r) => r.domain === 'treasury_ledger');
  const active = entries.filter((e) => !e.eliminated_intercompany);
  const eliminatedIntercompanyCount = entries.length - active.length;

  let grossRevenueAll = 0;
  let realizedCashReceived = 0;
  let expenses = 0;
  let revenueToday = 0;
  let revenueThisMonth = 0;

  for (const e of active) {
    const rev = e.amount_usd || 0;
    const cost = e.cost_usd || 0;
    if (e.category === 'expense') {
      expenses += rev + cost;
    } else if (e.category === 'revenue' || e.category === 'commission' || e.category === 'investment_return') {
      grossRevenueAll += rev;
      expenses += cost;
      if (e.is_realized_cash) realizedCashReceived += rev;
      const d = (e.created_at || '').slice(0, 10);
      if (d === today) revenueToday += rev;
      if (d.slice(0, 7) === month) revenueThisMonth += rev;
    } else {
      expenses += cost;
    }
  }

  return {
    grossRevenueAll,
    realizedCashReceived,
    expenses,
    netProfit: realizedCashReceived - expenses,
    eliminatedIntercompanyCount,
    revenueToday,
    revenueThisMonth,
  };
}

export function getNextCustomChildNumber(records: EcosystemRecord[]): number {
  const custom = records.filter((r) => r.domain === 'custom_child');
  let maxNum = 15;
  for (const c of custom) {
    const m = /^CHILD-(\d+)$/.exec(c.child_id);
    if (m) maxNum = Math.max(maxNum, parseInt(m[1], 10));
  }
  return maxNum + 1;
}

export interface SharedTaskSummary {
  totalTasks: number;
  pending: number;
  inProgress: number;
  completed: number;
  failedJobs: number;
  retryingJobs: number;
  completedJobs: number;
}

export function computeSharedTaskSummary(records: EcosystemRecord[]): SharedTaskSummary {
  const tasks = records.filter((r) => r.domain === 'shared_task');
  const jobs = records.filter((r) => r.domain === 'job_run');
  return {
    totalTasks: tasks.length,
    pending: tasks.filter((t) => t.status === 'pending' || t.status === 'queued').length,
    inProgress: tasks.filter((t) => t.status === 'in_progress' || t.status === 'running').length,
    completed: tasks.filter((t) => t.status === 'completed').length,
    failedJobs: jobs.filter((j) => j.status === 'failed').length,
    retryingJobs: jobs.filter((j) => j.status === 'retrying').length,
    completedJobs: jobs.filter((j) => j.status === 'completed').length,
  };
}

export interface VerifiedSupabaseRevenueSnapshot {
  configured: boolean;
  checkedAt: string;
  releasedOrdersCount: number;
  pendingOrdersCount: number;
  verifiedReleasedEtb: number;
  pendingEscrowEtb: number;
  sourceTable: string;
  note: string;
  orderRefs: Array<{ ref: string; amountEtb: number; status: string }>;
}

/**
 * Queries real Supabase escrow/order records (`released` only) without fabricating revenue.
 * Never counts pending, disputed, or unpaid orders as available acquisition funds.
 */
export async function syncVerifiedSupabaseRevenueSummary(): Promise<VerifiedSupabaseRevenueSnapshot> {
  const checkedAt = new Date().toISOString();
  if (!isSupabaseConfigured || !supabase) {
    return {
      configured: false,
      checkedAt,
      releasedOrdersCount: 0,
      pendingOrdersCount: 0,
      verifiedReleasedEtb: 0,
      pendingEscrowEtb: 0,
      sourceTable: 'guest_orders / escrow_transactions',
      note: 'Supabase env vars (VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY) are not configured in this environment. No revenue was assumed or fabricated.',
      orderRefs: [],
    };
  }

  try {
    const res = await supabase
      .from('guest_orders')
      .select('order_number, total_etb, escrow_status, payment_ref')
      .order('created_at', { ascending: false })
      .limit(200);

    if (res.error) {
      return {
        configured: true,
        checkedAt,
        releasedOrdersCount: 0,
        pendingOrdersCount: 0,
        verifiedReleasedEtb: 0,
        pendingEscrowEtb: 0,
        sourceTable: 'guest_orders',
        note: `Supabase query blocked or table missing: ${res.error.message}. Apply Supabase schema before syncing live orders.`,
        orderRefs: [],
      };
    }

    const rows = (res.data || []) as Array<{
      order_number?: string;
      total_etb?: number;
      escrow_status?: string;
      payment_ref?: string;
    }>;

    let releasedOrdersCount = 0;
    let pendingOrdersCount = 0;
    let verifiedReleasedEtb = 0;
    let pendingEscrowEtb = 0;
    const orderRefs: Array<{ ref: string; amountEtb: number; status: string }> = [];

    for (const row of rows) {
      const amount = Number(row.total_etb || 0);
      const st = String(row.escrow_status || 'pending_payment').toLowerCase();
      if (st === 'released') {
        releasedOrdersCount += 1;
        verifiedReleasedEtb += amount;
        orderRefs.push({
          ref: row.payment_ref || row.order_number || 'verified-order',
          amountEtb: amount,
          status: st,
        });
      } else if (st === 'pending_payment' || st === 'funds_held' || st === 'in_delivery') {
        pendingOrdersCount += 1;
        pendingEscrowEtb += amount;
      }
    }

    return {
      configured: true,
      checkedAt,
      releasedOrdersCount,
      pendingOrdersCount,
      verifiedReleasedEtb,
      pendingEscrowEtb,
      sourceTable: 'guest_orders',
      note:
        releasedOrdersCount > 0
          ? `Found ${releasedOrdersCount} released escrow order(s). Pending/in-delivery orders (${pendingOrdersCount}) are strictly excluded from available cash.`
          : 'Connected to Supabase. Zero released escrow orders found yet — starting acquisition fund remains $0 until verified payments clear.',
      orderRefs: orderRefs.slice(0, 20),
    };
  } catch (err) {
    return {
      configured: true,
      checkedAt,
      releasedOrdersCount: 0,
      pendingOrdersCount: 0,
      verifiedReleasedEtb: 0,
      pendingEscrowEtb: 0,
      sourceTable: 'guest_orders',
      note: err instanceof Error ? err.message : 'Unable to reach Supabase verified orders.',
      orderRefs: [],
    };
  }
}
