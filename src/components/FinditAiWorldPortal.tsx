import {
  Activity,
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  BadgeCheck,
  BookOpenCheck,
  Bot,
  CheckCircle2,
  CircleDollarSign,
  ClipboardCheck,
  Compass,
  FileCheck2,
  GitFork,
  Handshake,
  History,
  Layers,
  Lightbulb,
  Lock,
  Megaphone,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Send,
  ShieldCheck,
  Sparkles,
  Store,
  Target,
  TrendingUp,
  Wallet,
  XCircle,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { safeFetchJson } from '../lib/safeFetch';
import type { LanguageCode } from '../types/marketplace';

interface AiWorldChild {
  child_uid: string;
  code: string;
  parent_uid: string;
  generation: number;
  name: string;
  icon_name: string;
  mission: string;
  capabilities_json: string;
  required_tools_json: string;
  permissions_scope: string;
  resource_limit_note: string;
  kpis_json: string;
  revenue_contribution_usd: number;
  operating_cost_usd: number;
  tasks_completed: number;
  status: 'active' | 'pending_approval' | 'paused' | 'retired';
  created_by: string;
  approved_by: string;
  created_at: string;
  updated_at: string;
}

interface AiWorldOpportunity {
  opp_uid: string;
  category: string;
  title: string;
  stage_index: number;
  stage_label: string;
  assigned_child_uid: string;
  who_needs_it: string;
  who_will_pay: string;
  why_they_pay: string;
  revenue_model_type: string;
  estimated_earning_usd: number;
  confirmed_earning_usd: number;
  required_resources: string;
  estimated_success_pct: number;
  fastest_payment_path: string;
  evidence_facts: string;
  estimate_notes: string;
  next_action: string;
  zero_capital_flag: number;
  owner_approval_status: string;
  created_at: string;
  updated_at: string;
}

interface AiWorldApproval {
  approval_uid: string;
  approval_type: string;
  target_uid: string;
  title: string;
  rationale: string;
  resource_estimate: string;
  expected_impact: string;
  requested_by_child_uid: string;
  status: 'pending' | 'approved' | 'rejected';
  decided_by: string;
  decision_note: string;
  created_at: string;
  decided_at: string;
}

interface AiWorldTask {
  task_uid: string;
  child_uid: string;
  opp_uid: string;
  title: string;
  instructions: string;
  budget_usd: number;
  status: 'queued' | 'completed';
  result_summary: string;
  verified_fact_note: string;
  created_at: string;
  completed_at: string;
}

interface AiWorldLedgerEntry {
  entry_uid: string;
  entry_kind: 'confirmed_revenue' | 'pending_payment' | 'operating_cost' | 'ai_expenditure';
  opp_uid: string;
  child_uid: string;
  amount_usd: number;
  description: string;
  payment_proof_ref: string;
  verified_by: string;
  recorded_at: string;
}

interface AiWorldAudit {
  audit_uid: string;
  child_uid: string;
  classification: string;
  findings: string;
  recommendation: string;
  created_at: string;
}

interface AiWorldMessage {
  msg_uid: string;
  sender: 'owner' | 'ai_world';
  command_intent: string;
  message_text: string;
  linked_uids_json: string;
  created_at: string;
}

interface AiWorldActivity {
  act_uid: string;
  actor_uid: string;
  actor_name: string;
  action_type: string;
  summary: string;
  created_at: string;
}

interface AiWorldOverviewResponse {
  ok: boolean;
  platformName: string;
  subtitle: string;
  missions: string[];
  wealthCycleStages: string[];
  opportunityCategories: string[];
  revenueModelTypes: string[];
  workforcePaused: boolean;
  globalStopActive: boolean;
  zeroBudgetMode: boolean;
  kpis: {
    confirmed_gross_revenue_usd: number;
    confirmed_operating_costs_usd: number;
    ai_operating_expenditure_usd: number;
    net_profit_usd: number;
    pending_payments_usd: number;
    qualified_buyer_inquiries: number;
    active_commercial_opportunities: number;
    active_ai_children: number;
    total_children_descendants: number;
    completed_tasks: number;
    conversion_rate_pct: number;
    first_payment_progress_pct: number;
    pending_approvals: number;
  };
  realMarketplaceBaseline: {
    approved_products: number;
    verified_sellers: number;
    open_buyer_alerts: number;
    open_wholesale_rfqs: number;
    paid_orders_count: number;
    paid_gmv_etb: number;
    findit_2070_opportunities: number;
  };
  children: AiWorldChild[];
  opportunities: AiWorldOpportunity[];
  approvals: AiWorldApproval[];
  tasks: AiWorldTask[];
  ledger: AiWorldLedgerEntry[];
  audits: AiWorldAudit[];
  conversations: AiWorldMessage[];
  history: AiWorldActivity[];
  scheduler: {
    paused_by_owner: number;
    zero_budget_mode: number;
    daily_free_ai_calls: number;
    daily_free_ai_limit: number;
    last_run_at: string;
    next_run_at: string;
    run_count: number;
    last_summary: string;
  } | null;
}

interface FinditAiWorldPortalProps {
  language: LanguageCode;
  isAdmin: boolean;
  authToken: string | null;
  onBackToParent: () => void;
  onOpenAuth: () => void;
  onNotify: (msg: string, tone?: 'success' | 'error' | 'info') => void;
}

type PortalTab = 'command' | 'wealth' | 'children' | 'tasks' | 'governance';

const QUICK_COMMANDS: Array<{ label: string; prompt: string }> = [
  { label: 'Find First Paying Customer', prompt: 'AI WORLD, prove your value by finding my first paying customer.' },
  { label: 'Confirmed Revenue Report', prompt: 'What has been our confirmed revenue so far, not predictions?' },
  { label: 'Top Value Child', prompt: 'Which child is creating the most economic value?' },
  { label: 'Children Accomplishments', prompt: 'Show me what your children accomplished today.' },
  { label: 'Pending Approvals', prompt: 'What is waiting for my approval?' },
  { label: 'Design New Revenue Model', prompt: "Design a new revenue model using FINDIT's existing features." },
  { label: 'Audit & Improve Workforce', prompt: 'Improve or pause any child that is not producing results.' },
  { label: 'Propose Escrow Specialist', prompt: 'Create a child that solves this commercial problem: B2B Escrow Verification & Quote Closing' },
  { label: 'Pause Workforce', prompt: 'Pause all workforce activity.' },
  { label: 'Resume Workforce', prompt: 'Resume workforce activity.' },
];

function safeParseList(raw: string): string[] {
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

function ChildIconBadge({ name, className = 'w-4 h-4' }: { name: string; className?: string }) {
  switch (name) {
    case 'Compass':
      return <Compass className={className} />;
    case 'Handshake':
      return <Handshake className={className} />;
    case 'CircleDollarSign':
      return <CircleDollarSign className={className} />;
    case 'Store':
      return <Store className={className} />;
    case 'Megaphone':
      return <Megaphone className={className} />;
    case 'Lightbulb':
      return <Lightbulb className={className} />;
    case 'ClipboardCheck':
      return <ClipboardCheck className={className} />;
    case 'BookOpenCheck':
      return <BookOpenCheck className={className} />;
    case 'Target':
      return <Target className={className} />;
    case 'GitFork':
      return <GitFork className={className} />;
    case 'Sparkles':
      return <Sparkles className={className} />;
    default:
      return <Bot className={className} />;
  }
}

function usd(v: number): string {
  return `$${Number(v || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function FinditAiWorldPortal({
  language,
  isAdmin,
  authToken,
  onBackToParent,
  onOpenAuth,
  onNotify,
}: FinditAiWorldPortalProps) {
  const isAm = language === 'am';
  const [data, setData] = useState<AiWorldOverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [activeSubTab, setActiveSubTab] = useState<PortalTab>('command');

  // Command Terminal state
  const [commandInput, setCommandInput] = useState('');

  // Stage filter & Payment verification dialog state
  const [stageFilter, setStageFilter] = useState<number | null>(null);
  const [showNewOppForm, setShowNewOppForm] = useState(false);
  const [verifyOppUid, setVerifyOppUid] = useState<string | null>(null);
  const [verifyAmountUsd, setVerifyAmountUsd] = useState('');
  const [verifyProofRef, setVerifyProofRef] = useState('');

  // New Custom Opportunity form
  const [oppForm, setOppForm] = useState({
    title: '',
    category: 'unmet_demand',
    assigned_child_uid: 'aiw_child_i',
    who_needs_it: '',
    who_will_pay: '',
    why_they_pay: '',
    revenue_model_type: 'commission',
    estimated_earning_usd: '25',
    required_resources: '$0 upfront · Existing FINDIT catalog & inquiries',
    estimated_success_pct: '65',
    fastest_payment_path: '',
    evidence_facts: '',
    next_action: '',
  });

  // Ledger form
  const [ledgerForm, setLedgerForm] = useState({
    entry_kind: 'pending_payment' as 'confirmed_revenue' | 'pending_payment' | 'operating_cost' | 'ai_expenditure',
    amount_usd: '',
    description: '',
    payment_proof_ref: '',
    child_uid: 'aiw_child_c',
    opp_uid: '',
  });

  // Children & Family Tree state
  const [selectedChildUid, setSelectedChildUid] = useState<string>('aiw_child_i');
  const [childProposalForm, setChildProposalForm] = useState({
    parent_uid: 'ai_world_root',
    name: '',
    mission: '',
    capabilities: '',
    required_tools: 'FINDIT Marketplace Reader, Owner Approval Queue',
    permissions_scope: 'Drafts commercial outreach internally; owner sign-off required before sending.',
    resource_limit_note: '$0/mo default · Zero-budget guardrail',
    kpis: 'Qualified deals closed, Confirmed USD contribution',
  });

  // Task Queue form
  const [taskForm, setTaskForm] = useState({
    child_uid: 'aiw_child_i',
    opp_uid: '',
    title: '',
    instructions: '',
  });

  // Approval Note map
  const [decisionNote, setDecisionNote] = useState('');

  const fetchOverview = useCallback(async () => {
    const res = await safeFetchJson<AiWorldOverviewResponse>('/api/ai-world/overview', { cache: 'no-store' });
    if (res.ok && res.data && res.data.ok) {
      setData(res.data);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchOverview();
  }, [fetchOverview]);

  const adminPost = async (url: string, body: unknown, method: 'POST' | 'PATCH' = 'POST') => {
    if (!authToken) {
      onOpenAuth();
      throw new Error('Owner sign-in required.');
    }
    const res = await safeFetchJson<Record<string, unknown> & { ok?: boolean; error?: string; reply?: string; inserted?: number }>(url, {
      method,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify(body ?? {}),
    });
    if (!res.ok || res.data?.ok === false) {
      throw new Error(res.data?.error || res.error || `Request failed (${res.status})`);
    }
    return res.data || {};
  };

  const handleSendCommand = async (promptText: string) => {
    const trimmed = promptText.trim();
    if (!trimmed) return;
    setBusyAction('command');
    try {
      const res = await adminPost('/api/ai-world/admin/command', { message: trimmed });
      setCommandInput('');
      onNotify(String(res.reply || 'Command executed').slice(0, 120), 'success');
      await fetchOverview();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Command failed', 'error');
    } finally {
      setBusyAction(null);
    }
  };

  const handleDiscover = async (zeroCapitalOnly: boolean) => {
    setBusyAction('discover');
    try {
      const res = await adminPost('/api/ai-world/admin/discover', { zero_capital_only: zeroCapitalOnly });
      onNotify(`Scanned marketplace & added ${Number(res.inserted || 0)} evidence-backed opportunities.`, 'success');
      await fetchOverview();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Discovery failed', 'error');
    } finally {
      setBusyAction(null);
    }
  };

  const handleTogglePause = async () => {
    if (!data) return;
    setBusyAction('pause');
    try {
      const nextPaused = !data.workforcePaused;
      await adminPost('/api/ai-world/admin/workforce/toggle-pause', { paused: nextPaused });
      onNotify(nextPaused ? 'AI WORLD workforce paused cleanly.' : 'AI WORLD workforce resumed.', 'info');
      await fetchOverview();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Toggle pause failed', 'error');
    } finally {
      setBusyAction(null);
    }
  };

  const handleRunAudit = async () => {
    setBusyAction('audit');
    try {
      const res = await adminPost('/api/ai-world/admin/audit-workforce', {});
      onNotify(`Child G audited ${Number(res.audited || 0)} children.`, 'success');
      await fetchOverview();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Audit failed', 'error');
    } finally {
      setBusyAction(null);
    }
  };

  const handleCreateCustomOpp = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusyAction('create_opp');
    try {
      await adminPost('/api/ai-world/admin/opportunities', {
        ...oppForm,
        estimated_earning_usd: Number(oppForm.estimated_earning_usd || 0),
        estimated_success_pct: Number(oppForm.estimated_success_pct || 60),
        zero_capital_flag: true,
      });
      onNotify('Opportunity logged with verified evidence separation.', 'success');
      setShowNewOppForm(false);
      setOppForm({
        ...oppForm,
        title: '',
        who_needs_it: '',
        who_will_pay: '',
        why_they_pay: '',
        fastest_payment_path: '',
        evidence_facts: '',
        next_action: '',
      });
      await fetchOverview();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to create opportunity', 'error');
    } finally {
      setBusyAction(null);
    }
  };

  const handleAdvanceOpportunity = async (opp: AiWorldOpportunity) => {
    // Entering Stage 8 (index 7: Verify customer payment) requires payment proof dialog
    if (opp.stage_index === 6) {
      setVerifyOppUid(opp.opp_uid);
      setVerifyAmountUsd(String(opp.estimated_earning_usd || '25'));
      setVerifyProofRef('');
      return;
    }
    setBusyAction(`adv_${opp.opp_uid}`);
    try {
      const res = await adminPost(`/api/ai-world/admin/opportunities/${opp.opp_uid}/advance`, {});
      onNotify(`Moved to: ${String(res.stage_label || 'next stage')}`, 'success');
      await fetchOverview();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not advance stage', 'error');
    } finally {
      setBusyAction(null);
    }
  };

  const handleConfirmPaymentStage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!verifyOppUid) return;
    setBusyAction('verify_payment');
    try {
      await adminPost(`/api/ai-world/admin/opportunities/${verifyOppUid}/advance`, {
        confirmed_amount_usd: Number(verifyAmountUsd || 0),
        payment_proof_ref: verifyProofRef.trim(),
      });
      setVerifyOppUid(null);
      setVerifyProofRef('');
      onNotify('Verified customer payment recorded to ledger.', 'success');
      await fetchOverview();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Payment verification failed', 'error');
    } finally {
      setBusyAction(null);
    }
  };

  const handleRecordLedger = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusyAction('ledger');
    try {
      await adminPost('/api/ai-world/admin/ledger', {
        ...ledgerForm,
        amount_usd: Number(ledgerForm.amount_usd || 0),
      });
      onNotify('Ledger entry saved cleanly.', 'success');
      setLedgerForm({ ...ledgerForm, amount_usd: '', description: '', payment_proof_ref: '' });
      await fetchOverview();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to record ledger entry', 'error');
    } finally {
      setBusyAction(null);
    }
  };

  const handleProposeChild = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusyAction('propose_child');
    try {
      const res = await adminPost('/api/ai-world/admin/children/propose', childProposalForm);
      onNotify(`Child proposal queued for Owner Approval (${String(res.approval_uid)}).`, 'success');
      setChildProposalForm({
        ...childProposalForm,
        name: '',
        mission: '',
        capabilities: '',
      });
      await fetchOverview();
      setActiveSubTab('governance');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Child proposal blocked', 'error');
    } finally {
      setBusyAction(null);
    }
  };

  const handleUpdateChildStatus = async (childUid: string, status: 'active' | 'paused' | 'retired') => {
    setBusyAction(`ch_${childUid}`);
    try {
      await adminPost(`/api/ai-world/admin/children/${childUid}/status`, { status }, 'PATCH');
      onNotify(`Child status updated -> ${status} (history preserved).`, 'info');
      await fetchOverview();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Status change failed', 'error');
    } finally {
      setBusyAction(null);
    }
  };

  const handleDecideApproval = async (approvalUid: string, decision: 'approved' | 'rejected') => {
    setBusyAction(`apr_${approvalUid}`);
    try {
      await adminPost(`/api/ai-world/admin/approvals/${approvalUid}/decide`, {
        decision,
        decision_note: decisionNote.trim(),
      });
      setDecisionNote('');
      onNotify(`Request ${decision}.`, decision === 'approved' ? 'success' : 'info');
      await fetchOverview();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Decision failed', 'error');
    } finally {
      setBusyAction(null);
    }
  };

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusyAction('create_task');
    try {
      await adminPost('/api/ai-world/admin/tasks', {
        ...taskForm,
        budget_usd: 0,
      });
      setTaskForm({ ...taskForm, title: '', instructions: '' });
      onNotify('Task queued in $0 zero-budget mode.', 'success');
      await fetchOverview();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Task creation failed', 'error');
    } finally {
      setBusyAction(null);
    }
  };

  const handleExecuteTask = async (taskUid: string) => {
    setBusyAction(`exec_${taskUid}`);
    try {
      await adminPost(`/api/ai-world/admin/tasks/${taskUid}/execute`, {});
      onNotify('Task executed and activity logged.', 'success');
      await fetchOverview();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Task execution failed', 'error');
    } finally {
      setBusyAction(null);
    }
  };

  const childMap = useMemo(() => {
    const map = new Map<string, AiWorldChild>();
    (data?.children || []).forEach((c) => map.set(c.child_uid, c));
    return map;
  }, [data?.children]);

  const selectedChild = useMemo(() => {
    return childMap.get(selectedChildUid) || data?.children?.[0] || null;
  }, [childMap, data?.children, selectedChildUid]);

  const stageCounts = useMemo(() => {
    const counts = new Array(9).fill(0) as number[];
    (data?.opportunities || []).forEach((o) => {
      const idx = Math.max(0, Math.min(8, Number(o.stage_index || 0)));
      counts[idx] += 1;
    });
    return counts;
  }, [data?.opportunities]);

  const filteredOpportunities = useMemo(() => {
    const all = data?.opportunities || [];
    if (stageFilter === null) return all;
    return all.filter((o) => Number(o.stage_index) === stageFilter);
  }, [data?.opportunities, stageFilter]);

  // SVG Family Tree Layout
  const treeLayout = useMemo(() => {
    const kids = data?.children || [];
    const gen1 = kids.filter((c) => c.generation === 1);
    const gen2Plus = kids.filter((c) => c.generation >= 2);
    const width = 960;
    const height = gen2Plus.length > 0 ? 350 : 220;
    const nodes: Array<{
      uid: string;
      label: string;
      sub: string;
      status: string;
      x: number;
      y: number;
      parentUid?: string;
    }> = [
      {
        uid: 'ai_world_root',
        label: 'FINDIT AI WORLD',
        sub: 'Fourth Smart Child',
        status: data?.workforcePaused ? 'paused' : 'active',
        x: width / 2,
        y: 34,
      },
    ];

    const g1Gap = width / Math.max(1, gen1.length + 1);
    gen1.forEach((c, idx) => {
      nodes.push({
        uid: c.child_uid,
        label: c.code.replace('CHILD_', 'Child '),
        sub: c.name.split('—')[1]?.trim().slice(0, 16) || c.name.slice(0, 16),
        status: c.status,
        x: Math.round(g1Gap * (idx + 1)),
        y: 145,
        parentUid: c.parent_uid || 'ai_world_root',
      });
    });

    const g2Gap = width / Math.max(1, gen2Plus.length + 1);
    gen2Plus.forEach((c, idx) => {
      nodes.push({
        uid: c.child_uid,
        label: c.name.slice(0, 15),
        sub: `Gen ${c.generation}`,
        status: c.status,
        x: Math.round(g2Gap * (idx + 1)),
        y: 268,
        parentUid: c.parent_uid || 'ai_world_root',
      });
    });

    const byUid = new Map(nodes.map((n) => [n.uid, n]));
    return { width, height, nodes, byUid };
  }, [data?.children, data?.workforcePaused]);

  if (loading && !data) {
    return (
      <div className="max-w-[1400px] mx-auto px-4 py-12 flex items-center justify-center gap-3 text-sm text-[#4F5852] dark:text-[#A9B2AC]">
        <RefreshCw className="w-4 h-4 animate-spin text-[#C5A059]" />
        <span>Loading FINDIT AI WORLD telemetry...</span>
      </div>
    );
  }

  const kpis = data?.kpis;
  const activeChildrenList = (data?.children || []).filter((c) => c.status === 'active');
  const revPerActiveChild =
    kpis && kpis.active_ai_children > 0
      ? Number((kpis.confirmed_gross_revenue_usd / kpis.active_ai_children).toFixed(2))
      : 0;

  return (
    <div className="min-h-screen bg-[#F7F4EE] dark:bg-[#0B100D] text-[#141916] dark:text-[#F2EEE6]">
      {/* TOP COMMAND HEADER */}
      <div className="bg-[#0F291E] text-[#FAF8F3] border-b border-[#C5A059]/30">
        <div className="max-w-[1400px] mx-auto px-4 sm:px-6 py-6 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-1.5 max-w-3xl">
              <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono uppercase tracking-wider text-[#DFC48C]">
                <button
                  type="button"
                  onClick={onBackToParent}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded border border-[#C5A059]/40 hover:bg-white/10 text-[#FAF8F3] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>{isAm ? 'ወደ FINDIT ETHIO' : 'Parent Marketplace'}</span>
                </button>
                <span className="px-2 py-0.5 rounded bg-[#174E3F] border border-[#286B54] text-white font-semibold">
                  CHILD NO. 4
                </span>
                <span className="px-2 py-0.5 rounded bg-white/10 text-[#DFC48C]">
                  {data?.zeroBudgetMode ? '$0 ZERO-BUDGET MODE' : 'APPROVED BUDGET'}
                </span>
                <span
                  className={`px-2 py-0.5 rounded font-semibold ${
                    data?.workforcePaused
                      ? 'bg-amber-900/60 text-amber-200 border border-amber-500/40'
                      : 'bg-emerald-950/80 text-emerald-200 border border-emerald-500/40'
                  }`}
                >
                  {data?.globalStopActive
                    ? 'GLOBAL STOP ACTIVE'
                    : data?.workforcePaused
                      ? 'WORKFORCE PAUSED'
                      : 'SCHEDULER ACTIVE'}
                </span>
              </div>

              <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#FAF8F3]">
                FINDIT AI WORLD — Wealth Creation &amp; Intelligent Parenthood
              </h1>
              <p className="text-xs sm:text-sm text-[#C8D4CE] leading-relaxed">
                Transforming real FINDIT marketplace activity, unmet demand, and knowledge into verified economic value —
                strictly separating confirmed payments from estimates and enforcing mandatory owner approval.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {!isAdmin && (
                <button
                  type="button"
                  onClick={onOpenAuth}
                  className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-[#C5A059] text-[#0B100D] text-xs font-semibold hover:bg-[#D4B06A] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Lock className="w-3.5 h-3.5" />
                  <span>Owner Sign-In Required for Actions</span>
                </button>
              )}
              {isAdmin && (
                <>
                  <button
                    type="button"
                    disabled={busyAction !== null || data?.workforcePaused}
                    onClick={() => handleDiscover(true)}
                    className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-[#C5A059] text-[#0B100D] text-xs font-semibold hover:bg-[#D4B06A] disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Compass className="w-3.5 h-3.5" />
                    <span>Zero-Capital Scan</span>
                  </button>
                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={handleRunAudit}
                    className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg bg-[#174E3F] hover:bg-[#1E6350] text-white border border-[#286B54] text-xs font-semibold disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <ClipboardCheck className="w-3.5 h-3.5" />
                    <span>Audit Workforce (Child G)</span>
                  </button>
                  <button
                    type="button"
                    disabled={busyAction !== null || data?.globalStopActive}
                    onClick={handleTogglePause}
                    className={`inline-flex items-center gap-1.5 h-9 px-3 rounded-lg text-xs font-semibold border whitespace-nowrap shrink-0 cursor-pointer ${
                      data?.workforcePaused
                        ? 'bg-emerald-700 hover:bg-emerald-600 text-white border-emerald-500'
                        : 'bg-white/10 hover:bg-white/15 text-[#FAF8F3] border-white/20'
                    }`}
                  >
                    {data?.workforcePaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
                    <span>{data?.workforcePaused ? 'Resume Workforce' : 'Pause Workforce'}</span>
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={fetchOverview}
                aria-label="Refresh AI WORLD"
                className="inline-flex items-center justify-center w-9 h-9 rounded-lg border border-white/20 hover:border-[#C5A059] text-[#FAF8F3] shrink-0 cursor-pointer"
              >
                <RefreshCw className={`w-4 h-4 ${busyAction ? 'animate-spin' : ''}`} />
              </button>
            </div>
          </div>

          {/* TWO PERMANENT MISSIONS BAR */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
            <div className="rounded-lg bg-[#143527] border border-[#C5A059]/25 px-4 py-2.5 flex items-center gap-3">
              <TrendingUp className="w-4 h-4 text-[#DFC48C] shrink-0" />
              <div className="text-xs">
                <span className="font-semibold text-[#DFC48C]">Mission 1 — Wealth Creation: </span>
                <span className="text-[#DCE5E0]">Generate measurable, legitimate economic value backed by payment proof.</span>
              </div>
            </div>
            <div className="rounded-lg bg-[#143527] border border-[#6FB5AC]/25 px-4 py-2.5 flex items-center gap-3">
              <GitFork className="w-4 h-4 text-[#6FB5AC] shrink-0" />
              <div className="text-xs">
                <span className="font-semibold text-[#6FB5AC]">Mission 2 — Intelligent Parenthood: </span>
                <span className="text-[#DCE5E0]">Coordinate Children A–J, prevent duplicates, and retire weak workflows.</span>
              </div>
            </div>
          </div>

          {/* NAVIGATION TABS */}
          <div className="flex items-center gap-1.5 overflow-x-auto pt-1">
            {(
              [
                { id: 'command', label: 'Command & Wealth Center', icon: Wallet },
                { id: 'wealth', label: 'Wealth Engine & 9-Stage Cycle', icon: Layers },
                { id: 'children', label: `Smart Children & Family Tree (${kpis?.total_children_descendants ?? 10})`, icon: GitFork },
                { id: 'tasks', label: `Tasks & Execution (${data?.tasks.length ?? 0})`, icon: Activity },
                { id: 'governance', label: `Approvals (${kpis?.pending_approvals ?? 0}) & History`, icon: ShieldCheck },
              ] as Array<{ id: PortalTab; label: string; icon: React.ComponentType<{ className?: string }> }>
            ).map((tab) => {
              const Icon = tab.icon;
              const isAct = activeSubTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveSubTab(tab.id)}
                  className={`inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    isAct
                      ? 'bg-[#C5A059] text-[#0B100D]'
                      : 'bg-white/[0.06] text-[#D7E0DB] hover:bg-white/[0.12] border border-white/10'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* MAIN WORKSPACE BODY */}
      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* TAB 1: COMMAND & WEALTH CENTER */}
        {activeSubTab === 'command' && (
          <div className="space-y-6">
            {/* NATURAL-LANGUAGE OWNER COMMAND TERMINAL */}
            <section className="rounded-xl bg-white dark:bg-[#131B17] border border-[#141916]/12 dark:border-white/10 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-[#C5A059]" />
                    <span>Direct AI WORLD Owner Command Console</span>
                  </h2>
                  <p className="text-xs text-[#5A635D] dark:text-[#9AA69F]">
                    Issue plain-language directives — every command triggers live SQLite actions, discovery scans, child proposals, or audits.
                  </p>
                </div>
                {data?.scheduler && (
                  <span className="text-[11px] font-mono text-[#5A635D] dark:text-[#9AA69F] tabular-nums">
                    Free AI Calls Today: {data.scheduler.daily_free_ai_calls}/{data.scheduler.daily_free_ai_limit} · Scheduler Runs: {data.scheduler.run_count}
                  </span>
                )}
              </div>

              {/* 10 Prompt Command Shortcuts */}
              <div className="flex flex-wrap gap-1.5">
                {QUICK_COMMANDS.map((qc) => (
                  <button
                    key={qc.label}
                    type="button"
                    disabled={busyAction !== null}
                    onClick={() => handleSendCommand(qc.prompt)}
                    className="h-7 px-2.5 rounded border border-[#141916]/15 dark:border-white/15 bg-[#F7F4EE] dark:bg-[#1A241F] hover:border-[#C5A059] text-[11px] font-medium whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
                  >
                    {qc.label}
                  </button>
                ))}
              </div>

              {/* Conversation Log */}
              <div className="rounded-lg bg-[#F7F4EE] dark:bg-[#0D1410] border border-[#141916]/10 dark:border-white/10 p-3 max-h-72 overflow-y-auto space-y-2.5">
                {(data?.conversations || []).length === 0 ? (
                  <p className="text-xs text-[#5A635D] dark:text-[#9AA69F]">
                    No commands issued yet. Try clicking &ldquo;Find First Paying Customer&rdquo; or asking for confirmed revenue.
                  </p>
                ) : (
                  (data?.conversations || []).map((msg) => (
                    <div
                      key={msg.msg_uid}
                      className={`rounded-lg px-3.5 py-2.5 text-xs leading-relaxed ${
                        msg.sender === 'owner'
                          ? 'bg-[#0F291E] text-[#FAF8F3] ml-6'
                          : 'bg-white dark:bg-[#16201B] border border-[#141916]/10 dark:border-white/10 mr-6'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-1 text-[10px] font-mono opacity-75">
                        <span>{msg.sender === 'owner' ? 'OWNER COMMAND' : `AI WORLD · ${msg.command_intent}`}</span>
                        <span>{new Date(msg.created_at).toLocaleTimeString()}</span>
                      </div>
                      <p className="whitespace-pre-line">{msg.message_text}</p>
                    </div>
                  ))
                )}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSendCommand(commandInput);
                }}
                className="flex items-center gap-2"
              >
                <input
                  type="text"
                  value={commandInput}
                  onChange={(e) => setCommandInput(e.target.value)}
                  placeholder='Command AI WORLD (e.g., "AI WORLD, prove your value by finding my first paying customer.")'
                  className="flex-1 h-10 px-3.5 rounded-lg border border-[#141916]/15 dark:border-white/15 bg-white dark:bg-[#0B100D] text-xs focus:outline-none focus:border-[#C5A059]"
                />
                <button
                  type="submit"
                  disabled={busyAction !== null || !commandInput.trim()}
                  className="inline-flex items-center gap-1.5 h-10 px-4 rounded-lg bg-[#174E3F] hover:bg-[#1E6350] text-white text-xs font-semibold disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Execute Command</span>
                </button>
              </form>
            </section>

            {/* WEALTH COMMAND CENTER — 12 METRIC CARDS */}
            <section className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-bold">Wealth Command Center — Strict Verified Accounting</h2>
                <span className="text-[11px] text-[#5A635D] dark:text-[#9AA69F]">
                  Confirmed revenue strictly requires verified payment proof — estimates &amp; pending amounts are isolated.
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                {[
                  { label: 'Confirmed Gross Revenue', val: usd(kpis?.confirmed_gross_revenue_usd ?? 0), note: 'Verified payment proof only', tone: 'emerald' },
                  { label: 'Operating Costs', val: usd(kpis?.confirmed_operating_costs_usd ?? 0), note: 'Direct cash spend logged', tone: 'neutral' },
                  { label: 'Confirmed Net Profit', val: usd(kpis?.net_profit_usd ?? 0), note: 'Gross minus all costs', tone: (kpis?.net_profit_usd ?? 0) > 0 ? 'emerald' : 'neutral' },
                  { label: 'Pending Payments', val: usd(kpis?.pending_payments_usd ?? 0), note: 'NOT counted as earned', tone: 'amber' },
                  { label: 'Qualified Buyer Inquiries', val: String(kpis?.qualified_buyer_inquiries ?? 0), note: 'Live Buyer Alerts + RFQs', tone: 'neutral' },
                  { label: 'Active Opportunities', val: String(kpis?.active_commercial_opportunities ?? 0), note: '9-stage wealth pipeline', tone: 'neutral' },
                  { label: 'Active AI Children', val: `${kpis?.active_ai_children ?? 10} / ${kpis?.total_children_descendants ?? 10}`, note: 'Children A–J + descendants', tone: 'neutral' },
                  { label: 'Completed Child Tasks', val: String(kpis?.completed_tasks ?? 0), note: 'Verified task executions', tone: 'neutral' },
                  { label: 'Revenue Per Active Child', val: usd(revPerActiveChild), note: 'Confirmed USD / child', tone: 'neutral' },
                  { label: 'AI Operating Expenditure', val: usd(kpis?.ai_operating_expenditure_usd ?? 0), note: '$0 free-tier guardrails', tone: 'neutral' },
                  { label: 'Opportunity Conversion', val: `${kpis?.conversion_rate_pct ?? 0}%`, note: 'Stage 8 verified vs pipeline', tone: 'neutral' },
                  { label: 'First Payment Progress', val: `${kpis?.first_payment_progress_pct ?? 0}%`, note: 'Milestone to 1st paid deal', tone: 'emerald' },
                ].map((m) => (
                  <div
                    key={m.label}
                    className={`rounded-xl border p-3.5 ${
                      m.tone === 'emerald'
                        ? 'bg-[#174E3F]/10 dark:bg-[#174E3F]/25 border-[#174E3F]/35'
                        : m.tone === 'amber'
                          ? 'bg-amber-50/70 dark:bg-amber-950/20 border-amber-500/30'
                          : 'bg-white dark:bg-[#131B17] border-[#141916]/12 dark:border-white/10'
                    }`}
                  >
                    <p className="text-[11px] font-medium text-[#5A635D] dark:text-[#A3B0A9]">{m.label}</p>
                    <p className="text-xl font-bold font-mono tabular-nums mt-1">{m.val}</p>
                    <p className="text-[10px] text-[#6E7872] dark:text-[#8F9C95] mt-1">{m.note}</p>
                  </div>
                ))}
              </div>
            </section>

            {/* PARENT LIVE TELEMETRY & VERIFIED LEDGER RECORDER */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Parent Baseline + Child Revenue Attribution */}
              <section className="rounded-xl bg-white dark:bg-[#131B17] border border-[#141916]/12 dark:border-white/10 p-5 space-y-4">
                <h3 className="text-sm font-bold">Real Parent Marketplace Signals (Zero Fabrication)</h3>
                <div className="grid grid-cols-3 gap-2.5 text-center">
                  <div className="rounded-lg bg-[#F7F4EE] dark:bg-[#0D1410] p-2.5">
                    <div className="text-lg font-bold font-mono tabular-nums">{data?.realMarketplaceBaseline.approved_products ?? 0}</div>
                    <div className="text-[10px] text-[#5A635D]">Approved Products</div>
                  </div>
                  <div className="rounded-lg bg-[#F7F4EE] dark:bg-[#0D1410] p-2.5">
                    <div className="text-lg font-bold font-mono tabular-nums">{data?.realMarketplaceBaseline.verified_sellers ?? 0}</div>
                    <div className="text-[10px] text-[#5A635D]">Verified Sellers</div>
                  </div>
                  <div className="rounded-lg bg-[#F7F4EE] dark:bg-[#0D1410] p-2.5">
                    <div className="text-lg font-bold font-mono tabular-nums">
                      {(data?.realMarketplaceBaseline.open_buyer_alerts ?? 0) + (data?.realMarketplaceBaseline.open_wholesale_rfqs ?? 0)}
                    </div>
                    <div className="text-[10px] text-[#5A635D]">Open Alerts &amp; RFQs</div>
                  </div>
                </div>

                <h4 className="text-xs font-bold uppercase tracking-wider text-[#5A635D] pt-1">Revenue Attribution by Child</h4>
                <div className="max-h-56 overflow-y-auto divide-y divide-[#141916]/10 dark:divide-white/10 text-xs">
                  {(data?.children || []).map((ch) => (
                    <div key={ch.child_uid} className="py-2 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-semibold truncate">{ch.name}</div>
                        <div className="text-[10px] text-[#6B736E] font-mono">
                          {ch.status} · {ch.tasks_completed} task(s)
                        </div>
                      </div>
                      <div className="font-mono font-bold tabular-nums text-right shrink-0">
                        {usd(ch.revenue_contribution_usd)}
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              {/* Verified Financial Ledger + Recorder */}
              <section className="rounded-xl bg-white dark:bg-[#131B17] border border-[#141916]/12 dark:border-white/10 p-5 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-bold flex items-center gap-2">
                    <FileCheck2 className="w-4 h-4 text-[#174E3F]" />
                    <span>Verified Financial Ledger</span>
                  </h3>
                  <span className="text-[10px] font-mono text-[#5A635D]">Proof Required for Confirmed Revenue</span>
                </div>

                {isAdmin && (
                  <form onSubmit={handleRecordLedger} className="rounded-lg bg-[#F7F4EE] dark:bg-[#0D1410] p-3.5 space-y-2.5 border border-[#141916]/10 dark:border-white/10">
                    <div className="grid grid-cols-2 gap-2">
                      <select
                        value={ledgerForm.entry_kind}
                        onChange={(e) => setLedgerForm({ ...ledgerForm, entry_kind: e.target.value as typeof ledgerForm.entry_kind })}
                        className="h-9 px-2.5 rounded border border-[#141916]/15 dark:border-white/15 bg-white dark:bg-[#131B17] text-xs"
                      >
                        <option value="pending_payment">Pending Payment (Unconfirmed)</option>
                        <option value="confirmed_revenue">Confirmed Revenue (Proof Required)</option>
                        <option value="operating_cost">Operating Cost</option>
                        <option value="ai_expenditure">AI Expenditure</option>
                      </select>
                      <input
                        type="number"
                        step="0.01"
                        min="0.01"
                        required
                        value={ledgerForm.amount_usd}
                        onChange={(e) => setLedgerForm({ ...ledgerForm, amount_usd: e.target.value })}
                        placeholder="Amount USD (e.g. 25.00)"
                        className="h-9 px-2.5 rounded border border-[#141916]/15 dark:border-white/15 bg-white dark:bg-[#131B17] text-xs"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <select
                        value={ledgerForm.child_uid}
                        onChange={(e) => setLedgerForm({ ...ledgerForm, child_uid: e.target.value })}
                        className="h-9 px-2.5 rounded border border-[#141916]/15 dark:border-white/15 bg-white dark:bg-[#131B17] text-xs"
                      >
                        {(data?.children || []).map((c) => (
                          <option key={c.child_uid} value={c.child_uid}>{c.name}</option>
                        ))}
                      </select>
                      <input
                        type="text"
                        value={ledgerForm.payment_proof_ref}
                        onChange={(e) => setLedgerForm({ ...ledgerForm, payment_proof_ref: e.target.value })}
                        placeholder={ledgerForm.entry_kind === 'confirmed_revenue' ? 'Receipt / Tx Ref (MANDATORY)' : 'Optional Ref / Note'}
                        className="h-9 px-2.5 rounded border border-[#141916]/15 dark:border-white/15 bg-white dark:bg-[#131B17] text-xs"
                      />
                    </div>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        required
                        value={ledgerForm.description}
                        onChange={(e) => setLedgerForm({ ...ledgerForm, description: e.target.value })}
                        placeholder="Description of transaction or expense"
                        className="flex-1 h-9 px-2.5 rounded border border-[#141916]/15 dark:border-white/15 bg-white dark:bg-[#131B17] text-xs"
                      />
                      <button
                        type="submit"
                        disabled={busyAction !== null}
                        className="h-9 px-3.5 rounded bg-[#0F291E] text-[#FAF8F3] text-xs font-semibold hover:bg-[#173D2D] whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        Record Entry
                      </button>
                    </div>
                  </form>
                )}

                <div className="max-h-56 overflow-y-auto divide-y divide-[#141916]/10 dark:divide-white/10 text-xs">
                  {(data?.ledger || []).length === 0 ? (
                    <p className="text-[#5A635D] py-4 text-center">
                      $0.00 confirmed transactions recorded yet. AI WORLD will never fabricate revenue.
                    </p>
                  ) : (
                    (data?.ledger || []).map((l) => (
                      <div key={l.entry_uid} className="py-2.5 flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="font-semibold">{l.description}</div>
                          <div className="text-[10px] font-mono text-[#6B736E]">
                            {l.entry_kind} {l.payment_proof_ref ? `· Proof: ${l.payment_proof_ref}` : ''} · {l.verified_by}
                          </div>
                        </div>
                        <div className="font-mono font-bold tabular-nums shrink-0">{usd(l.amount_usd)}</div>
                      </div>
                    ))
                  )}
                </div>
              </section>
            </div>
          </div>
        )}

        {/* TAB 2: WEALTH INTELLIGENCE ENGINE & 9-STAGE WEALTH CREATION CYCLE */}
        {activeSubTab === 'wealth' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* LEFT COLUMN: 9-STAGE WEALTH CREATION CYCLE */}
            <aside className="lg:col-span-4 rounded-xl bg-white dark:bg-[#131B17] border border-[#141916]/12 dark:border-white/10 p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold">Wealth Creation Cycle</h2>
                  <p className="text-[11px] text-[#5A635D] dark:text-[#9AA69F]">Click any stage to filter pipeline opportunities</p>
                </div>
                {stageFilter !== null && (
                  <button
                    type="button"
                    onClick={() => setStageFilter(null)}
                    className="text-[11px] font-semibold text-[#174E3F] dark:text-[#DFC48C] underline cursor-pointer"
                  >
                    Show All
                  </button>
                )}
              </div>

              <div className="space-y-1.5">
                {(data?.wealthCycleStages || []).map((label, idx) => {
                  const isVerifyPayment = idx === 7; // Stage 8: Verify customer payment (#174E3F highlighted!)
                  const isSelected = stageFilter === idx;
                  const count = stageCounts[idx] || 0;
                  return (
                    <div key={label}>
                      <button
                        type="button"
                        onClick={() => setStageFilter(isSelected ? null : idx)}
                        className={`w-full rounded-lg px-3 py-2.5 flex items-center justify-between gap-3 text-left transition-all cursor-pointer border ${
                          isVerifyPayment
                            ? 'bg-[#174E3F] text-white border-[#286B54] shadow-sm'
                            : isSelected
                              ? 'bg-[#C5A059]/20 border-[#C5A059] text-[#0F291E] dark:text-[#FAF8F3]'
                              : 'bg-[#F7F4EE] dark:bg-[#18221D] border-[#141916]/10 dark:border-white/10 hover:border-[#C5A059]'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold font-mono shrink-0 ${
                              isVerifyPayment
                                ? 'bg-white/20 text-white'
                                : 'bg-[#0F291E] text-[#DFC48C]'
                            }`}
                          >
                            {idx + 1}
                          </span>
                          <span className="text-xs font-semibold truncate">{label}</span>
                        </div>
                        <span
                          className={`text-xs font-mono font-bold tabular-nums px-2 py-0.5 rounded shrink-0 ${
                            isVerifyPayment ? 'bg-white/15 text-white' : 'bg-white dark:bg-[#0E1511]'
                          }`}
                        >
                          {count}
                        </span>
                      </button>
                      {idx < 8 && (
                        <div className="flex justify-center py-0.5">
                          <ArrowDown className="w-3.5 h-3.5 text-[#8A948E]" />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </aside>

            {/* RIGHT COLUMN: OPPORTUNITY DISCOVERY & 9-QUESTION EVALUATION CARDS */}
            <section className="lg:col-span-8 space-y-4">
              <div className="rounded-xl bg-white dark:bg-[#131B17] border border-[#141916]/12 dark:border-white/10 p-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold">Wealth Intelligence Pipeline ({filteredOpportunities.length})</h2>
                  <p className="text-xs text-[#5A635D] dark:text-[#9AA69F]">
                    Every opportunity explicitly documents its payer, payment path, verified evidence facts, and estimates.
                  </p>
                </div>
                {isAdmin && (
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={busyAction !== null}
                      onClick={() => handleDiscover(false)}
                      className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg bg-[#0F291E] text-[#FAF8F3] text-xs font-semibold hover:bg-[#173D2D] whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Compass className="w-3.5 h-3.5" />
                      <span>Run Full Discovery</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowNewOppForm((v) => !v)}
                      className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-[#141916]/20 dark:border-white/20 text-xs font-semibold hover:border-[#C5A059] whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Log Custom Opportunity</span>
                    </button>
                  </div>
                )}
              </div>

              {showNewOppForm && isAdmin && (
                <form
                  onSubmit={handleCreateCustomOpp}
                  className="rounded-xl bg-white dark:bg-[#131B17] border border-[#C5A059]/40 p-5 space-y-3"
                >
                  <h3 className="text-sm font-bold">Log Commercial Opportunity (9 Mandatory Fields)</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <input
                      required
                      placeholder="Opportunity Title"
                      value={oppForm.title}
                      onChange={(e) => setOppForm({ ...oppForm, title: e.target.value })}
                      className="h-9 px-3 rounded border border-[#141916]/15 dark:border-white/15 bg-[#F7F4EE] dark:bg-[#0D1410]"
                    />
                    <select
                      value={oppForm.category}
                      onChange={(e) => setOppForm({ ...oppForm, category: e.target.value })}
                      className="h-9 px-3 rounded border border-[#141916]/15 dark:border-white/15 bg-[#F7F4EE] dark:bg-[#0D1410]"
                    >
                      {(data?.opportunityCategories || []).map((cat) => (
                        <option key={cat} value={cat}>{cat}</option>
                      ))}
                    </select>
                    <input
                      required
                      placeholder="1. Who needs it?"
                      value={oppForm.who_needs_it}
                      onChange={(e) => setOppForm({ ...oppForm, who_needs_it: e.target.value })}
                      className="h-9 px-3 rounded border border-[#141916]/15 dark:border-white/15 bg-[#F7F4EE] dark:bg-[#0D1410]"
                    />
                    <input
                      required
                      placeholder="2. Who will pay?"
                      value={oppForm.who_will_pay}
                      onChange={(e) => setOppForm({ ...oppForm, who_will_pay: e.target.value })}
                      className="h-9 px-3 rounded border border-[#141916]/15 dark:border-white/15 bg-[#F7F4EE] dark:bg-[#0D1410]"
                    />
                    <input
                      required
                      placeholder="3. Why would they pay?"
                      value={oppForm.why_they_pay}
                      onChange={(e) => setOppForm({ ...oppForm, why_they_pay: e.target.value })}
                      className="h-9 px-3 rounded border border-[#141916]/15 dark:border-white/15 bg-[#F7F4EE] dark:bg-[#0D1410]"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="number"
                        placeholder="Est. USD"
                        value={oppForm.estimated_earning_usd}
                        onChange={(e) => setOppForm({ ...oppForm, estimated_earning_usd: e.target.value })}
                        className="h-9 px-3 rounded border border-[#141916]/15 dark:border-white/15 bg-[#F7F4EE] dark:bg-[#0D1410]"
                      />
                      <input
                        type="number"
                        min="5"
                        max="95"
                        placeholder="Success %"
                        value={oppForm.estimated_success_pct}
                        onChange={(e) => setOppForm({ ...oppForm, estimated_success_pct: e.target.value })}
                        className="h-9 px-3 rounded border border-[#141916]/15 dark:border-white/15 bg-[#F7F4EE] dark:bg-[#0D1410]"
                      />
                    </div>
                    <input
                      required
                      placeholder="Fastest legitimate path to payment"
                      value={oppForm.fastest_payment_path}
                      onChange={(e) => setOppForm({ ...oppForm, fastest_payment_path: e.target.value })}
                      className="h-9 px-3 rounded border border-[#141916]/15 dark:border-white/15 bg-[#F7F4EE] dark:bg-[#0D1410]"
                    />
                    <input
                      required
                      placeholder="Verified Facts (grounded evidence)"
                      value={oppForm.evidence_facts}
                      onChange={(e) => setOppForm({ ...oppForm, evidence_facts: e.target.value })}
                      className="h-9 px-3 rounded border border-[#141916]/15 dark:border-white/15 bg-[#F7F4EE] dark:bg-[#0D1410]"
                    />
                    <input
                      required
                      placeholder="Next concrete action"
                      value={oppForm.next_action}
                      onChange={(e) => setOppForm({ ...oppForm, next_action: e.target.value })}
                      className="sm:col-span-2 h-9 px-3 rounded border border-[#141916]/15 dark:border-white/15 bg-[#F7F4EE] dark:bg-[#0D1410]"
                    />
                  </div>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowNewOppForm(false)}
                      className="h-9 px-3 rounded-lg border text-xs cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={busyAction !== null}
                      className="h-9 px-4 rounded-lg bg-[#174E3F] text-white text-xs font-semibold cursor-pointer"
                    >
                      Save Opportunity
                    </button>
                  </div>
                </form>
              )}

              {/* Payment Verification Modal / Inline Card */}
              {verifyOppUid && (
                <form
                  onSubmit={handleConfirmPaymentStage}
                  className="rounded-xl bg-[#174E3F] text-white p-5 space-y-3 border border-[#286B54]"
                >
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold flex items-center gap-2">
                      <BadgeCheck className="w-4 h-4" />
                      <span>Stage 8: Verify Customer Payment (Mandatory Proof)</span>
                    </h3>
                    <button type="button" onClick={() => setVerifyOppUid(null)} className="text-xs underline cursor-pointer">
                      Cancel
                    </button>
                  </div>
                  <p className="text-xs text-white/85">
                    Enter only confirmed USD received with a real transaction or receipt reference.
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs text-[#141916]">
                    <input
                      type="number"
                      step="0.01"
                      min="0.01"
                      required
                      value={verifyAmountUsd}
                      onChange={(e) => setVerifyAmountUsd(e.target.value)}
                      placeholder="Confirmed USD"
                      className="h-9 px-3 rounded bg-white"
                    />
                    <input
                      type="text"
                      required
                      value={verifyProofRef}
                      onChange={(e) => setVerifyProofRef(e.target.value)}
                      placeholder="Payment Proof / Tx Reference"
                      className="sm:col-span-2 h-9 px-3 rounded bg-white"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={busyAction !== null}
                    className="h-9 px-4 rounded-lg bg-[#C5A059] text-[#0B100D] text-xs font-bold cursor-pointer"
                  >
                    Confirm &amp; Record Payment
                  </button>
                </form>
              )}

              <div className="space-y-3">
                {filteredOpportunities.map((opp) => {
                  const assignedChild = childMap.get(opp.assigned_child_uid);
                  const nextStageLabel = data?.wealthCycleStages?.[opp.stage_index + 1];
                  return (
                    <article
                      key={opp.opp_uid}
                      className="rounded-xl bg-white dark:bg-[#131B17] border border-[#141916]/12 dark:border-white/10 p-5 space-y-3"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono">
                            <span className="px-2 py-0.5 rounded bg-[#0F291E] text-[#DFC48C] font-semibold">
                              Stage {opp.stage_index + 1}/9: {opp.stage_label}
                            </span>
                            <span className="px-2 py-0.5 rounded bg-[#F7F4EE] dark:bg-[#1C2722] border border-[#141916]/10 dark:border-white/10">
                              {opp.category} · {opp.revenue_model_type}
                            </span>
                            {opp.zero_capital_flag === 1 && (
                              <span className="px-2 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300 border border-emerald-500/30">
                                $0 Capital
                              </span>
                            )}
                            <span className="px-2 py-0.5 rounded bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300">
                              Owner Approval: {opp.owner_approval_status}
                            </span>
                          </div>
                          <h3 className="text-sm font-bold">{opp.title}</h3>
                          <p className="text-[11px] text-[#5A635D] dark:text-[#9AA69F]">
                            Assigned: <span className="font-semibold">{assignedChild?.name || opp.assigned_child_uid}</span>
                          </p>
                        </div>

                        <div className="text-right shrink-0">
                          <div className="text-xs font-mono">
                            Est: <span className="font-bold tabular-nums">{usd(opp.estimated_earning_usd)}</span> ·{' '}
                            <span className="tabular-nums">{opp.estimated_success_pct}%</span>
                          </div>
                          <div className="text-xs font-mono text-[#174E3F] dark:text-emerald-300 font-bold tabular-nums">
                            Confirmed: {usd(opp.confirmed_earning_usd)}
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 text-xs">
                        <div className="rounded-lg bg-[#F7F4EE] dark:bg-[#0D1410] p-2.5">
                          <span className="font-semibold">Who needs it:</span> {opp.who_needs_it}
                        </div>
                        <div className="rounded-lg bg-[#F7F4EE] dark:bg-[#0D1410] p-2.5">
                          <span className="font-semibold">Who will pay &amp; why:</span> {opp.who_will_pay} — {opp.why_they_pay}
                        </div>
                        <div className="rounded-lg bg-[#F7F4EE] dark:bg-[#0D1410] p-2.5">
                          <span className="font-semibold">Resources &amp; Fastest Payment Path:</span> {opp.required_resources}. {opp.fastest_payment_path}
                        </div>
                        <div className="rounded-lg bg-[#F7F4EE] dark:bg-[#0D1410] p-2.5">
                          <span className="font-semibold">Next Action:</span> {opp.next_action}
                        </div>
                      </div>

                      {/* Strict Separation: Verified Facts vs Estimates */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 text-[11px]">
                        <div className="rounded-lg border border-emerald-600/25 bg-emerald-50/40 dark:bg-emerald-950/20 px-3 py-2">
                          <span className="font-bold text-emerald-800 dark:text-emerald-300 uppercase font-mono">Verified Facts: </span>
                          <span>{opp.evidence_facts}</span>
                        </div>
                        <div className="rounded-lg border border-amber-600/25 bg-amber-50/40 dark:bg-amber-950/20 px-3 py-2">
                          <span className="font-bold text-amber-800 dark:text-amber-300 uppercase font-mono">Estimate Boundary: </span>
                          <span>{opp.estimate_notes}</span>
                        </div>
                      </div>

                      {isAdmin && opp.stage_index < 8 && (
                        <div className="flex items-center justify-end gap-2 pt-1">
                          {opp.stage_index === 5 && opp.owner_approval_status !== 'approved' ? (
                            <button
                              type="button"
                              onClick={() => setActiveSubTab('governance')}
                              className="h-8 px-3 rounded-lg bg-amber-600 text-white text-xs font-semibold cursor-pointer"
                            >
                              Go to Owner Approval Queue
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={busyAction !== null}
                              onClick={() => handleAdvanceOpportunity(opp)}
                              className={`h-8 px-3.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                                opp.stage_index === 6
                                  ? 'bg-[#174E3F] text-white hover:bg-[#1E6350]'
                                  : 'bg-[#0F291E] text-[#FAF8F3] hover:bg-[#173D2D]'
                              }`}
                            >
                              {opp.stage_index === 4
                                ? 'Stage 6: Submit for Owner Approval'
                                : opp.stage_index === 6
                                  ? 'Stage 8: Verify Customer Payment'
                                  : `Advance -> ${nextStageLabel || 'Next Stage'}`}
                            </button>
                          )}
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            </section>
          </div>
        )}

        {/* TAB 3: SMART CHILDREN A–J & VISUAL FAMILY TREE */}
        {activeSubTab === 'children' && (
          <div className="space-y-6">
            {/* INTERACTIVE VISUAL SVG FAMILY TREE */}
            <section className="rounded-xl bg-white dark:bg-[#131B17] border border-[#141916]/12 dark:border-white/10 p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold">AI WORLD Visual Family Tree</h2>
                  <p className="text-xs text-[#5A635D] dark:text-[#9AA69F]">
                    Click any child node to inspect its identity, mission, tools, permissions, resource limits, KPIs, and status controls.
                  </p>
                </div>
                <span className="text-xs font-mono text-[#5A635D]">
                  Active: {kpis?.active_ai_children ?? 10} · Total: {kpis?.total_children_descendants ?? 10} / 36 max
                </span>
              </div>

              <div className="w-full overflow-x-auto rounded-lg bg-[#0F241B] border border-[#C5A059]/25 p-3">
                <svg
                  viewBox={`0 0 ${treeLayout.width} ${treeLayout.height}`}
                  className="w-full min-w-[780px] h-auto"
                  role="img"
                  aria-label="FINDIT AI WORLD Smart Child Family Tree"
                >
                  {/* Lines */}
                  {treeLayout.nodes.map((n) => {
                    if (!n.parentUid) return null;
                    const p = treeLayout.byUid.get(n.parentUid);
                    if (!p) return null;
                    return (
                      <line
                        key={`edge-${n.uid}`}
                        x1={p.x}
                        y1={p.y + 18}
                        x2={n.x}
                        y2={n.y - 18}
                        stroke="#C5A059"
                        strokeOpacity={0.45}
                        strokeWidth={1.5}
                      />
                    );
                  })}

                  {/* Nodes */}
                  {treeLayout.nodes.map((n) => {
                    const isRoot = n.uid === 'ai_world_root';
                    const isSelected = selectedChildUid === n.uid;
                    const fill = isRoot
                      ? '#C5A059'
                      : n.status === 'active'
                        ? '#174E3F'
                        : n.status === 'pending_approval'
                          ? '#92400E'
                          : '#334155';
                    const stroke = isSelected ? '#FDE68A' : '#286B54';
                    const boxW = isRoot ? 170 : 84;
                    const boxH = 44;
                    return (
                      <g
                        key={n.uid}
                        onClick={() => !isRoot && setSelectedChildUid(n.uid)}
                        className={isRoot ? '' : 'cursor-pointer'}
                      >
                        <rect
                          x={n.x - boxW / 2}
                          y={n.y - boxH / 2}
                          width={boxW}
                          height={boxH}
                          rx={8}
                          fill={fill}
                          stroke={stroke}
                          strokeWidth={isSelected ? 2.5 : 1.2}
                        />
                        <text
                          x={n.x}
                          y={n.y - 3}
                          textAnchor="middle"
                          fontSize={isRoot ? 11 : 10}
                          fontWeight="700"
                          fill={isRoot ? '#0B100D' : '#FAF8F3'}
                        >
                          {n.label}
                        </text>
                        <text
                          x={n.x}
                          y={n.y + 11}
                          textAnchor="middle"
                          fontSize={8}
                          fill={isRoot ? '#1A241E' : '#CFE2DA'}
                        >
                          {n.sub}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>
            </section>

            {/* INSPECTOR + CHILD J ARCHITECT FORM */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Selected Child Inspector */}
              <section className="lg:col-span-7 rounded-xl bg-white dark:bg-[#131B17] border border-[#141916]/12 dark:border-white/10 p-5 space-y-4">
                {selectedChild ? (
                  <>
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="flex items-start gap-3">
                        <div className="w-10 h-10 rounded-lg bg-[#0F291E] text-[#DFC48C] flex items-center justify-center shrink-0">
                          <ChildIconBadge name={selectedChild.icon_name} className="w-5 h-5" />
                        </div>
                        <div>
                          <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono">
                            <span className="px-2 py-0.5 rounded bg-[#174E3F] text-white">{selectedChild.code}</span>
                            <span className="px-2 py-0.5 rounded bg-[#F7F4EE] dark:bg-[#1C2722]">Gen {selectedChild.generation}</span>
                            <span className="px-2 py-0.5 rounded bg-amber-100 dark:bg-amber-950/50 text-amber-900 dark:text-amber-300">
                              {selectedChild.status}
                            </span>
                          </div>
                          <h3 className="text-base font-bold mt-1">{selectedChild.name}</h3>
                        </div>
                      </div>

                      {isAdmin && selectedChild.status !== 'pending_approval' && (
                        <div className="flex items-center gap-1.5">
                          {selectedChild.status !== 'active' && (
                            <button
                              type="button"
                              onClick={() => handleUpdateChildStatus(selectedChild.child_uid, 'active')}
                              className="h-8 px-2.5 rounded bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
                            >
                              Activate
                            </button>
                          )}
                          {selectedChild.status === 'active' && (
                            <button
                              type="button"
                              onClick={() => handleUpdateChildStatus(selectedChild.child_uid, 'paused')}
                              className="h-8 px-2.5 rounded bg-amber-600 text-white text-xs font-semibold cursor-pointer"
                            >
                              Pause
                            </button>
                          )}
                          {selectedChild.status !== 'retired' && (
                            <button
                              type="button"
                              onClick={() => handleUpdateChildStatus(selectedChild.child_uid, 'retired')}
                              className="h-8 px-2.5 rounded border border-red-500/40 text-red-700 dark:text-red-300 text-xs font-semibold cursor-pointer"
                            >
                              Retire (Keep History)
                            </button>
                          )}
                        </div>
                      )}
                    </div>

                    <p className="text-xs leading-relaxed text-[#38423C] dark:text-[#CBD5CF]">{selectedChild.mission}</p>

                    <div className="grid grid-cols-3 gap-2.5 text-xs font-mono">
                      <div className="rounded-lg bg-[#F7F4EE] dark:bg-[#0D1410] p-2.5">
                        <div className="text-[10px] text-[#5A635D]">Confirmed Revenue</div>
                        <div className="font-bold tabular-nums">{usd(selectedChild.revenue_contribution_usd)}</div>
                      </div>
                      <div className="rounded-lg bg-[#F7F4EE] dark:bg-[#0D1410] p-2.5">
                        <div className="text-[10px] text-[#5A635D]">Operating Cost</div>
                        <div className="font-bold tabular-nums">{usd(selectedChild.operating_cost_usd)}</div>
                      </div>
                      <div className="rounded-lg bg-[#F7F4EE] dark:bg-[#0D1410] p-2.5">
                        <div className="text-[10px] text-[#5A635D]">Tasks Completed</div>
                        <div className="font-bold tabular-nums">{selectedChild.tasks_completed}</div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                      <div className="rounded-lg bg-[#F7F4EE] dark:bg-[#0D1410] p-3 space-y-1">
                        <div className="font-semibold">Defined Capabilities</div>
                        <ul className="list-disc pl-4 space-y-0.5">
                          {safeParseList(selectedChild.capabilities_json).map((capItem) => (
                            <li key={capItem}>{capItem}</li>
                          ))}
                        </ul>
                      </div>
                      <div className="rounded-lg bg-[#F7F4EE] dark:bg-[#0D1410] p-3 space-y-1">
                        <div className="font-semibold">Required Tools &amp; KPIs</div>
                        <ul className="list-disc pl-4 space-y-0.5">
                          {safeParseList(selectedChild.required_tools_json).map((toolItem) => (
                            <li key={toolItem}>{toolItem}</li>
                          ))}
                          {safeParseList(selectedChild.kpis_json).map((k) => (
                            <li key={k} className="text-[#174E3F] dark:text-emerald-300">KPI: {k}</li>
                          ))}
                        </ul>
                      </div>
                    </div>

                    <div className="text-[11px] rounded-lg border border-[#141916]/10 dark:border-white/10 p-3 space-y-1">
                      <div><span className="font-semibold">Permissions:</span> {selectedChild.permissions_scope}</div>
                      <div><span className="font-semibold">Resource Limits:</span> {selectedChild.resource_limit_note}</div>
                      <div><span className="font-semibold">Parent Identity:</span> {selectedChild.parent_uid} · Approved By: {selectedChild.approved_by || 'Pending'}</div>
                    </div>
                  </>
                ) : null}
              </section>

              {/* Child J — Smart Child Creation Engine */}
              <section className="lg:col-span-5 rounded-xl bg-white dark:bg-[#131B17] border border-[#141916]/12 dark:border-white/10 p-5 space-y-3">
                <h3 className="text-sm font-bold flex items-center gap-2">
                  <GitFork className="w-4 h-4 text-[#C5A059]" />
                  <span>Child J — Propose New Specialized Child</span>
                </h3>
                <p className="text-xs text-[#5A635D] dark:text-[#9AA69F]">
                  Checks all existing children for overlap first. Every new child requires Owner Approval before activation.
                </p>

                <form onSubmit={handleProposeChild} className="space-y-2.5 text-xs">
                  <select
                    value={childProposalForm.parent_uid}
                    onChange={(e) => setChildProposalForm({ ...childProposalForm, parent_uid: e.target.value })}
                    className="w-full h-9 px-3 rounded border border-[#141916]/15 dark:border-white/15 bg-[#F7F4EE] dark:bg-[#0D1410]"
                  >
                    <option value="ai_world_root">Parent: AI WORLD Root (Gen 1)</option>
                    {activeChildrenList.map((c) => (
                      <option key={c.child_uid} value={c.child_uid}>
                        Parent: {c.name} (Spawns Gen {c.generation + 1})
                      </option>
                    ))}
                  </select>
                  <input
                    required
                    value={childProposalForm.name}
                    onChange={(e) => setChildProposalForm({ ...childProposalForm, name: e.target.value })}
                    placeholder="Unique Child Name (e.g. Diaspora Export Concierge)"
                    className="w-full h-9 px-3 rounded border border-[#141916]/15 dark:border-white/15 bg-[#F7F4EE] dark:bg-[#0D1410]"
                  />
                  <textarea
                    required
                    rows={2}
                    value={childProposalForm.mission}
                    onChange={(e) => setChildProposalForm({ ...childProposalForm, mission: e.target.value })}
                    placeholder="Specific commercial gap & mission"
                    className="w-full p-2.5 rounded border border-[#141916]/15 dark:border-white/15 bg-[#F7F4EE] dark:bg-[#0D1410]"
                  />
                  <input
                    value={childProposalForm.capabilities}
                    onChange={(e) => setChildProposalForm({ ...childProposalForm, capabilities: e.target.value })}
                    placeholder="Capabilities (comma-separated)"
                    className="w-full h-9 px-3 rounded border border-[#141916]/15 dark:border-white/15 bg-[#F7F4EE] dark:bg-[#0D1410]"
                  />
                  <input
                    value={childProposalForm.permissions_scope}
                    onChange={(e) => setChildProposalForm({ ...childProposalForm, permissions_scope: e.target.value })}
                    placeholder="Permissions scope"
                    className="w-full h-9 px-3 rounded border border-[#141916]/15 dark:border-white/15 bg-[#F7F4EE] dark:bg-[#0D1410]"
                  />
                  <button
                    type="submit"
                    disabled={!isAdmin || busyAction !== null}
                    className="w-full h-9 rounded-lg bg-[#174E3F] hover:bg-[#1E6350] text-white font-semibold disabled:opacity-50 cursor-pointer"
                  >
                    Submit Child Proposal for Owner Approval
                  </button>
                </form>
              </section>
            </div>

            {/* CHILD G PERFORMANCE AUDIT FEED */}
            <section className="rounded-xl bg-white dark:bg-[#131B17] border border-[#141916]/12 dark:border-white/10 p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold">Child G — Latest Workforce Performance Audits</h3>
                {isAdmin && (
                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={handleRunAudit}
                    className="h-8 px-3 rounded bg-[#0F291E] text-[#FAF8F3] text-xs font-semibold cursor-pointer"
                  >
                    Run Live Audit Now
                  </button>
                )}
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                {(data?.audits || []).length === 0 ? (
                  <p className="text-[#5A635D]">No performance audits executed yet. Click &ldquo;Run Live Audit Now&rdquo;.</p>
                ) : (
                  (data?.audits || []).slice(0, 12).map((a) => {
                    const ch = childMap.get(a.child_uid);
                    return (
                      <div key={a.audit_uid} className="rounded-lg bg-[#F7F4EE] dark:bg-[#0D1410] border border-[#141916]/10 dark:border-white/10 p-3 space-y-1">
                        <div className="flex items-center justify-between gap-2 font-mono text-[10px]">
                          <span className="font-bold">{ch?.code || a.child_uid}</span>
                          <span className="px-1.5 py-0.5 rounded bg-white dark:bg-[#17211C]">{a.classification} · {a.recommendation}</span>
                        </div>
                        <p>{a.findings}</p>
                      </div>
                    );
                  })
                )}
              </div>
            </section>
          </div>
        )}

        {/* TAB 4: TASKS & REAL EXECUTION */}
        {activeSubTab === 'tasks' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <section className="lg:col-span-4 rounded-xl bg-white dark:bg-[#131B17] border border-[#141916]/12 dark:border-white/10 p-5 space-y-3">
              <h2 className="text-base font-bold">Queue Real Child Task ($0 Budget)</h2>
              <p className="text-xs text-[#5A635D] dark:text-[#9AA69F]">
                Assign a concrete execution step to any active approved child.
              </p>
              <form onSubmit={handleCreateTask} className="space-y-2.5 text-xs">
                <select
                  value={taskForm.child_uid}
                  onChange={(e) => setTaskForm({ ...taskForm, child_uid: e.target.value })}
                  className="w-full h-9 px-3 rounded border border-[#141916]/15 dark:border-white/15 bg-[#F7F4EE] dark:bg-[#0D1410]"
                >
                  {activeChildrenList.map((c) => (
                    <option key={c.child_uid} value={c.child_uid}>{c.name}</option>
                  ))}
                </select>
                <select
                  value={taskForm.opp_uid}
                  onChange={(e) => setTaskForm({ ...taskForm, opp_uid: e.target.value })}
                  className="w-full h-9 px-3 rounded border border-[#141916]/15 dark:border-white/15 bg-[#F7F4EE] dark:bg-[#0D1410]"
                >
                  <option value="">Optional: Link Opportunity</option>
                  {(data?.opportunities || []).map((o) => (
                    <option key={o.opp_uid} value={o.opp_uid}>{o.title.slice(0, 60)}</option>
                  ))}
                </select>
                <input
                  required
                  value={taskForm.title}
                  onChange={(e) => setTaskForm({ ...taskForm, title: e.target.value })}
                  placeholder="Task title"
                  className="w-full h-9 px-3 rounded border border-[#141916]/15 dark:border-white/15 bg-[#F7F4EE] dark:bg-[#0D1410]"
                />
                <textarea
                  required
                  rows={3}
                  value={taskForm.instructions}
                  onChange={(e) => setTaskForm({ ...taskForm, instructions: e.target.value })}
                  placeholder="Concrete deliverable instructions"
                  className="w-full p-2.5 rounded border border-[#141916]/15 dark:border-white/15 bg-[#F7F4EE] dark:bg-[#0D1410]"
                />
                <button
                  type="submit"
                  disabled={!isAdmin || busyAction !== null}
                  className="w-full h-9 rounded-lg bg-[#0F291E] text-[#FAF8F3] font-semibold disabled:opacity-50 cursor-pointer"
                >
                  Queue Task
                </button>
              </form>
            </section>

            <section className="lg:col-span-8 rounded-xl bg-white dark:bg-[#131B17] border border-[#141916]/12 dark:border-white/10 p-5 space-y-3">
              <h2 className="text-base font-bold">Execution Queue &amp; Deliverables ({data?.tasks.length ?? 0})</h2>
              <div className="space-y-3">
                {(data?.tasks || []).length === 0 ? (
                  <p className="text-xs text-[#5A635D]">No tasks queued yet.</p>
                ) : (
                  (data?.tasks || []).map((t) => {
                    const ch = childMap.get(t.child_uid);
                    return (
                      <div
                        key={t.task_uid}
                        className="rounded-lg bg-[#F7F4EE] dark:bg-[#0D1410] border border-[#141916]/10 dark:border-white/10 p-3.5 space-y-2 text-xs"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-white dark:bg-[#16211C] mr-2">
                              {t.status.toUpperCase()}
                            </span>
                            <span className="font-bold">{t.title}</span>
                            <span className="text-[#5A635D] ml-2">({ch?.name || t.child_uid})</span>
                          </div>
                          {isAdmin && t.status === 'queued' && (
                            <button
                              type="button"
                              disabled={busyAction !== null || data?.workforcePaused}
                              onClick={() => handleExecuteTask(t.task_uid)}
                              className="h-8 px-3 rounded bg-[#174E3F] text-white font-semibold disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
                            >
                              Execute Now
                            </button>
                          )}
                        </div>
                        <p className="text-[#4B554F] dark:text-[#B4C0B9]">{t.instructions}</p>
                        {t.result_summary && (
                          <div className="rounded bg-white dark:bg-[#131B17] border border-emerald-600/25 p-2.5 space-y-1">
                            <div className="font-semibold text-emerald-800 dark:text-emerald-300">Execution Result:</div>
                            <p>{t.result_summary}</p>
                            {t.verified_fact_note && (
                              <p className="text-[10px] font-mono text-[#5A635D]">{t.verified_fact_note}</p>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </section>
          </div>
        )}

        {/* TAB 5: OWNER APPROVAL QUEUE & IMMUTABLE ACTIVITY HISTORY */}
        {activeSubTab === 'governance' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
            <section className="rounded-xl bg-white dark:bg-[#131B17] border border-[#141916]/12 dark:border-white/10 p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-bold flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-[#C5A059]" />
                  <span>Owner Approval Queue</span>
                </h2>
                <span className="text-xs font-mono">{kpis?.pending_approvals ?? 0} Pending</span>
              </div>

              {isAdmin && (
                <input
                  type="text"
                  value={decisionNote}
                  onChange={(e) => setDecisionNote(e.target.value)}
                  placeholder="Optional owner decision note (applied when approving/rejecting)"
                  className="w-full h-9 px-3 rounded border border-[#141916]/15 dark:border-white/15 bg-[#F7F4EE] dark:bg-[#0D1410] text-xs"
                />
              )}

              <div className="space-y-3 max-h-[540px] overflow-y-auto">
                {(data?.approvals || []).length === 0 ? (
                  <p className="text-xs text-[#5A635D]">No approval requests queued yet.</p>
                ) : (
                  (data?.approvals || []).map((a) => (
                    <div
                      key={a.approval_uid}
                      className="rounded-lg bg-[#F7F4EE] dark:bg-[#0D1410] border border-[#141916]/10 dark:border-white/10 p-3.5 space-y-2 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2 font-mono text-[10px]">
                        <span className="px-2 py-0.5 rounded bg-[#0F291E] text-[#DFC48C]">{a.approval_type}</span>
                        <span
                          className={`px-2 py-0.5 rounded font-bold ${
                            a.status === 'approved'
                              ? 'bg-emerald-700 text-white'
                              : a.status === 'rejected'
                                ? 'bg-red-800 text-white'
                                : 'bg-amber-600 text-white'
                          }`}
                        >
                          {a.status.toUpperCase()}
                        </span>
                      </div>
                      <div className="font-bold">{a.title}</div>
                      <p className="text-[#4B554F] dark:text-[#B4C0B9]">{a.rationale}</p>
                      <div className="text-[11px] font-mono text-[#5A635D]">
                        Resources: {a.resource_estimate} · Impact: {a.expected_impact}
                      </div>

                      {isAdmin && a.status === 'pending' && (
                        <div className="flex items-center gap-2 pt-1">
                          <button
                            type="button"
                            disabled={busyAction !== null}
                            onClick={() => handleDecideApproval(a.approval_uid, 'approved')}
                            className="inline-flex items-center gap-1 h-8 px-3 rounded bg-[#174E3F] text-white font-semibold cursor-pointer"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Approve</span>
                          </button>
                          <button
                            type="button"
                            disabled={busyAction !== null}
                            onClick={() => handleDecideApproval(a.approval_uid, 'rejected')}
                            className="inline-flex items-center gap-1 h-8 px-3 rounded border border-red-500/40 text-red-700 dark:text-red-300 font-semibold cursor-pointer"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            <span>Reject</span>
                          </button>
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            </section>

            <section className="rounded-xl bg-white dark:bg-[#131B17] border border-[#141916]/12 dark:border-white/10 p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-bold flex items-center gap-2">
                  <History className="w-4 h-4 text-[#6FB5AC]" />
                  <span>Immutable Activity History</span>
                </h2>
                <span className="text-xs font-mono">Never Deleted</span>
              </div>
              <div className="space-y-2 max-h-[560px] overflow-y-auto text-xs">
                {(data?.history || []).map((h) => (
                  <div
                    key={h.act_uid}
                    className="rounded-lg bg-[#F7F4EE] dark:bg-[#0D1410] border border-[#141916]/10 dark:border-white/10 p-3"
                  >
                    <div className="flex items-center justify-between gap-2 text-[10px] font-mono text-[#5A635D]">
                      <span className="font-bold text-[#0F291E] dark:text-[#DFC48C]">{h.actor_name} · {h.action_type}</span>
                      <span>{new Date(h.created_at).toLocaleString()}</span>
                    </div>
                    <p className="mt-1">{h.summary}</p>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}

        {/* SAFETY DISCLAIMER */}
        <footer className="rounded-xl bg-white dark:bg-[#131B17] border border-[#141916]/10 dark:border-white/10 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#5A635D] dark:text-[#9AA69F]">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-3.5 h-3.5 text-[#C5A059] shrink-0" />
            <span>
              Safeguards: Owner approval is mandatory before activating new children, executing commercial outreach, or spending funds.
            </span>
          </div>
          <span className="font-mono">FINDIT AI WORLD · Isolated DB: findit_ai_world.db</span>
        </footer>
      </div>
    </div>
  );
}
