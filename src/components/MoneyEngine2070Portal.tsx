import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  ArrowUpRight,
  Calculator,
  CheckCircle2,
  ClipboardCheck,
  Cloud,
  Cpu,
  DollarSign,
  FileText,
  Handshake,
  Lock,
  Megaphone,
  Plus,
  Printer,
  Radar,
  Receipt,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  UserPlus,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import type { LanguageCode, MarketplaceUser } from '../types/marketplace';
import {
  MONEY_ENGINE_IMAGES,
  MoneyEngine2070Icon,
  OpportunityRadarVisual,
} from './MoneyEngine2070Icons';
import {
  fetchMoneyEngineCloudStatus,
  syncMoneyEngineToFirestore,
  type MoneyEngineCloudStatus,
  type MoneyEngineFirestoreBundle,
} from '../services/firestoreMoneyEngine';
import { connectFirebaseGooglePopup } from '../services/firestoreMotorExchange';
import { fetchSupabasePortalSnapshot, safeFetchJson } from '../lib/safeFetch';
import { buildMoneyEngineCloudFallback } from '../lib/portalFallbacks';

export type MoneyEngineTab =
  | 'mission'
  | 'revenue'
  | 'opportunities'
  | 'matching'
  | 'quotations'
  | 'workers';

interface MoneyEngine2070PortalProps {
  language: LanguageCode;
  user: MarketplaceUser | null;
  authToken?: string | null;
  initialTab?: MoneyEngineTab;
  onOpenAuth?: () => void;
  onNotify: (msg: string, tone?: 'ok' | 'err') => void;
}

interface MissionStep {
  step: number;
  title: string;
  done: boolean;
  metric: string;
}

interface SectorInfo {
  slug: string;
  name: string;
  nameAm?: string;
  defaultCommissionPct: number;
}

interface WorkerInfo {
  key: string;
  name: string;
  responsibility: string;
  aiRole: string;
}

interface RevenueModelInfo {
  key: string;
  name: string;
  feeLabel: string;
  whoPays: string;
  conditions: string;
  confirmed: boolean;
}

interface OverviewPayload {
  metrics: {
    opportunitiesDiscovered: number;
    opportunitiesVerified: number;
    activeBuyerLeads: number;
    activeSupplierLeads: number;
    successfulMatches: number;
    quotationsSent: number;
    pendingTransactions: number;
    confirmedSales: number;
    estimatedPotentialEtb: number;
    confirmedCommissionsEtb: number;
    moneyReceivedEtb: number;
    operatingExpensesEtb: number;
    netProfitEtb: number;
  };
  health: {
    schedulerEnabled: boolean;
    intervalMinutes: number;
    lastSuccessfulRun: string;
    nextScheduledRun: string;
    tasksCompleted: number;
    tasksFailed: number;
    pendingApprovals: number;
    aiConfigured: boolean;
    aiTodaySpentUsd: number;
    aiDailyBudgetUsd: number;
    statusLabel: string;
  };
  sectors: SectorInfo[];
  workers: WorkerInfo[];
  revenueModels: RevenueModelInfo[];
  mission001: {
    title: string;
    completedCount: number;
    totalSteps: number;
    progressPct: number;
    achieved: boolean;
    steps: MissionStep[];
  };
}

interface DashboardPayload extends OverviewPayload {
  dailyActions: {
    topOpportunities: Array<Record<string, unknown>>;
    suppliersToContact: Array<Record<string, unknown>>;
    buyersToFollowUp: Array<Record<string, unknown>>;
    needsVerification: Array<Record<string, unknown>>;
    pendingApprovalsTransactions: Array<Record<string, unknown>>;
    collectedRevenue: Array<Record<string, unknown>>;
  };
  opportunities: Array<Record<string, unknown>>;
  buyers: Array<Record<string, unknown>>;
  suppliers: Array<Record<string, unknown>>;
  matches: Array<Record<string, unknown>>;
  quotations: Array<Record<string, unknown>>;
  transactions: Array<Record<string, unknown>>;
  commissions: Array<Record<string, unknown>>;
  expenses: Array<Record<string, unknown>>;
  tasks: Array<Record<string, unknown>>;
  workerLogs: Array<Record<string, unknown>>;
  settings: Array<{ setting_key: string; setting_value: string; updated_at: string }>;
  firestoreSyncBundle: MoneyEngineFirestoreBundle;
}

const fmtEtb = (v: unknown) => `${Math.round(Number(v || 0)).toLocaleString()} ETB`;

export function MoneyEngine2070Portal({
  language,
  user,
  authToken,
  initialTab = 'mission',
  onOpenAuth,
  onNotify,
}: MoneyEngine2070PortalProps) {
  const isAm = language === 'am';
  const isAdmin = user?.role === 'admin' && Boolean(authToken);

  const [activeTab, setActiveTab] = useState<MoneyEngineTab>(initialTab);
  const [overview, setOverview] = useState<OverviewPayload | null>(null);
  const [publicOpps, setPublicOpps] = useState<Array<Record<string, unknown>>>([]);
  const [dashboard, setDashboard] = useState<DashboardPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyAction, setBusyAction] = useState<string | null>(null);

  // Filters
  const [sectorFilter, setSectorFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  // Modals / Drawers
  const [calcOpen, setCalcOpen] = useState(false);
  const [calcInput, setCalcInput] = useState({
    quantity: '10',
    costUnitEtb: '1000',
    transportEtb: '300',
    otherExpensesEtb: '0',
    sellUnitEtb: '1350',
    commissionPct: '7',
  });
  const [calcResult, setCalcResult] = useState<{
    totalCostEtb: number;
    totalRevenueEtb: number;
    grossProfitEtb: number;
    marginPct: number;
    brokerCommissionEtb: number;
  } | null>(null);

  const [marketingDraft, setMarketingDraft] = useState<{
    opportunityUid: string;
    draftEn: string;
    draftAm: string;
  } | null>(null);

  const [verifyTxTarget, setVerifyTxTarget] = useState<Record<string, unknown> | null>(null);
  const [verifyRef, setVerifyRef] = useState('');
  const [verifyAmount, setVerifyAmount] = useState('');

  const [printQuote, setPrintQuote] = useState<Record<string, unknown> | null>(null);

  // Admin inline forms
  const [newOpp, setNewOpp] = useState({
    sectorSlug: 'motorcycles-spare-parts',
    title: '',
    customerNeed: '',
    demandSource: '',
    potentialSupplier: '',
    supplierContact: '',
    marketPriceEtb: '',
    sellingPriceEtb: '',
    commissionRatePct: '7',
    revenueModelKey: 'referral_commission',
  });

  const [newBuyer, setNewBuyer] = useState({
    sectorSlug: 'motorcycles-spare-parts',
    buyerName: '',
    contactPhone: '',
    contactEmail: '',
    city: 'Arba Minch',
    requirement: '',
    budgetEtb: '',
    consentGranted: true,
  });

  const [newSupplier, setNewSupplier] = useState({
    sectorSlug: 'motorcycles-spare-parts',
    supplierName: '',
    contactPhone: '',
    contactEmail: '',
    city: 'Addis Ababa',
    productsSummary: '',
    unitPriceEtb: '',
    deliveryCapability: '',
    verified: false,
  });

  const [newQuote, setNewQuote] = useState({
    buyerName: '',
    supplierName: '',
    itemSummary: '',
    quantity: '1',
    costUnitEtb: '',
    sellUnitEtb: '',
    revenueModelKey: 'referral_commission',
    termsNote: 'Price valid 7 days. Delivery & payment confirmed via verified Telebirr/CBE reference.',
  });

  const [newTx, setNewTx] = useState({
    buyerName: '',
    description: '',
    grossAmountEtb: '',
    commissionAmountEtb: '',
    revenueModelKey: 'referral_commission',
    paymentMethod: 'telebirr_manual',
    paymentReference: '',
  });

  const [newExpense, setNewExpense] = useState({
    category: 'operations',
    description: '',
    amountEtb: '',
    paidTo: '',
    referenceNote: '',
  });

  const [enqueueWorkerKey, setEnqueueWorkerKey] = useState('opportunity_scout');
  const [enqueueTaskType, setEnqueueTaskType] = useState('discover_opportunities');
  const [settingsForm, setSettingsForm] = useState({
    schedulerEnabled: true,
    intervalMinutes: '15',
    maxTasksPerRun: '5',
    dailyAiBudgetUsd: '1.00',
  });

  // Firestore Cloud Mirror
  const [cloudStatus, setCloudStatus] = useState<MoneyEngineCloudStatus | null>(null);
  const [syncingCloud, setSyncingCloud] = useState(false);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  const [cloudMode, setCloudMode] = useState(false);

  const adminFetch = useCallback(
    async (path: string, init?: RequestInit) => {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
        ...(init?.headers as Record<string, string> | undefined),
      };
      const res = await safeFetchJson<Record<string, unknown>>(path, { ...init, headers, cache: 'no-store' });
      if (!res.ok) {
        if (res.isMissingEndpoint) {
          throw new Error('Server worker API offline on static cloud mode (coming soon).');
        }
        throw new Error(String(res.error || `Request failed (${res.status})`));
      }
      return res.data || {};
    },
    [authToken],
  );

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [ovRes, opRes] = await Promise.all([
        safeFetchJson<OverviewPayload>('/api/money-engine/overview', { cache: 'no-store' }),
        safeFetchJson<{ items: Array<Record<string, unknown>> }>(
          `/api/money-engine/opportunities?sector=${encodeURIComponent(sectorFilter)}&status=${encodeURIComponent(statusFilter)}`,
          { cache: 'no-store' },
        ),
      ]);
      if (ovRes.ok && ovRes.data) {
        setCloudMode(false);
        setOverview(ovRes.data);
        if (opRes.ok && opRes.data) {
          setPublicOpps(opRes.data.items || []);
        }
        if (isAdmin && authToken) {
          const dashRes = await safeFetchJson<DashboardPayload>('/api/money-engine/dashboard', {
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${authToken}`,
            },
            cache: 'no-store',
          });
          if (dashRes.ok && dashRes.data) {
            const dash = dashRes.data;
            setDashboard(dash);
            const sMap = new Map(dash.settings.map((s) => [s.setting_key, s.setting_value]));
            setSettingsForm({
              schedulerEnabled: sMap.get('scheduler_enabled') !== '0',
              intervalMinutes: sMap.get('scheduler_interval_minutes') || '15',
              maxTasksPerRun: sMap.get('max_tasks_per_run') || '5',
              dailyAiBudgetUsd: sMap.get('daily_ai_budget_usd') || '1.00',
            });
          }
        } else {
          setDashboard(null);
        }
        return;
      }

      // Static host / cloud fallback backed by live Supabase counts
      const snapshot = await fetchSupabasePortalSnapshot();
      const cloud = buildMoneyEngineCloudFallback(snapshot);
      setCloudMode(true);
      setOverview(cloud);
      setDashboard(null);
      setPublicOpps(
        snapshot.recentListings.slice(0, 12).map((row) => ({
          opportunity_uid: row.id,
          sector_slug: row.category_slug,
          title: row.title,
          customer_need: `${row.city || 'Ethiopia'} · ${row.condition || 'Available'}`,
          potential_supplier: row.seller_name || 'Verified Marketplace Listing',
          selling_price_etb: Number(row.price_etb || 0),
          commission_rate_pct: 5,
          verification_status: 'verified',
        })),
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to load Money Engine data.', 'err');
    } finally {
      setLoading(false);
    }
  }, [authToken, isAdmin, onNotify, sectorFilter, statusFilter]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  useEffect(() => {
    if (!isAdmin) return;
    void fetchMoneyEngineCloudStatus().then(setCloudStatus).catch(() => {});
  }, [isAdmin]);

  const dataSource = dashboard || overview;

  const ensureAdminAction = (): boolean => {
    if (!isAdmin) {
      onNotify('Sign in as FINDIT Admin to run this action.', 'err');
      onOpenAuth?.();
      return false;
    }
    return true;
  };

  const handleDiscover = async () => {
    if (!ensureAdminAction()) return;
    setBusyAction('discover');
    try {
      const res = (await adminFetch('/api/money-engine/actions/discover', {
        method: 'POST',
      })) as { opportunitiesAdded: number; buyersAdded: number; suppliersAdded: number };
      onNotify(
        `Scanned live DB: +${res.opportunitiesAdded} opportunities, +${res.buyersAdded} buyers, +${res.suppliersAdded} suppliers.`,
        'ok',
      );
      await loadAll();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Discovery failed.', 'err');
    } finally {
      setBusyAction(null);
    }
  };

  const handleMatch = async () => {
    if (!ensureAdminAction()) return;
    setBusyAction('match');
    try {
      const res = (await adminFetch('/api/money-engine/actions/match', { method: 'POST' })) as {
        matchesCreated: number;
      };
      onNotify(`Generated ${res.matchesCreated} new buyer-supplier match proposal(s).`, 'ok');
      setActiveTab('matching');
      await loadAll();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Matching failed.', 'err');
    } finally {
      setBusyAction(null);
    }
  };

  const handlePrepareMarketing = async (opportunityUid?: string) => {
    if (!ensureAdminAction()) return;
    setBusyAction('marketing');
    try {
      const res = (await adminFetch('/api/money-engine/actions/prepare-marketing', {
        method: 'POST',
        body: JSON.stringify(opportunityUid ? { opportunityUid } : {}),
      })) as { opportunityUid: string; draftEn: string; draftAm: string };
      setMarketingDraft(res);
      onNotify('Prepared grounded EN/AM marketing draft (review before posting).', 'ok');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not prepare draft.', 'err');
    } finally {
      setBusyAction(null);
    }
  };

  const handleCalculateProfit = async (e: React.FormEvent) => {
    e.preventDefault();
    const qty = Math.max(1, Number(calcInput.quantity || 1));
    const costUnit = Math.max(0, Number(calcInput.costUnitEtb || 0));
    const transport = Math.max(0, Number(calcInput.transportEtb || 0));
    const otherExp = Math.max(0, Number(calcInput.otherExpensesEtb || 0));
    const sellUnit = Math.max(0, Number(calcInput.sellUnitEtb || 0));
    const commPct = Math.max(0, Math.min(50, Number(calcInput.commissionPct || 0)));

    if (isAdmin) {
      try {
        const res = await adminFetch('/api/money-engine/actions/calculate-profit', {
          method: 'POST',
          body: JSON.stringify({
            quantity: qty,
            costUnitEtb: costUnit,
            transportEtb: transport,
            otherExpensesEtb: otherExp,
            sellUnitEtb: sellUnit,
            commissionPct: commPct,
          }),
        });
        setCalcResult({
          totalCostEtb: Number(res.totalCostEtb || 0),
          totalRevenueEtb: Number(res.totalRevenueEtb || 0),
          grossProfitEtb: Number(res.grossProfitEtb || 0),
          marginPct: Number(res.marginPct || 0),
          brokerCommissionEtb: Number(res.brokerCommissionEtb || 0),
        });
        return;
      } catch {
        // fall through to exact deterministic client formula
      }
    }
    const totalCostEtb = Number((costUnit * qty + transport + otherExp).toFixed(2));
    const totalRevenueEtb = Number((sellUnit * qty).toFixed(2));
    const grossProfitEtb = Number((totalRevenueEtb - totalCostEtb).toFixed(2));
    const marginPct = totalRevenueEtb > 0 ? Number(((grossProfitEtb / totalRevenueEtb) * 100).toFixed(2)) : 0;
    const brokerCommissionEtb = Number(((totalRevenueEtb * commPct) / 100).toFixed(2));
    setCalcResult({ totalCostEtb, totalRevenueEtb, grossProfitEtb, marginPct, brokerCommissionEtb });
  };

  const handleCreateOpp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ensureAdminAction()) return;
    setBusyAction('create-opp');
    try {
      await adminFetch('/api/money-engine/opportunities', {
        method: 'POST',
        body: JSON.stringify({
          ...newOpp,
          marketPriceEtb: Number(newOpp.marketPriceEtb || 0),
          sellingPriceEtb: Number(newOpp.sellingPriceEtb || 0),
          commissionRatePct: Number(newOpp.commissionRatePct || 7),
        }),
      });
      setNewOpp({
        sectorSlug: 'motorcycles-spare-parts',
        title: '',
        customerNeed: '',
        demandSource: '',
        potentialSupplier: '',
        supplierContact: '',
        marketPriceEtb: '',
        sellingPriceEtb: '',
        commissionRatePct: '7',
        revenueModelKey: 'referral_commission',
      });
      onNotify('Opportunity recorded.', 'ok');
      await loadAll();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to create opportunity.', 'err');
    } finally {
      setBusyAction(null);
    }
  };

  const handleVerifyOpp = async (uid: string) => {
    if (!ensureAdminAction()) return;
    try {
      await adminFetch(`/api/money-engine/opportunities/${encodeURIComponent(uid)}/verify`, {
        method: 'POST',
      });
      onNotify('Opportunity marked verified by owner.', 'ok');
      await loadAll();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Verification failed.', 'err');
    }
  };

  const handleCreateBuyer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ensureAdminAction()) return;
    try {
      await adminFetch('/api/money-engine/buyers', {
        method: 'POST',
        body: JSON.stringify({ ...newBuyer, budgetEtb: Number(newBuyer.budgetEtb || 0) }),
      });
      setNewBuyer({ ...newBuyer, buyerName: '', contactPhone: '', contactEmail: '', requirement: '', budgetEtb: '' });
      onNotify('Buyer lead added.', 'ok');
      await loadAll();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to add buyer.', 'err');
    }
  };

  const handleCreateSupplier = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ensureAdminAction()) return;
    try {
      await adminFetch('/api/money-engine/suppliers', {
        method: 'POST',
        body: JSON.stringify({ ...newSupplier, unitPriceEtb: Number(newSupplier.unitPriceEtb || 0) }),
      });
      setNewSupplier({
        ...newSupplier,
        supplierName: '',
        contactPhone: '',
        contactEmail: '',
        productsSummary: '',
        unitPriceEtb: '',
        deliveryCapability: '',
        verified: false,
      });
      onNotify('Supplier record added.', 'ok');
      await loadAll();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to add supplier.', 'err');
    }
  };

  const handleApproveMatch = async (uid: string) => {
    if (!ensureAdminAction()) return;
    try {
      await adminFetch(`/api/money-engine/matches/${encodeURIComponent(uid)}/approve`, { method: 'POST' });
      onNotify('Match approved for owner-led introduction.', 'ok');
      await loadAll();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Approval failed.', 'err');
    }
  };

  const handleCreateQuote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ensureAdminAction()) return;
    try {
      await adminFetch('/api/money-engine/quotations', {
        method: 'POST',
        body: JSON.stringify({
          ...newQuote,
          quantity: Number(newQuote.quantity || 1),
          costUnitEtb: Number(newQuote.costUnitEtb || 0),
          sellUnitEtb: Number(newQuote.sellUnitEtb || 0),
        }),
      });
      setNewQuote({
        ...newQuote,
        buyerName: '',
        supplierName: '',
        itemSummary: '',
        quantity: '1',
        costUnitEtb: '',
        sellUnitEtb: '',
      });
      onNotify('Quotation drafted (pending owner approval).', 'ok');
      await loadAll();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to draft quotation.', 'err');
    }
  };

  const handleApproveQuote = async (uid: string) => {
    if (!ensureAdminAction()) return;
    try {
      await adminFetch(`/api/money-engine/quotations/${encodeURIComponent(uid)}/approve`, { method: 'POST' });
      onNotify('Quotation approved and ready to share.', 'ok');
      await loadAll();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Approval failed.', 'err');
    }
  };

  const handleCreateTx = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ensureAdminAction()) return;
    try {
      await adminFetch('/api/money-engine/transactions', {
        method: 'POST',
        body: JSON.stringify({
          ...newTx,
          grossAmountEtb: Number(newTx.grossAmountEtb || 0),
          commissionAmountEtb: Number(newTx.commissionAmountEtb || 0),
        }),
      });
      setNewTx({
        ...newTx,
        buyerName: '',
        description: '',
        grossAmountEtb: '',
        commissionAmountEtb: '',
        paymentReference: '',
      });
      onNotify('Pending transaction recorded. Verify payment proof before marking paid.', 'ok');
      await loadAll();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to record transaction.', 'err');
    }
  };

  const handleVerifyPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ensureAdminAction() || !verifyTxTarget) return;
    try {
      await adminFetch(
        `/api/money-engine/transactions/${encodeURIComponent(String(verifyTxTarget.tx_uid))}/verify-payment`,
        {
          method: 'POST',
          body: JSON.stringify({
            paymentReference: verifyRef.trim(),
            amountReceivedEtb: Number(verifyAmount || verifyTxTarget.gross_amount_etb || 0),
          }),
        },
      );
      setVerifyTxTarget(null);
      setVerifyRef('');
      setVerifyAmount('');
      onNotify('Payment verified and confirmed revenue updated.', 'ok');
      await loadAll();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Payment verification failed.', 'err');
    }
  };

  const handleCreateExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ensureAdminAction()) return;
    try {
      await adminFetch('/api/money-engine/expenses', {
        method: 'POST',
        body: JSON.stringify({ ...newExpense, amountEtb: Number(newExpense.amountEtb || 0) }),
      });
      setNewExpense({ category: 'operations', description: '', amountEtb: '', paidTo: '', referenceNote: '' });
      onNotify('Operating expense recorded.', 'ok');
      await loadAll();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to add expense.', 'err');
    }
  };

  const handleEnqueueTask = async () => {
    if (!ensureAdminAction()) return;
    setBusyAction('enqueue');
    try {
      await adminFetch('/api/money-engine/workers/enqueue', {
        method: 'POST',
        body: JSON.stringify({ workerKey: enqueueWorkerKey, taskType: enqueueTaskType, priority: 20 }),
      });
      onNotify(`Queued ${enqueueTaskType} for ${enqueueWorkerKey}.`, 'ok');
      await loadAll();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Enqueue failed.', 'err');
    } finally {
      setBusyAction(null);
    }
  };

  const handleProcessQueue = async () => {
    if (!ensureAdminAction()) return;
    setBusyAction('queue');
    try {
      const res = (await adminFetch('/api/money-engine/workers/process-queue', {
        method: 'POST',
      })) as { processed: number; completed: number; failed: number };
      onNotify(`Processed ${res.processed} queued task(s): ${res.completed} completed, ${res.failed} failed.`, 'ok');
      await loadAll();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Queue execution failed.', 'err');
    } finally {
      setBusyAction(null);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ensureAdminAction()) return;
    try {
      await adminFetch('/api/money-engine/settings', {
        method: 'PUT',
        body: JSON.stringify({
          schedulerEnabled: settingsForm.schedulerEnabled,
          intervalMinutes: Number(settingsForm.intervalMinutes || 15),
          maxTasksPerRun: Number(settingsForm.maxTasksPerRun || 5),
          dailyAiBudgetUsd: Number(settingsForm.dailyAiBudgetUsd || 1.0),
        }),
      });
      onNotify('Scheduler and AI budget settings updated.', 'ok');
      await loadAll();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to save settings.', 'err');
    }
  };

  const handleConnectGoogle = async () => {
    try {
      await connectFirebaseGooglePopup();
      const status = await fetchMoneyEngineCloudStatus();
      setCloudStatus(status);
      onNotify('Connected verified Google account for Firestore sync.', 'ok');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Google sign-in canceled or failed.', 'err');
    }
  };

  const handleSyncFirestore = async () => {
    if (!dashboard?.firestoreSyncBundle) {
      onNotify('Admin dashboard data required before syncing to Firestore.', 'err');
      return;
    }
    setSyncingCloud(true);
    try {
      const res = await syncMoneyEngineToFirestore(dashboard.firestoreSyncBundle);
      if (res.skippedReason) {
        onNotify(res.skippedReason, 'err');
      } else {
        onNotify(`Synced ${res.synced} document(s) across 11 Money Engine Firestore collections.`, 'ok');
      }
      const status = await fetchMoneyEngineCloudStatus();
      setCloudStatus(status);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Firestore sync failed.', 'err');
    } finally {
      setSyncingCloud(false);
    }
  };

  const tabs: Array<{ id: MoneyEngineTab; label: string; icon: typeof Radar }> = [
    { id: 'mission', label: isAm ? 'ተልዕኮ እና ራዳር' : 'Mission & Radar', icon: Radar },
    { id: 'revenue', label: isAm ? 'የእኔ ገቢ' : 'My Revenue', icon: Wallet },
    { id: 'opportunities', label: isAm ? 'ዕድሎች' : 'Opportunities', icon: Search },
    { id: 'matching', label: isAm ? 'ገዢና አቅራቢ' : 'Matching & Leads', icon: Handshake },
    { id: 'quotations', label: isAm ? 'ፕሮፎርማ' : 'Quotations', icon: FileText },
    { id: 'workers', label: isAm ? 'AI ሠራተኞች' : 'AI Workers & Sync', icon: Cpu },
  ];

  const displayedOpportunities = isAdmin && dashboard
    ? dashboard.opportunities.filter((o) => {
        const sOk = sectorFilter === 'all' || String(o.sector_slug) === sectorFilter;
        const stOk = statusFilter === 'all' || String(o.verification_status) === statusFilter;
        return sOk && stOk;
      })
    : publicOpps;

  const dailyActions = [
    {
      label: 'Discover Opportunities',
      sub: 'Scan live RFQs, inquiries & catalog',
      icon: Search,
      accent: 'border-[#D4AF37]/60 text-[#F2CA52] hover:bg-[#D4AF37]/15',
      onClick: handleDiscover,
    },
    {
      label: 'Find a Supplier',
      sub: 'Review or add verified supplier',
      icon: Users,
      accent: 'border-[#10B981]/50 text-[#34D399] hover:bg-[#10B981]/15',
      onClick: () => setActiveTab('matching'),
    },
    {
      label: 'Find a Buyer',
      sub: 'Capture real demand lead',
      icon: UserPlus,
      accent: 'border-[#38BDF8]/55 text-[#7DD3FC] hover:bg-[#38BDF8]/15',
      onClick: () => setActiveTab('matching'),
    },
    {
      label: 'Calculate Profit',
      sub: 'Landed cost, margin & fee',
      icon: Calculator,
      accent: 'border-[#D4AF37]/45 text-[#F7E39B] hover:bg-[#D4AF37]/10',
      onClick: () => setCalcOpen(true),
    },
    {
      label: 'Generate a Quotation',
      sub: 'Draft printable offer sheet',
      icon: FileText,
      accent: 'border-[#38BDF8]/45 text-[#BAE6FD] hover:bg-[#38BDF8]/10',
      onClick: () => setActiveTab('quotations'),
    },
    {
      label: 'Prepare Marketing',
      sub: 'Grounded EN/AM copy draft',
      icon: Megaphone,
      accent: 'border-[#10B981]/45 text-[#6EE7B7] hover:bg-[#10B981]/10',
      onClick: () => void handlePrepareMarketing(),
    },
    {
      label: 'Review Leads',
      sub: 'Approve matches & verify opps',
      icon: ClipboardCheck,
      accent: 'border-[#D4AF37]/45 text-[#E5C354] hover:bg-[#D4AF37]/10',
      onClick: () => setActiveTab('opportunities'),
    },
    {
      label: 'Record a Payment',
      sub: 'Verify Telebirr/CBE proof',
      icon: Receipt,
      accent: 'border-[#10B981]/60 text-[#10B981] hover:bg-[#10B981]/15',
      onClick: () => setActiveTab('revenue'),
    },
  ];

  const metrics = dataSource?.metrics;

  return (
    <div className="min-h-screen bg-[#05070A] text-[#F1F5F9]">
      {/* Hero Banner */}
      <div className="relative overflow-hidden border-b border-[#D4AF37]/25 bg-[#040608]">
        <img
          src={MONEY_ENGINE_IMAGES.hero}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-28 pointer-events-none"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-b from-[#040608]/80 via-[#05070A]/88 to-[#05070A] pointer-events-none"
        />

        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-10">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-8">
            <div className="space-y-4 max-w-2xl">
              <div className="flex items-center gap-3">
                <MoneyEngine2070Icon className="w-12 h-12 sm:w-14 sm:h-14 shrink-0" />
                <div>
                  <p className="font-mono text-[11px] font-bold tracking-[0.22em] text-[#38BDF8] uppercase">
                    FINDIT ETHIO · /money-engine
                  </p>
                  <h1 className="font-display text-2xl sm:text-4xl font-extrabold tracking-tight text-white">
                    FINDIT <span className="text-[#F2CA52]">MONEY ENGINE</span> 2070
                  </h1>
                </div>
              </div>
              <p className="text-sm sm:text-base text-[#CBD5E1] leading-relaxed">
                {isAm
                  ? 'ዕድሎችን ያግኙ። ሰዎችን ያገናኙ። ገቢ ያመንጩ። እያንዳንዱ መረጃ ከእውነተኛ የመረጃ ቋት የተገኘ ሲሆን ያለማረጋገጫ ገቢ አይመዘገብም።'
                  : 'Discover opportunities. Connect people. Generate revenue. Every number comes strictly from real database records — estimated potential is always separated from verified cash received.'}
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => void handleDiscover()}
                  disabled={busyAction === 'discover'}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#D4AF37] hover:bg-[#E5C354] text-[#05070A] font-extrabold text-xs sm:text-sm tracking-wide transition-colors cursor-pointer disabled:opacity-60"
                >
                  {busyAction === 'discover' ? (
                    <RefreshCw className="w-4 h-4 animate-spin" />
                  ) : (
                    <TrendingUp className="w-4 h-4" />
                  )}
                  <span>{isAm ? 'ገንዘብ ማግኘት ጀምር' : 'START FINDING MONEY'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('revenue')}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-[#38BDF8]/65 bg-[#0A131C]/90 hover:border-[#F2CA52] text-[#E6F4FF] font-bold text-xs sm:text-sm transition-colors cursor-pointer"
                >
                  <Wallet className="w-4 h-4 text-[#10B981]" />
                  <span>{isAm ? 'የእኔ ገቢ' : 'MY REVENUE'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => void loadAll()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-3 rounded-xl border border-white/15 bg-white/5 hover:border-[#D4AF37]/50 text-xs font-semibold text-[#CBD5E1] cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                  <span>Refresh</span>
                </button>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-center gap-5 shrink-0">
              <OpportunityRadarVisual
                active
                opportunitiesCount={metrics?.opportunitiesDiscovered ?? 0}
                buyersCount={metrics?.activeBuyerLeads ?? 0}
                suppliersCount={metrics?.activeSupplierLeads ?? 0}
              />
              <div className="w-full sm:w-52 space-y-3 border-t sm:border-t-0 sm:border-l border-white/10 pt-4 sm:pt-0 sm:pl-5 font-mono text-xs tabular-nums">
                <div>
                  <p className="text-[10px] uppercase tracking-wider text-[#94A3B8]">Money Actually Received</p>
                  <p className="text-xl font-extrabold text-[#10B981]">{fmtEtb(metrics?.moneyReceivedEtb)}</p>
                </div>
                <div>
                  <p className="text-[10px] uppercase tracking-wider text-[#94A3B8]">Confirmed Commissions</p>
                  <p className="text-base font-bold text-[#F2CA52]">{fmtEtb(metrics?.confirmedCommissionsEtb)}</p>
                </div>
                <div>
                  <p className="text-[10px] uppercase tracking-wider text-[#94A3B8]">Est. Pipeline Potential</p>
                  <p className="text-base font-bold text-[#38BDF8]">{fmtEtb(metrics?.estimatedPotentialEtb)}</p>
                </div>
              </div>
            </div>
          </div>

          {/* Navigation Tabs */}
          <nav className="mt-8 flex items-center gap-2 overflow-x-auto pb-1">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 border transition-all cursor-pointer ${
                    active
                      ? 'bg-[#D4AF37] text-[#05070A] border-[#F2CA52]'
                      : 'bg-[#0B1016]/85 text-[#CBD5E1] border-white/10 hover:border-[#D4AF37]/50 hover:text-white'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </nav>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-8">
        {/* Admin notice if viewing publicly */}
        {!isAdmin && (
          <div className="rounded-xl border border-[#38BDF8]/35 bg-[#08121A] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <Lock className="w-4 h-4 text-[#38BDF8] shrink-0 mt-0.5" />
              <p className="text-xs sm:text-sm text-[#CBD5E1]">
                Public read-only view (zero customer phone/email PII). Sign in as FINDIT Admin to add leads, approve
                matches, generate quotations, verify payments, run queued workers, and sync Firestore.
              </p>
            </div>
            {onOpenAuth && (
              <button
                type="button"
                onClick={onOpenAuth}
                className="px-4 py-2 rounded-lg bg-[#38BDF8] hover:bg-[#7DD3FC] text-[#05070A] text-xs font-extrabold whitespace-nowrap cursor-pointer"
              >
                Admin Sign In
              </button>
            )}
          </div>
        )}

        {/* Top Honest Metrics Strip */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
          {[
            { label: 'Opportunities Found', val: metrics?.opportunitiesDiscovered ?? 0, sub: `${metrics?.opportunitiesVerified ?? 0} verified`, color: 'text-[#F2CA52]' },
            { label: 'Active Buyers / Suppliers', val: `${metrics?.activeBuyerLeads ?? 0} / ${metrics?.activeSupplierLeads ?? 0}`, sub: `${metrics?.successfulMatches ?? 0} approved matches`, color: 'text-[#38BDF8]' },
            { label: 'Quotations / Pending Tx', val: `${metrics?.quotationsSent ?? 0} / ${metrics?.pendingTransactions ?? 0}`, sub: `${metrics?.confirmedSales ?? 0} verified sales`, color: 'text-[#CBD5E1]' },
            { label: 'Net Profit (Verified)', val: fmtEtb(metrics?.netProfitEtb), sub: `Expenses: ${fmtEtb(metrics?.operatingExpensesEtb)}`, color: 'text-[#10B981]' },
          ].map((k) => (
            <div key={k.label} className="rounded-xl border border-white/10 bg-[#0B0F15] p-4">
              <p className="text-[11px] font-medium text-[#94A3B8]">{k.label}</p>
              <p className={`mt-1 font-mono text-xl sm:text-2xl font-extrabold tabular-nums ${k.color}`}>{k.val}</p>
              <p className="mt-1 text-[11px] text-[#64748B] font-mono tabular-nums">{k.sub}</p>
            </div>
          ))}
        </div>

        {cloudMode && (
          <div className="mb-4 rounded-xl border border-emerald-500/35 bg-emerald-950/35 px-4 py-2.5 text-xs text-emerald-200">
            Cloud Read-Only Mode: Synced with live Supabase catalog &amp; profit calculator. Autonomous server actions coming soon.
          </div>
        )}

        {/* TAB 1: MISSION & RADAR */}
        {activeTab === 'mission' && (
          <div className="space-y-8">
            {/* MISSION 001 */}
            {dataSource?.mission001 && (
              <section className="rounded-2xl border border-[#D4AF37]/40 bg-gradient-to-br from-[#0B1016] to-[#07090D] p-5 sm:p-7">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-white/10">
                  <div>
                    <p className="font-mono text-[11px] font-bold tracking-[0.2em] text-[#10B981] uppercase">
                      {dataSource.mission001.achieved ? 'ACHIEVED · VERIFIED PAYMENT RECEIVED' : 'ACTIVE REVENUE MISSION'}
                    </p>
                    <h2 className="mt-1 font-display text-xl sm:text-2xl font-extrabold text-white">
                      {dataSource.mission001.title}
                    </h2>
                  </div>
                  <div className="text-left sm:text-right font-mono tabular-nums">
                    <p className="text-2xl font-extrabold text-[#F2CA52]">
                      {dataSource.mission001.completedCount} / {dataSource.mission001.totalSteps}
                    </p>
                    <p className="text-xs text-[#94A3B8]">{dataSource.mission001.progressPct}% complete</p>
                  </div>
                </div>
                <div className="w-full h-2 bg-white/10 rounded-full overflow-hidden my-5">
                  <div
                    className="h-full bg-gradient-to-r from-[#D4AF37] via-[#38BDF8] to-[#10B981] transition-all duration-500"
                    style={{ width: `${dataSource.mission001.progressPct}%` }}
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  {dataSource.mission001.steps.map((s) => (
                    <div
                      key={s.step}
                      className={`rounded-xl border p-3.5 ${
                        s.done
                          ? 'border-[#10B981]/50 bg-[#10B981]/10'
                          : 'border-white/10 bg-[#070A0F]'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="font-mono text-[10px] font-bold text-[#94A3B8]">STEP {s.step}</span>
                        <CheckCircle2
                          className={`w-4 h-4 ${s.done ? 'text-[#10B981]' : 'text-white/20'}`}
                        />
                      </div>
                      <p className="text-xs font-semibold text-white leading-snug">{s.title}</p>
                      <p className="mt-1.5 font-mono text-[11px] tabular-nums text-[#F2CA52]">{s.metric}</p>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Daily Money Action Center (All 8 Action Buttons) */}
            <section className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-lg sm:text-xl font-extrabold text-white">
                  Daily Money Action Center
                </h2>
                <span className="font-mono text-[11px] text-[#94A3B8]">
                  Human approval required before outreach or payment
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {dailyActions.map((act) => {
                  const Icon = act.icon;
                  return (
                    <button
                      key={act.label}
                      type="button"
                      onClick={act.onClick}
                      className={`text-left rounded-xl border bg-[#0A0E14] p-4 transition-colors cursor-pointer ${act.accent}`}
                    >
                      <Icon className="w-5 h-5 mb-2.5" />
                      <p className="text-sm font-bold text-white">{act.label}</p>
                      <p className="mt-0.5 text-xs text-[#94A3B8]">{act.sub}</p>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Prioritized Live Queues (Admin Only) */}
            {dashboard?.dailyActions && (
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                <div className="rounded-xl border border-white/10 bg-[#0B0F15] p-4 space-y-2.5">
                  <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-[#F2CA52]">
                    Top Opportunities
                  </h3>
                  {dashboard.dailyActions.topOpportunities.length === 0 ? (
                    <p className="text-xs text-[#64748B]">No opportunities recorded yet.</p>
                  ) : (
                    dashboard.dailyActions.topOpportunities.map((o) => (
                      <div key={String(o.opportunity_uid)} className="border-t border-white/10 pt-2 text-xs">
                        <p className="font-semibold text-white truncate">{String(o.title)}</p>
                        <p className="font-mono text-[11px] text-[#38BDF8] tabular-nums">
                          Est. {fmtEtb(o.estimated_margin_etb)} · {String(o.verification_status)}
                        </p>
                      </div>
                    ))
                  )}
                </div>
                <div className="rounded-xl border border-white/10 bg-[#0B0F15] p-4 space-y-2.5">
                  <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-[#38BDF8]">
                    Needs Verification
                  </h3>
                  {dashboard.dailyActions.needsVerification.length === 0 ? (
                    <p className="text-xs text-[#64748B]">All current opportunities verified.</p>
                  ) : (
                    dashboard.dailyActions.needsVerification.map((o) => (
                      <div key={String(o.opportunity_uid)} className="border-t border-white/10 pt-2 text-xs flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-semibold text-white truncate">{String(o.title)}</p>
                          <p className="text-[11px] text-[#94A3B8] truncate">{String(o.demand_source)}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => void handleVerifyOpp(String(o.opportunity_uid))}
                          className="text-[10px] font-mono font-bold text-[#10B981] hover:underline shrink-0 cursor-pointer"
                        >
                          Verify
                        </button>
                      </div>
                    ))
                  )}
                </div>
                <div className="rounded-xl border border-white/10 bg-[#0B0F15] p-4 space-y-2.5">
                  <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-[#10B981]">
                    Pending Tx Verification
                  </h3>
                  {dashboard.dailyActions.pendingApprovalsTransactions.length === 0 ? (
                    <p className="text-xs text-[#64748B]">No unverified transactions waiting.</p>
                  ) : (
                    dashboard.dailyActions.pendingApprovalsTransactions.map((tx) => (
                      <div key={String(tx.tx_uid)} className="border-t border-white/10 pt-2 text-xs">
                        <p className="font-semibold text-white truncate">{String(tx.buyer_name)}</p>
                        <p className="font-mono text-[11px] text-[#F2CA52] tabular-nums">
                          {fmtEtb(tx.gross_amount_etb)} · Ref: {String(tx.payment_reference || 'missing')}
                        </p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {/* 15 Sectors Grid */}
            <section className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-lg sm:text-xl font-extrabold text-white">
                  15 Active Discovery Sectors
                </h2>
                <span className="font-mono text-[11px] text-[#94A3B8]">
                  Click a sector to filter opportunities
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {(dataSource?.sectors || []).map((sec, idx) => (
                  <button
                    key={sec.slug}
                    type="button"
                    onClick={() => {
                      setSectorFilter(sec.slug);
                      setActiveTab('opportunities');
                    }}
                    className="text-left rounded-xl border border-white/10 bg-[#0A0E14] hover:border-[#D4AF37]/60 p-4 transition-colors cursor-pointer group"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[10px] text-[#38BDF8]">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <span className="font-mono text-[11px] text-[#F2CA52] tabular-nums">
                        {sec.defaultCommissionPct}% guide fee
                      </span>
                    </div>
                    <p className="mt-1.5 text-sm font-bold text-white group-hover:text-[#F2CA52] transition-colors flex items-center justify-between">
                      <span className="truncate">{isAm && sec.nameAm ? sec.nameAm : sec.name}</span>
                      <ArrowUpRight className="w-3.5 h-3.5 shrink-0 opacity-60" />
                    </p>
                  </button>
                ))}
              </div>
            </section>
          </div>
        )}

        {/* TAB 2: MY REVENUE */}
        {activeTab === 'revenue' && (
          <div className="space-y-8">
            <div className="rounded-2xl border border-[#10B981]/35 bg-[#08120E] p-5 sm:p-6">
              <p className="font-mono text-[11px] font-bold tracking-[0.18em] text-[#10B981] uppercase">
                STRICT ACCOUNTING SEPARATION · ZERO FABRICATED REVENUE
              </p>
              <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 font-mono tabular-nums">
                <div className="border-l-2 border-[#38BDF8] pl-3">
                  <p className="text-[10px] uppercase text-[#94A3B8]">Est. Pipeline Potential</p>
                  <p className="text-xl font-extrabold text-[#38BDF8]">{fmtEtb(metrics?.estimatedPotentialEtb)}</p>
                  <p className="text-[10px] text-[#64748B]">Not earned cash</p>
                </div>
                <div className="border-l-2 border-[#F2CA52] pl-3">
                  <p className="text-[10px] uppercase text-[#94A3B8]">Confirmed Commissions</p>
                  <p className="text-xl font-extrabold text-[#F2CA52]">{fmtEtb(metrics?.confirmedCommissionsEtb)}</p>
                  <p className="text-[10px] text-[#64748B]">Backed by verified Tx</p>
                </div>
                <div className="border-l-2 border-[#10B981] pl-3">
                  <p className="text-[10px] uppercase text-[#94A3B8]">Money Actually Received</p>
                  <p className="text-xl font-extrabold text-[#10B981]">{fmtEtb(metrics?.moneyReceivedEtb)}</p>
                  <p className="text-[10px] text-[#64748B]">Verified Telebirr/CBE</p>
                </div>
                <div className="border-l-2 border-rose-400 pl-3">
                  <p className="text-[10px] uppercase text-[#94A3B8]">Operating Expenses</p>
                  <p className="text-xl font-extrabold text-rose-300">{fmtEtb(metrics?.operatingExpensesEtb)}</p>
                  <p className="text-[10px] text-[#64748B]">Recorded outlays</p>
                </div>
                <div className="border-l-2 border-white pl-3">
                  <p className="text-[10px] uppercase text-[#94A3B8]">Net Profit</p>
                  <p className="text-xl font-extrabold text-white">{fmtEtb(metrics?.netProfitEtb)}</p>
                  <p className="text-[10px] text-[#64748B]">Received − Expenses</p>
                </div>
              </div>
            </div>

            {/* 9 Transparent Revenue Models */}
            <section className="rounded-2xl border border-white/10 bg-[#0B0F15] p-5 overflow-x-auto">
              <h2 className="font-display text-lg font-extrabold text-white mb-4">
                9 Transparent Revenue Models
              </h2>
              <table className="w-full text-left text-xs min-w-[680px]">
                <thead className="border-b border-white/10 font-mono text-[10px] uppercase text-[#94A3B8]">
                  <tr>
                    <th className="py-2 pr-3">Model</th>
                    <th className="py-2 pr-3">Fee</th>
                    <th className="py-2 pr-3">Who Pays</th>
                    <th className="py-2 pr-3">Conditions</th>
                    <th className="py-2">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {(dataSource?.revenueModels || []).map((m) => (
                    <tr key={m.key}>
                      <td className="py-2.5 pr-3 font-semibold text-white">{m.name}</td>
                      <td className="py-2.5 pr-3 font-mono text-[#F2CA52] tabular-nums">{m.feeLabel}</td>
                      <td className="py-2.5 pr-3 text-[#CBD5E1]">{m.whoPays}</td>
                      <td className="py-2.5 pr-3 text-[#94A3B8]">{m.conditions}</td>
                      <td className="py-2.5 font-mono text-[11px]">
                        <span className={m.confirmed ? 'text-[#10B981]' : 'text-amber-300'}>
                          {m.confirmed ? 'Confirmed' : 'Pending confirmation'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>

            {/* Transactions & Expenses (Admin) */}
            {isAdmin && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <section className="rounded-2xl border border-white/10 bg-[#0B0F15] p-5 space-y-4">
                  <h3 className="font-display text-base font-extrabold text-white flex items-center gap-2">
                    <DollarSign className="w-4 h-4 text-[#10B981]" />
                    Record Transaction (Starts Pending)
                  </h3>
                  <form onSubmit={handleCreateTx} className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <input
                      required
                      placeholder="Buyer name"
                      value={newTx.buyerName}
                      onChange={(e) => setNewTx({ ...newTx, buyerName: e.target.value })}
                      className="rounded-lg bg-[#05070A] border border-white/15 px-3 py-2 text-white"
                    />
                    <input
                      required
                      placeholder="Deal description"
                      value={newTx.description}
                      onChange={(e) => setNewTx({ ...newTx, description: e.target.value })}
                      className="rounded-lg bg-[#05070A] border border-white/15 px-3 py-2 text-white"
                    />
                    <input
                      required
                      type="number"
                      min="1"
                      placeholder="Gross ETB"
                      value={newTx.grossAmountEtb}
                      onChange={(e) => setNewTx({ ...newTx, grossAmountEtb: e.target.value })}
                      className="rounded-lg bg-[#05070A] border border-white/15 px-3 py-2 text-white font-mono"
                    />
                    <input
                      type="number"
                      min="0"
                      placeholder="Commission ETB"
                      value={newTx.commissionAmountEtb}
                      onChange={(e) => setNewTx({ ...newTx, commissionAmountEtb: e.target.value })}
                      className="rounded-lg bg-[#05070A] border border-white/15 px-3 py-2 text-white font-mono"
                    />
                    <select
                      value={newTx.revenueModelKey}
                      onChange={(e) => setNewTx({ ...newTx, revenueModelKey: e.target.value })}
                      className="rounded-lg bg-[#05070A] border border-white/15 px-3 py-2 text-white"
                    >
                      {(dataSource?.revenueModels || []).map((m) => (
                        <option key={m.key} value={m.key}>{m.name}</option>
                      ))}
                    </select>
                    <input
                      placeholder="Telebirr/CBE Ref (optional now)"
                      value={newTx.paymentReference}
                      onChange={(e) => setNewTx({ ...newTx, paymentReference: e.target.value })}
                      className="rounded-lg bg-[#05070A] border border-white/15 px-3 py-2 text-white font-mono"
                    />
                    <button
                      type="submit"
                      className="sm:col-span-2 py-2.5 rounded-lg bg-[#D4AF37] hover:bg-[#E5C354] text-[#05070A] font-extrabold cursor-pointer"
                    >
                      Record Pending Transaction
                    </button>
                  </form>

                  <div className="space-y-2 pt-2 border-t border-white/10">
                    {(dashboard?.transactions || []).length === 0 ? (
                      <p className="text-xs text-[#64748B]">No transactions recorded yet.</p>
                    ) : (
                      (dashboard?.transactions || []).map((tx) => (
                        <div key={String(tx.tx_uid)} className="rounded-lg border border-white/10 bg-[#05070A] p-3 flex items-center justify-between gap-3 text-xs">
                          <div className="min-w-0">
                            <p className="font-bold text-white truncate">{String(tx.buyer_name)}</p>
                            <p className="text-[#94A3B8] truncate">{String(tx.description)}</p>
                            <p className="font-mono text-[11px] tabular-nums mt-0.5 text-[#F2CA52]">
                              Gross {fmtEtb(tx.gross_amount_etb)} · Received {fmtEtb(tx.amount_received_etb)} · {String(tx.verification_status)}
                            </p>
                          </div>
                          {String(tx.verification_status) !== 'verified' ? (
                            <button
                              type="button"
                              onClick={() => {
                                setVerifyTxTarget(tx);
                                setVerifyRef(String(tx.payment_reference || ''));
                                setVerifyAmount(String(tx.gross_amount_etb || ''));
                              }}
                              className="px-3 py-1.5 rounded-lg bg-[#10B981] text-[#05070A] font-extrabold text-[11px] shrink-0 cursor-pointer"
                            >
                              Verify Payment
                            </button>
                          ) : (
                            <span className="font-mono text-[11px] text-[#10B981] shrink-0">Verified</span>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                </section>

                <section className="rounded-2xl border border-white/10 bg-[#0B0F15] p-5 space-y-4">
                  <h3 className="font-display text-base font-extrabold text-white flex items-center gap-2">
                    <Receipt className="w-4 h-4 text-rose-300" />
                    Operating Expenses
                  </h3>
                  <form onSubmit={handleCreateExpense} className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <select
                      value={newExpense.category}
                      onChange={(e) => setNewExpense({ ...newExpense, category: e.target.value })}
                      className="rounded-lg bg-[#05070A] border border-white/15 px-3 py-2 text-white"
                    >
                      <option value="operations">Operations</option>
                      <option value="transport">Transport & Delivery</option>
                      <option value="marketing">Marketing & Airtime</option>
                      <option value="software">Hosting & AI API</option>
                    </select>
                    <input
                      required
                      type="number"
                      min="1"
                      placeholder="Amount ETB"
                      value={newExpense.amountEtb}
                      onChange={(e) => setNewExpense({ ...newExpense, amountEtb: e.target.value })}
                      className="rounded-lg bg-[#05070A] border border-white/15 px-3 py-2 text-white font-mono"
                    />
                    <input
                      required
                      placeholder="Expense description"
                      value={newExpense.description}
                      onChange={(e) => setNewExpense({ ...newExpense, description: e.target.value })}
                      className="sm:col-span-2 rounded-lg bg-[#05070A] border border-white/15 px-3 py-2 text-white"
                    />
                    <button
                      type="submit"
                      className="sm:col-span-2 py-2.5 rounded-lg border border-rose-400/50 bg-rose-950/50 hover:bg-rose-900/60 text-rose-200 font-bold cursor-pointer"
                    >
                      Record Expense
                    </button>
                  </form>

                  <div className="space-y-2 pt-2 border-t border-white/10">
                    {(dashboard?.expenses || []).length === 0 ? (
                      <p className="text-xs text-[#64748B]">No expenses recorded yet.</p>
                    ) : (
                      (dashboard?.expenses || []).map((ex) => (
                        <div key={String(ex.expense_uid)} className="flex items-center justify-between gap-2 text-xs border-b border-white/5 pb-2">
                          <div className="min-w-0">
                            <p className="font-semibold text-white truncate">{String(ex.description)}</p>
                            <p className="text-[11px] text-[#64748B]">{String(ex.category)}</p>
                          </div>
                          <span className="font-mono text-rose-300 tabular-nums shrink-0">{fmtEtb(ex.amount_etb)}</span>
                        </div>
                      ))
                    )}
                  </div>
                </section>
              </div>
            )}
          </div>
        )}

        {/* TAB 3: OPPORTUNITIES */}
        {activeTab === 'opportunities' && (
          <div className="space-y-6">
            {/* Filters */}
            <div className="flex flex-wrap items-center gap-3">
              <select
                value={sectorFilter}
                onChange={(e) => setSectorFilter(e.target.value)}
                className="rounded-xl bg-[#0B0F15] border border-white/15 px-3.5 py-2 text-xs text-white"
              >
                <option value="all">All 15 Sectors</option>
                {(dataSource?.sectors || []).map((s) => (
                  <option key={s.slug} value={s.slug}>{s.name}</option>
                ))}
              </select>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="rounded-xl bg-[#0B0F15] border border-white/15 px-3.5 py-2 text-xs text-white"
              >
                <option value="all">All Verification States</option>
                <option value="verified">Verified</option>
                <option value="needs_verification">Needs Verification</option>
              </select>
              <button
                type="button"
                onClick={() => void handleDiscover()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#D4AF37] text-[#05070A] font-extrabold text-xs cursor-pointer"
              >
                <Search className="w-3.5 h-3.5" />
                Run Real DB Scan
              </button>
            </div>

            {/* Admin Create Manual Opportunity */}
            {isAdmin && (
              <form
                onSubmit={handleCreateOpp}
                className="rounded-2xl border border-white/10 bg-[#0B0F15] p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs"
              >
                <p className="sm:col-span-2 lg:col-span-4 font-display text-sm font-extrabold text-[#F2CA52] flex items-center gap-1.5">
                  <Plus className="w-4 h-4" />
                  Add Verified Opportunity Manually
                </p>
                <select
                  value={newOpp.sectorSlug}
                  onChange={(e) => setNewOpp({ ...newOpp, sectorSlug: e.target.value })}
                  className="rounded-lg bg-[#05070A] border border-white/15 px-3 py-2 text-white"
                >
                  {(dataSource?.sectors || []).map((s) => (
                    <option key={s.slug} value={s.slug}>{s.name}</option>
                  ))}
                </select>
                <input
                  required
                  placeholder="Opportunity title"
                  value={newOpp.title}
                  onChange={(e) => setNewOpp({ ...newOpp, title: e.target.value })}
                  className="rounded-lg bg-[#05070A] border border-white/15 px-3 py-2 text-white"
                />
                <input
                  required
                  placeholder="What customer needs"
                  value={newOpp.customerNeed}
                  onChange={(e) => setNewOpp({ ...newOpp, customerNeed: e.target.value })}
                  className="rounded-lg bg-[#05070A] border border-white/15 px-3 py-2 text-white"
                />
                <input
                  placeholder="Demand source"
                  value={newOpp.demandSource}
                  onChange={(e) => setNewOpp({ ...newOpp, demandSource: e.target.value })}
                  className="rounded-lg bg-[#05070A] border border-white/15 px-3 py-2 text-white"
                />
                <input
                  placeholder="Potential supplier"
                  value={newOpp.potentialSupplier}
                  onChange={(e) => setNewOpp({ ...newOpp, potentialSupplier: e.target.value })}
                  className="rounded-lg bg-[#05070A] border border-white/15 px-3 py-2 text-white"
                />
                <input
                  type="number"
                  min="0"
                  placeholder="Market/cost price ETB"
                  value={newOpp.marketPriceEtb}
                  onChange={(e) => setNewOpp({ ...newOpp, marketPriceEtb: e.target.value })}
                  className="rounded-lg bg-[#05070A] border border-white/15 px-3 py-2 text-white font-mono"
                />
                <input
                  type="number"
                  min="0"
                  placeholder="Selling price ETB"
                  value={newOpp.sellingPriceEtb}
                  onChange={(e) => setNewOpp({ ...newOpp, sellingPriceEtb: e.target.value })}
                  className="rounded-lg bg-[#05070A] border border-white/15 px-3 py-2 text-white font-mono"
                />
                <button
                  type="submit"
                  disabled={busyAction === 'create-opp'}
                  className="rounded-lg bg-[#38BDF8] hover:bg-[#7DD3FC] text-[#05070A] font-extrabold px-4 py-2 cursor-pointer"
                >
                  Save Opportunity
                </button>
              </form>
            )}

            {/* Opportunities List */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {displayedOpportunities.length === 0 ? (
                <div className="md:col-span-2 rounded-xl border border-white/10 bg-[#0B0F15] p-8 text-center text-sm text-[#94A3B8]">
                  No opportunities match this filter yet.
                </div>
              ) : (
                displayedOpportunities.map((o) => (
                  <div
                    key={String(o.opportunity_uid)}
                    className="rounded-xl border border-white/10 bg-[#0B0F15] p-4 flex flex-col justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 font-mono text-[10px]">
                        <span className="text-[#38BDF8] uppercase">{String(o.sector_slug)}</span>
                        <span className={String(o.verification_status) === 'verified' ? 'text-[#10B981]' : 'text-amber-300'}>
                          {String(o.verification_status)}
                        </span>
                      </div>
                      <h3 className="mt-1.5 text-sm font-bold text-white">{String(o.title)}</h3>
                      <p className="mt-1 text-xs text-[#94A3B8]">{String(o.customer_need)}</p>
                      <p className="mt-2 font-mono text-[11px] text-[#CBD5E1] tabular-nums">
                        Source: {String(o.demand_source)}
                      </p>
                    </div>
                    <div className="pt-3 border-t border-white/10 flex flex-wrap items-center justify-between gap-2">
                      <div className="font-mono text-xs tabular-nums">
                        <span className="text-[#94A3B8]">Sell {fmtEtb(o.selling_price_etb)} · </span>
                        <span className="text-[#F2CA52] font-bold">Est. Margin {fmtEtb(o.estimated_margin_etb)}</span>
                      </div>
                      {isAdmin && (
                        <div className="flex items-center gap-2">
                          {String(o.verification_status) !== 'verified' && (
                            <button
                              type="button"
                              onClick={() => void handleVerifyOpp(String(o.opportunity_uid))}
                              className="px-2.5 py-1 rounded-md bg-[#10B981]/20 border border-[#10B981]/50 text-[#34D399] text-[11px] font-bold cursor-pointer"
                            >
                              Verify
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => void handlePrepareMarketing(String(o.opportunity_uid))}
                            className="px-2.5 py-1 rounded-md bg-[#38BDF8]/15 border border-[#38BDF8]/40 text-[#7DD3FC] text-[11px] font-bold cursor-pointer"
                          >
                            Marketing Draft
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* TAB 4: MATCHING & LEADS */}
        {activeTab === 'matching' && (
          <div className="space-y-6">
            {!isAdmin ? (
              <div className="rounded-xl border border-white/10 bg-[#0B0F15] p-8 text-center text-sm text-[#94A3B8]">
                Buyer and supplier contact records are private. Sign in as Admin to manage leads and approve matches.
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="font-display text-lg font-extrabold text-white">
                    Buyer & Supplier Matching Engine
                  </h2>
                  <button
                    type="button"
                    onClick={() => void handleMatch()}
                    disabled={busyAction === 'match'}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#D4AF37] text-[#05070A] font-extrabold text-xs cursor-pointer disabled:opacity-60"
                  >
                    <Handshake className="w-4 h-4" />
                    Run Matching Engine
                  </button>
                </div>

                {/* Add Buyer & Supplier Forms */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <form onSubmit={handleCreateBuyer} className="rounded-2xl border border-white/10 bg-[#0B0F15] p-5 space-y-3 text-xs">
                    <h3 className="font-display text-sm font-extrabold text-[#38BDF8]">Add Real Buyer Lead</h3>
                    <div className="grid grid-cols-2 gap-2.5">
                      <input required placeholder="Buyer / Company" value={newBuyer.buyerName} onChange={(e) => setNewBuyer({ ...newBuyer, buyerName: e.target.value })} className="rounded-lg bg-[#05070A] border border-white/15 px-3 py-2 text-white" />
                      <input placeholder="City" value={newBuyer.city} onChange={(e) => setNewBuyer({ ...newBuyer, city: e.target.value })} className="rounded-lg bg-[#05070A] border border-white/15 px-3 py-2 text-white" />
                      <input placeholder="Phone (optional)" value={newBuyer.contactPhone} onChange={(e) => setNewBuyer({ ...newBuyer, contactPhone: e.target.value })} className="rounded-lg bg-[#05070A] border border-white/15 px-3 py-2 text-white" />
                      <input type="number" min="0" placeholder="Budget ETB" value={newBuyer.budgetEtb} onChange={(e) => setNewBuyer({ ...newBuyer, budgetEtb: e.target.value })} className="rounded-lg bg-[#05070A] border border-white/15 px-3 py-2 text-white font-mono" />
                      <select value={newBuyer.sectorSlug} onChange={(e) => setNewBuyer({ ...newBuyer, sectorSlug: e.target.value })} className="col-span-2 rounded-lg bg-[#05070A] border border-white/15 px-3 py-2 text-white">
                        {(dataSource?.sectors || []).map((s) => (<option key={s.slug} value={s.slug}>{s.name}</option>))}
                      </select>
                      <input required placeholder="Requirement details" value={newBuyer.requirement} onChange={(e) => setNewBuyer({ ...newBuyer, requirement: e.target.value })} className="col-span-2 rounded-lg bg-[#05070A] border border-white/15 px-3 py-2 text-white" />
                    </div>
                    <button type="submit" className="w-full py-2 rounded-lg bg-[#38BDF8] text-[#05070A] font-extrabold cursor-pointer">
                      Add Buyer Lead
                    </button>
                  </form>

                  <form onSubmit={handleCreateSupplier} className="rounded-2xl border border-white/10 bg-[#0B0F15] p-5 space-y-3 text-xs">
                    <h3 className="font-display text-sm font-extrabold text-[#10B981]">Add Supplier</h3>
                    <div className="grid grid-cols-2 gap-2.5">
                      <input required placeholder="Supplier / Dealer" value={newSupplier.supplierName} onChange={(e) => setNewSupplier({ ...newSupplier, supplierName: e.target.value })} className="rounded-lg bg-[#05070A] border border-white/15 px-3 py-2 text-white" />
                      <input placeholder="City" value={newSupplier.city} onChange={(e) => setNewSupplier({ ...newSupplier, city: e.target.value })} className="rounded-lg bg-[#05070A] border border-white/15 px-3 py-2 text-white" />
                      <input placeholder="Phone (optional)" value={newSupplier.contactPhone} onChange={(e) => setNewSupplier({ ...newSupplier, contactPhone: e.target.value })} className="rounded-lg bg-[#05070A] border border-white/15 px-3 py-2 text-white" />
                      <input type="number" min="0" placeholder="Unit price ETB" value={newSupplier.unitPriceEtb} onChange={(e) => setNewSupplier({ ...newSupplier, unitPriceEtb: e.target.value })} className="rounded-lg bg-[#05070A] border border-white/15 px-3 py-2 text-white font-mono" />
                      <select value={newSupplier.sectorSlug} onChange={(e) => setNewSupplier({ ...newSupplier, sectorSlug: e.target.value })} className="col-span-2 rounded-lg bg-[#05070A] border border-white/15 px-3 py-2 text-white">
                        {(dataSource?.sectors || []).map((s) => (<option key={s.slug} value={s.slug}>{s.name}</option>))}
                      </select>
                      <input placeholder="Products & delivery capability" value={newSupplier.productsSummary} onChange={(e) => setNewSupplier({ ...newSupplier, productsSummary: e.target.value })} className="col-span-2 rounded-lg bg-[#05070A] border border-white/15 px-3 py-2 text-white" />
                    </div>
                    <label className="flex items-center gap-2 text-[#CBD5E1]">
                      <input type="checkbox" checked={newSupplier.verified} onChange={(e) => setNewSupplier({ ...newSupplier, verified: e.target.checked })} />
                      <span>Contact personally verified</span>
                    </label>
                    <button type="submit" className="w-full py-2 rounded-lg bg-[#10B981] text-[#05070A] font-extrabold cursor-pointer">
                      Add Supplier
                    </button>
                  </form>
                </div>

                {/* Match Proposals (Owner Approval Required) */}
                <section className="rounded-2xl border border-[#D4AF37]/30 bg-[#0B0F15] p-5 space-y-3">
                  <h3 className="font-display text-base font-extrabold text-[#F2CA52]">
                    Proposed Matches ({(dashboard?.matches || []).length}) — No Auto-Sending
                  </h3>
                  {(dashboard?.matches || []).length === 0 ? (
                    <p className="text-xs text-[#64748B]">No matches yet. Add a buyer and supplier in the same sector and click Run Matching Engine.</p>
                  ) : (
                    <div className="space-y-2.5">
                      {(dashboard?.matches || []).map((m) => (
                        <div key={String(m.match_uid)} className="rounded-xl border border-white/10 bg-[#05070A] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                          <div className="space-y-1 min-w-0">
                            <p className="font-bold text-white">
                              {String(m.buyer_name || m.buyer_uid)} ↔ {String(m.supplier_name || m.supplier_uid)}
                            </p>
                            <p className="font-mono text-[11px] text-[#38BDF8] tabular-nums">
                              Score {String(m.match_score)} · {String(m.sector_slug)} · {String(m.approval_status)}
                            </p>
                            {Boolean(m.suggested_intro_message) && (
                              <p className="text-[#94A3B8] italic truncate max-w-xl">
                                “{String(m.suggested_intro_message)}”
                              </p>
                            )}
                          </div>
                          {String(m.approval_status) !== 'approved' ? (
                            <button
                              type="button"
                              onClick={() => void handleApproveMatch(String(m.match_uid))}
                              className="px-3.5 py-2 rounded-lg bg-[#D4AF37] text-[#05070A] font-extrabold text-[11px] shrink-0 cursor-pointer"
                            >
                              Approve Match
                            </button>
                          ) : (
                            <span className="font-mono text-[11px] text-[#10B981] shrink-0">Approved</span>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </>
            )}
          </div>
        )}

        {/* TAB 5: QUOTATIONS */}
        {activeTab === 'quotations' && (
          <div className="space-y-6">
            {!isAdmin ? (
              <div className="rounded-xl border border-white/10 bg-[#0B0F15] p-8 text-center text-sm text-[#94A3B8]">
                Sign in as Admin to draft, approve, and print official quotations.
              </div>
            ) : (
              <>
                <form onSubmit={handleCreateQuote} className="rounded-2xl border border-white/10 bg-[#0B0F15] p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                  <p className="sm:col-span-2 lg:col-span-4 font-display text-sm font-extrabold text-[#F2CA52]">
                    Draft New Quotation (Pending Approval)
                  </p>
                  <input required placeholder="Buyer name" value={newQuote.buyerName} onChange={(e) => setNewQuote({ ...newQuote, buyerName: e.target.value })} className="rounded-lg bg-[#05070A] border border-white/15 px-3 py-2 text-white" />
                  <input placeholder="Supplier name" value={newQuote.supplierName} onChange={(e) => setNewQuote({ ...newQuote, supplierName: e.target.value })} className="rounded-lg bg-[#05070A] border border-white/15 px-3 py-2 text-white" />
                  <input required placeholder="Item / specification" value={newQuote.itemSummary} onChange={(e) => setNewQuote({ ...newQuote, itemSummary: e.target.value })} className="sm:col-span-2 rounded-lg bg-[#05070A] border border-white/15 px-3 py-2 text-white" />
                  <input required type="number" min="1" placeholder="Quantity" value={newQuote.quantity} onChange={(e) => setNewQuote({ ...newQuote, quantity: e.target.value })} className="rounded-lg bg-[#05070A] border border-white/15 px-3 py-2 text-white font-mono" />
                  <input type="number" min="0" placeholder="Unit cost ETB" value={newQuote.costUnitEtb} onChange={(e) => setNewQuote({ ...newQuote, costUnitEtb: e.target.value })} className="rounded-lg bg-[#05070A] border border-white/15 px-3 py-2 text-white font-mono" />
                  <input required type="number" min="1" placeholder="Unit sell ETB" value={newQuote.sellUnitEtb} onChange={(e) => setNewQuote({ ...newQuote, sellUnitEtb: e.target.value })} className="rounded-lg bg-[#05070A] border border-white/15 px-3 py-2 text-white font-mono" />
                  <button type="submit" className="rounded-lg bg-[#D4AF37] text-[#05070A] font-extrabold px-4 py-2 cursor-pointer">
                    Create Quotation
                  </button>
                </form>

                <div className="space-y-3">
                  {(dashboard?.quotations || []).length === 0 ? (
                    <p className="text-xs text-[#64748B]">No quotations drafted yet.</p>
                  ) : (
                    (dashboard?.quotations || []).map((q) => (
                      <div key={String(q.quotation_uid)} className="rounded-xl border border-white/10 bg-[#0B0F15] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                        <div>
                          <p className="font-bold text-white">
                            {String(q.buyer_name)} — {String(q.item_summary)}
                          </p>
                          <p className="font-mono text-[11px] text-[#F2CA52] tabular-nums mt-1">
                            Total {fmtEtb(q.total_sell_etb)} · Est. Fee {fmtEtb(q.commission_etb)} · Qty {String(q.quantity)} · {String(q.approval_status)}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          {String(q.approval_status) !== 'approved' && (
                            <button
                              type="button"
                              onClick={() => void handleApproveQuote(String(q.quotation_uid))}
                              className="px-3 py-1.5 rounded-lg bg-[#10B981] text-[#05070A] font-extrabold text-[11px] cursor-pointer"
                            >
                              Approve
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setPrintQuote(q)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-white/20 text-white text-[11px] font-bold cursor-pointer"
                          >
                            <Printer className="w-3.5 h-3.5" />
                            Print
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </>
            )}
          </div>
        )}

        {/* TAB 6: AI WORKERS & FIRESTORE SYNC */}
        {activeTab === 'workers' && (
          <div className="space-y-6">
            {/* Honest Scheduler & AI Health */}
            <section className="rounded-2xl border border-[#38BDF8]/35 bg-[#08121A] p-5 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <h2 className="font-display text-base font-extrabold text-white flex items-center gap-2">
                  <Activity className="w-4 h-4 text-[#38BDF8]" />
                  Shared Worker Queue Health
                </h2>
                <span className="font-mono text-[11px] text-amber-300">
                  {dataSource?.health.statusLabel}
                </span>
              </div>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 font-mono text-xs tabular-nums">
                <div className="rounded-lg bg-[#05070A] p-3 border border-white/10">
                  <p className="text-[10px] text-[#94A3B8]">Tasks Completed / Failed</p>
                  <p className="text-lg font-extrabold text-[#10B981]">
                    {dataSource?.health.tasksCompleted ?? 0} / <span className="text-rose-300">{dataSource?.health.tasksFailed ?? 0}</span>
                  </p>
                </div>
                <div className="rounded-lg bg-[#05070A] p-3 border border-white/10">
                  <p className="text-[10px] text-[#94A3B8]">AI Status & Usage</p>
                  <p className="text-sm font-bold text-[#F2CA52]">
                    {dataSource?.health.aiConfigured ? 'Key Configured' : 'No Key (Deterministic)'}
                  </p>
                  <p className="text-[10px] text-[#64748B]">
                    ${Number(dataSource?.health.aiTodaySpentUsd || 0).toFixed(3)} / ${Number(dataSource?.health.aiDailyBudgetUsd || 1).toFixed(2)} daily
                  </p>
                </div>
                <div className="rounded-lg bg-[#05070A] p-3 border border-white/10">
                  <p className="text-[10px] text-[#94A3B8]">Last Successful Run</p>
                  <p className="text-[11px] font-bold text-white truncate">
                    {dataSource?.health.lastSuccessfulRun || 'Not yet run'}
                  </p>
                </div>
                <div className="rounded-lg bg-[#05070A] p-3 border border-white/10">
                  <p className="text-[10px] text-[#94A3B8]">Next Scheduled Run</p>
                  <p className="text-[11px] font-bold text-[#38BDF8] truncate">
                    {dataSource?.health.nextScheduledRun || 'Scheduler idle'}
                  </p>
                </div>
              </div>
            </section>

            {/* 10 Specialized Workers */}
            <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              {(dataSource?.workers || []).map((w) => (
                <div key={w.key} className="rounded-xl border border-white/10 bg-[#0B0F15] p-3.5">
                  <p className="font-mono text-[10px] text-[#38BDF8] uppercase">{w.key}</p>
                  <p className="mt-1 text-xs font-bold text-white">{w.name}</p>
                  <p className="mt-1 text-[11px] text-[#94A3B8] leading-snug">{w.responsibility}</p>
                </div>
              ))}
            </section>

            {isAdmin && (
              <>
                {/* Queue Controls & Settings */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <section className="rounded-2xl border border-white/10 bg-[#0B0F15] p-5 space-y-3 text-xs">
                    <h3 className="font-display text-sm font-extrabold text-[#F2CA52]">
                      Shared Queue Controls
                    </h3>
                    <div className="grid grid-cols-2 gap-2.5">
                      <select
                        value={enqueueWorkerKey}
                        onChange={(e) => setEnqueueWorkerKey(e.target.value)}
                        className="rounded-lg bg-[#05070A] border border-white/15 px-3 py-2 text-white"
                      >
                        {(dataSource?.workers || []).map((w) => (
                          <option key={w.key} value={w.key}>{w.name}</option>
                        ))}
                      </select>
                      <select
                        value={enqueueTaskType}
                        onChange={(e) => setEnqueueTaskType(e.target.value)}
                        className="rounded-lg bg-[#05070A] border border-white/15 px-3 py-2 text-white"
                      >
                        <option value="discover_opportunities">discover_opportunities</option>
                        <option value="match_leads">match_leads</option>
                        <option value="audit_revenue">audit_revenue</option>
                        <option value="ai_brief">ai_brief</option>
                      </select>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => void handleEnqueueTask()}
                        disabled={busyAction === 'enqueue'}
                        className="px-4 py-2 rounded-lg border border-[#38BDF8]/60 text-[#7DD3FC] font-bold cursor-pointer"
                      >
                        Enqueue Task
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleProcessQueue()}
                        disabled={busyAction === 'queue'}
                        className="px-4 py-2 rounded-lg bg-[#D4AF37] text-[#05070A] font-extrabold cursor-pointer"
                      >
                        Process Queue Now
                      </button>
                    </div>
                  </section>

                  <form onSubmit={handleSaveSettings} className="rounded-2xl border border-white/10 bg-[#0B0F15] p-5 space-y-3 text-xs">
                    <h3 className="font-display text-sm font-extrabold text-[#10B981]">
                      Scheduler & AI Budget Settings
                    </h3>
                    <div className="grid grid-cols-3 gap-2">
                      <input type="number" min="5" max="180" value={settingsForm.intervalMinutes} onChange={(e) => setSettingsForm({ ...settingsForm, intervalMinutes: e.target.value })} placeholder="Interval min" className="rounded-lg bg-[#05070A] border border-white/15 px-3 py-2 text-white font-mono" />
                      <input type="number" min="1" max="20" value={settingsForm.maxTasksPerRun} onChange={(e) => setSettingsForm({ ...settingsForm, maxTasksPerRun: e.target.value })} placeholder="Max tasks" className="rounded-lg bg-[#05070A] border border-white/15 px-3 py-2 text-white font-mono" />
                      <input type="number" step="0.05" min="0.05" value={settingsForm.dailyAiBudgetUsd} onChange={(e) => setSettingsForm({ ...settingsForm, dailyAiBudgetUsd: e.target.value })} placeholder="AI $/day" className="rounded-lg bg-[#05070A] border border-white/15 px-3 py-2 text-white font-mono" />
                    </div>
                    <label className="flex items-center gap-2 text-[#CBD5E1]">
                      <input type="checkbox" checked={settingsForm.schedulerEnabled} onChange={(e) => setSettingsForm({ ...settingsForm, schedulerEnabled: e.target.checked })} />
                      <span>Enable interval scheduler while server is running</span>
                    </label>
                    <button type="submit" className="px-4 py-2 rounded-lg bg-[#10B981] text-[#05070A] font-extrabold cursor-pointer">
                      Save Settings
                    </button>
                  </form>
                </div>

                {/* Firestore Cloud Mirror */}
                <section className="rounded-2xl border border-[#D4AF37]/30 bg-[#0B0F15] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <h3 className="font-display text-sm font-extrabold text-white flex items-center gap-2">
                      <Cloud className="w-4 h-4 text-[#38BDF8]" />
                      Firestore Cloud Mirror (11 Admin-Only Collections)
                    </h3>
                    <p className="font-mono text-[11px] text-[#94A3B8] tabular-nums">
                      {cloudStatus?.emailVerified
                        ? `Opps ${cloudStatus.opportunitiesCount ?? 0} · Buyers ${cloudStatus.buyersCount ?? 0} · Suppliers ${cloudStatus.suppliersCount ?? 0} · Tx ${cloudStatus.transactionsCount ?? 0} · Comm ${cloudStatus.commissionsCount ?? 0}`
                        : cloudStatus?.error || 'Connect verified Google account to sync cloud backup.'}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {!cloudStatus?.emailVerified && (
                      <button
                        type="button"
                        onClick={() => void handleConnectGoogle()}
                        className="px-4 py-2 rounded-lg border border-[#38BDF8]/60 text-[#7DD3FC] text-xs font-bold cursor-pointer"
                      >
                        Connect Google
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void handleSyncFirestore()}
                      disabled={syncingCloud}
                      className="px-4 py-2 rounded-lg bg-[#D4AF37] text-[#05070A] text-xs font-extrabold cursor-pointer disabled:opacity-60"
                    >
                      {syncingCloud ? 'Syncing...' : 'Sync to Firestore'}
                    </button>
                  </div>
                </section>

                {/* Recent Worker Logs */}
                <section className="rounded-2xl border border-white/10 bg-[#0B0F15] p-5 overflow-x-auto">
                  <h3 className="font-display text-sm font-extrabold text-white mb-3">
                    Recent Execution Logs
                  </h3>
                  <table className="w-full text-left text-xs min-w-[640px]">
                    <thead className="border-b border-white/10 font-mono text-[10px] uppercase text-[#94A3B8]">
                      <tr>
                        <th className="py-2 pr-3">Worker</th>
                        <th className="py-2 pr-3">Action</th>
                        <th className="py-2 pr-3">Status</th>
                        <th className="py-2 pr-3">Message</th>
                        <th className="py-2">Time</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                      {(dashboard?.workerLogs || []).slice(0, 20).map((l) => (
                        <tr key={String(l.log_uid)}>
                          <td className="py-2 pr-3 font-mono text-[#38BDF8]">{String(l.worker_key)}</td>
                          <td className="py-2 pr-3 text-white">{String(l.action)}</td>
                          <td className="py-2 pr-3 font-mono text-[#F2CA52]">{String(l.status)}</td>
                          <td className="py-2 pr-3 text-[#CBD5E1]">{String(l.message)}</td>
                          <td className="py-2 font-mono text-[10px] text-[#64748B] whitespace-nowrap">{String(l.created_at)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </section>
              </>
            )}
          </div>
        )}
      </div>

      {/* Profit Calculator Modal */}
      {calcOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-lg rounded-2xl border border-[#D4AF37]/50 bg-[#0B0F15] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-extrabold text-white flex items-center gap-2">
                <Calculator className="w-5 h-5 text-[#F2CA52]" />
                Profit & Commission Calculator
              </h3>
              <button type="button" onClick={() => setCalcOpen(false)} className="text-[#94A3B8] hover:text-white cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCalculateProfit} className="grid grid-cols-2 gap-3 text-xs">
              <label className="space-y-1">
                <span className="text-[#94A3B8]">Quantity</span>
                <input type="number" min="1" value={calcInput.quantity} onChange={(e) => setCalcInput({ ...calcInput, quantity: e.target.value })} className="w-full rounded-lg bg-[#05070A] border border-white/15 px-3 py-2 text-white font-mono" />
              </label>
              <label className="space-y-1">
                <span className="text-[#94A3B8]">Unit Cost (ETB)</span>
                <input type="number" min="0" value={calcInput.costUnitEtb} onChange={(e) => setCalcInput({ ...calcInput, costUnitEtb: e.target.value })} className="w-full rounded-lg bg-[#05070A] border border-white/15 px-3 py-2 text-white font-mono" />
              </label>
              <label className="space-y-1">
                <span className="text-[#94A3B8]">Transport (ETB)</span>
                <input type="number" min="0" value={calcInput.transportEtb} onChange={(e) => setCalcInput({ ...calcInput, transportEtb: e.target.value })} className="w-full rounded-lg bg-[#05070A] border border-white/15 px-3 py-2 text-white font-mono" />
              </label>
              <label className="space-y-1">
                <span className="text-[#94A3B8]">Other Expenses (ETB)</span>
                <input type="number" min="0" value={calcInput.otherExpensesEtb} onChange={(e) => setCalcInput({ ...calcInput, otherExpensesEtb: e.target.value })} className="w-full rounded-lg bg-[#05070A] border border-white/15 px-3 py-2 text-white font-mono" />
              </label>
              <label className="space-y-1">
                <span className="text-[#94A3B8]">Unit Sell Price (ETB)</span>
                <input type="number" min="0" value={calcInput.sellUnitEtb} onChange={(e) => setCalcInput({ ...calcInput, sellUnitEtb: e.target.value })} className="w-full rounded-lg bg-[#05070A] border border-white/15 px-3 py-2 text-white font-mono" />
              </label>
              <label className="space-y-1">
                <span className="text-[#94A3B8]">Broker Commission %</span>
                <input type="number" min="0" max="50" value={calcInput.commissionPct} onChange={(e) => setCalcInput({ ...calcInput, commissionPct: e.target.value })} className="w-full rounded-lg bg-[#05070A] border border-white/15 px-3 py-2 text-white font-mono" />
              </label>
              <button type="submit" className="col-span-2 py-2.5 rounded-lg bg-[#D4AF37] text-[#05070A] font-extrabold cursor-pointer">
                Calculate Margin
              </button>
            </form>
            {calcResult && (
              <div className="rounded-xl border border-[#10B981]/40 bg-[#071410] p-4 grid grid-cols-2 gap-2 font-mono text-xs tabular-nums">
                <div>Total Cost: <span className="text-white">{fmtEtb(calcResult.totalCostEtb)}</span></div>
                <div>Total Revenue: <span className="text-[#38BDF8]">{fmtEtb(calcResult.totalRevenueEtb)}</span></div>
                <div>Gross Profit: <span className="text-[#10B981] font-bold">{fmtEtb(calcResult.grossProfitEtb)}</span></div>
                <div>Margin: <span className="text-[#F2CA52] font-bold">{calcResult.marginPct}%</span></div>
                <div className="col-span-2 border-t border-white/10 pt-2">
                  Broker Commission Fee: <span className="text-[#F2CA52] font-bold">{fmtEtb(calcResult.brokerCommissionEtb)}</span>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Grounded EN/AM Marketing Draft Modal */}
      {marketingDraft && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-lg rounded-2xl border border-[#38BDF8]/50 bg-[#0B0F15] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-extrabold text-white flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#38BDF8]" />
                Grounded Bilingual Draft (Review Before Posting)
              </h3>
              <button type="button" onClick={() => setMarketingDraft(null)} className="text-[#94A3B8] hover:text-white cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-3 text-xs">
              <div>
                <p className="font-mono text-[10px] text-[#F2CA52] mb-1">ENGLISH</p>
                <pre className="whitespace-pre-wrap rounded-lg bg-[#05070A] border border-white/10 p-3 text-[#E2E8F0] font-sans">
                  {marketingDraft.draftEn}
                </pre>
              </div>
              <div>
                <p className="font-mono text-[10px] text-[#10B981] mb-1">AMHARIC (አማርኛ)</p>
                <pre className="whitespace-pre-wrap rounded-lg bg-[#05070A] border border-white/10 p-3 text-[#E2E8F0] font-sans">
                  {marketingDraft.draftAm}
                </pre>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Verify Payment Evidence Modal */}
      {verifyTxTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4" role="dialog" aria-modal="true">
          <form onSubmit={handleVerifyPayment} className="w-full max-w-md rounded-2xl border border-[#10B981]/50 bg-[#0B0F15] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-extrabold text-white flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-[#10B981]" />
                Verify Payment Proof
              </h3>
              <button type="button" onClick={() => setVerifyTxTarget(null)} className="text-[#94A3B8] hover:text-white cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-[#94A3B8]">
              Buyer: <span className="text-white font-semibold">{String(verifyTxTarget.buyer_name)}</span>. Never mark paid
              without a verified Telebirr, CBE, or bank transfer reference.
            </p>
            <input
              required
              minLength={4}
              placeholder="Telebirr / CBE / Bank Reference (>= 4 chars)"
              value={verifyRef}
              onChange={(e) => setVerifyRef(e.target.value)}
              className="w-full rounded-lg bg-[#05070A] border border-white/15 px-3 py-2 text-xs text-white font-mono"
            />
            <input
              required
              type="number"
              min="1"
              placeholder="Exact Amount Received (ETB)"
              value={verifyAmount}
              onChange={(e) => setVerifyAmount(e.target.value)}
              className="w-full rounded-lg bg-[#05070A] border border-white/15 px-3 py-2 text-xs text-white font-mono"
            />
            <button type="submit" className="w-full py-2.5 rounded-lg bg-[#10B981] text-[#05070A] text-xs font-extrabold cursor-pointer">
              Confirm Verified Payment
            </button>
          </form>
        </div>
      )}

      {/* Printable Quotation Preview Modal */}
      {printQuote && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-lg rounded-2xl bg-white text-[#0B110E] p-6 space-y-4">
            <div className="flex items-start justify-between border-b border-gray-200 pb-3">
              <div>
                <p className="font-mono text-[10px] font-bold tracking-widest text-amber-700">FINDIT ETHIO QUOTATION</p>
                <h3 className="text-lg font-extrabold">{String(printQuote.buyer_name)}</h3>
                <p className="text-xs text-gray-500">Ref: {String(printQuote.quotation_uid)}</p>
              </div>
              <button type="button" onClick={() => setPrintQuote(null)} className="text-gray-400 hover:text-gray-800 print:hidden cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="text-sm space-y-2">
              <p><strong>Item:</strong> {String(printQuote.item_summary)}</p>
              <p><strong>Quantity:</strong> {String(printQuote.quantity)}</p>
              <p><strong>Unit Sell Price:</strong> {fmtEtb(printQuote.sell_unit_etb)}</p>
              <p className="text-base font-extrabold text-emerald-800">
                Total Quote: {fmtEtb(printQuote.total_sell_etb)}
              </p>
              <p className="text-xs text-gray-600 pt-2 border-t border-gray-200">
                {String(printQuote.terms_note || '')}
              </p>
            </div>
            <div className="flex justify-end gap-2 print:hidden pt-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0F291E] text-white text-xs font-bold cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                Print / Save PDF
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
