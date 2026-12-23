import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  Activity,
  ArrowLeft,
  CheckCircle2,
  Compass,
  Cpu,
  GitBranch,
  Globe2,
  History,
  Layers,
  Lightbulb,
  Lock,
  Network,
  OctagonAlert,
  Play,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  TrendingUp,
  Wrench,
  XCircle,
} from 'lucide-react';
import type { LanguageCode } from '../types/marketplace';

export interface FinditInfinityPortalProps {
  language: LanguageCode;
  isAdmin: boolean;
  authToken?: string | null;
  onBackToParent: () => void;
  onOpenFindit2070?: () => void;
  onOpenEmpire?: () => void;
  onOpenCivilization?: () => void;
  onOpenAuth?: () => void;
  onNotify?: (msg: string) => void;
}

type InfTab =
  | 'world-map'
  | 'system-factory'
  | 'discovery-invention'
  | 'collective-reality'
  | 'value-evolution'
  | 'trust-governance';

interface InfOverviewPayload {
  ok: boolean;
  platformName: string;
  subtitle: string;
  stopAllAutomations: boolean;
  civilizationPaused: boolean;
  entityTypes: string[];
  ecosystemLiveSummary: {
    parent_marketplace_gmv_etb: number;
    parent_orders_count: number;
    parent_approved_products: number;
    findit_2070_opportunities: number;
    findit_empire_actual_revenue_usd: number;
    findit_empire_actual_expenses_usd: number;
    findit_civilization_knowledge_records: number;
  };
  kpis: {
    powers_active: number;
    map_nodes: number;
    map_edges: number;
    discoveries: number;
    systems_in_lineage: number;
    pending_approvals: number;
    actual_findit_revenue_usd: number;
    actual_expenses_usd: number;
    forecast_pipeline_usd: number;
  };
  powers: Array<{
    power_code: string;
    power_number: number;
    name: string;
    mandate: string;
    safeguard: string;
    status: string;
  }>;
  nodes: Array<Record<string, unknown>>;
  edges: Array<Record<string, unknown>>;
  discoveries: Array<Record<string, unknown>>;
  inventions: Array<Record<string, unknown>>;
  systems: Array<Record<string, unknown>>;
  collectiveLogs: Array<Record<string, unknown>>;
  resourceMatches: Array<Record<string, unknown>>;
  realityMilestones: Array<Record<string, unknown>>;
  approvals: Array<Record<string, unknown>>;
  valueLedger: Array<Record<string, unknown>>;
  evolutionAudits: Array<Record<string, unknown>>;
  auditTrail: Array<Record<string, unknown>>;
}

const fmtUsd = (v: unknown) =>
  `$${Number(v || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const ORIGIN_COLOR: Record<string, string> = {
  'FINDIT Parent': '#10B981',
  'FINDIT 2070': '#F59E0B',
  'FINDIT EMPIRE': '#A855F7',
  'FINDIT CIVILIZATION': '#14B8A6',
  'FINDIT ∞': '#38BDF8',
};

export function FinditInfinityPortal({
  isAdmin,
  authToken,
  onBackToParent,
  onOpenFindit2070,
  onOpenEmpire,
  onOpenCivilization,
  onOpenAuth,
  onNotify,
}: FinditInfinityPortalProps) {
  const [tab, setTab] = useState<InfTab>('world-map');
  const [data, setData] = useState<InfOverviewPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Interactive Living Economic Map selection & filters
  const [entityFilter, setEntityFilter] = useState('ALL');
  const [selectedNodeUid, setSelectedNodeUid] = useState<string | null>(null);

  // Map Node / Edge Forms
  const [nodeType, setNodeType] = useState('OPPORTUNITIES');
  const [nodeLabel, setNodeLabel] = useState('');
  const [nodeSource, setNodeSource] = useState('');
  const [nodeSector, setNodeSector] = useState('Clean Energy');
  const [edgeFrom, setEdgeFrom] = useState('');
  const [edgeTo, setEdgeTo] = useState('');
  const [edgeRel, setEdgeRel] = useState('supplies_solution_for');
  const [edgeNote, setEdgeNote] = useState('');

  // System Factory Forms + Duplicate Check State
  const [sysParentUid, setSysParentUid] = useState('sys_findit_parent');
  const [sysName, setSysName] = useState('');
  const [sysMission, setSysMission] = useState('');
  const [sysPurpose, setSysPurpose] = useState('');
  const [sysUsers, setSysUsers] = useState('');
  const [sysCost, setSysCost] = useState('10');
  const [sysValueModel, setSysValueModel] = useState('');
  const [dupResult, setDupResult] = useState<{
    recommendation: string;
    rationale: string;
    overlaps: Array<{ system: string; reason: string }>;
  } | null>(null);

  // Discovery & Invention Forms
  const [discTitle, setDiscTitle] = useState('');
  const [discGapType, setDiscGapType] = useState('Unmet Human Need');
  const [discSource, setDiscSource] = useState('');
  const [discEvidence, setDiscEvidence] = useState('');
  const [invTitle, setInvTitle] = useState('');
  const [invDomain, setInvDomain] = useState('Manufacturing & Tooling');
  const [invSpec, setInvSpec] = useState('');
  const [invPlan, setInvPlan] = useState('');
  const [invIp, setInvIp] = useState('');

  // Collective, Resource & Reality Forms
  const [colTopic, setColTopic] = useState('');
  const [colOrigin, setColOrigin] = useState('FINDIT 2070');
  const [colReviewer, setColReviewer] = useState('FINDIT CIVILIZATION');
  const [colCritique, setColCritique] = useState('');
  const [resType, setResType] = useState('Manufacturing Capacity');
  const [resSupply, setResSupply] = useState('');
  const [resDemand, setResDemand] = useState('');
  const [resRationale, setResRationale] = useState('');
  const [milTitle, setMilTitle] = useState('');
  const [milStage, setMilStage] = useState('prototype');
  const [milTarget, setMilTarget] = useState('');
  const [verifyNoteMap, setVerifyNoteMap] = useState<Record<string, string>>({});

  // Value Ledger Form
  const [valChild, setValChild] = useState('FINDIT ∞');
  const [valKind, setValKind] = useState<'actual' | 'forecast'>('forecast');
  const [valScope, setValScope] = useState('findit_net_revenue');
  const [valAmount, setValAmount] = useState('');
  const [valDesc, setValDesc] = useState('');
  const [valRef, setValRef] = useState('');

  const notify = useCallback(
    (msg: string) => {
      if (onNotify) onNotify(msg);
    },
    [onNotify],
  );

  const loadOverview = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/infinity/overview', { cache: 'no-store' });
      const json = (await res.json()) as InfOverviewPayload & { error?: string };
      if (!res.ok || !json.ok) {
        setErrorMsg(json.error || 'Unable to load FINDIT ∞.');
      } else {
        setData(json);
        setErrorMsg(null);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Network error loading FINDIT ∞.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  const callAdmin = async <T = Record<string, unknown>>(
    key: string,
    url: string,
    method: 'POST' | 'PATCH',
    body: Record<string, unknown>,
    okMsg?: string,
  ): Promise<T | null> => {
    if (!authToken) {
      notify('Please sign in with an administrator account to authorize operations.');
      if (onOpenAuth) onOpenAuth();
      return null;
    }
    setBusyKey(key);
    try {
      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify(body),
      });
      const json = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string } & T;
      if (!res.ok || !json.ok) {
        notify(json.error || 'Request rejected.');
        return null;
      }
      if (okMsg) notify(okMsg);
      await loadOverview();
      return json;
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Network error.');
      return null;
    } finally {
      setBusyKey(null);
    }
  };

  if (loading && !data) {
    return (
      <div className="min-h-[70vh] bg-[#060A10] text-slate-100 flex items-center justify-center p-10">
        <div className="flex items-center gap-3 text-sm font-mono text-sky-400">
          <RefreshCw className="w-4 h-4 animate-spin" />
          <span>Initializing FINDIT ∞ World Engine...</span>
        </div>
      </div>
    );
  }

  if (errorMsg || !data) {
    return (
      <div className="min-h-[60vh] bg-[#060A10] text-slate-100 flex flex-col items-center justify-center p-10 text-center space-y-4">
        <p className="text-rose-400 text-sm">{errorMsg || 'FINDIT ∞ unavailable.'}</p>
        <button type="button" onClick={() => void loadOverview()} className="px-4 py-2 rounded-lg bg-sky-400 text-slate-950 font-semibold text-xs">
          Retry
        </button>
      </div>
    );
  }

  const visibleNodes = data.nodes.filter((n) => entityFilter === 'ALL' || String(n.entity_type) === entityFilter);
  const selectedNode = data.nodes.find((n) => String(n.node_uid) === selectedNodeUid) || visibleNodes[0] || null;
  const selectedEdges = selectedNode
    ? data.edges.filter(
        (e) =>
          String(e.from_node_uid) === String(selectedNode.node_uid) ||
          String(e.to_node_uid) === String(selectedNode.node_uid),
      )
    : [];

  const navTabs: Array<{ id: InfTab; label: string; icon: typeof Network }> = [
    { id: 'world-map', label: 'Living Economic Map & 10 Powers', icon: Network },
    { id: 'system-factory', label: 'System Creation Factory', icon: Cpu },
    { id: 'discovery-invention', label: 'Discovery & Invention', icon: Lightbulb },
    { id: 'collective-reality', label: 'Collective, Resource & Reality', icon: Layers },
    { id: 'value-evolution', label: 'Value & Evolution', icon: TrendingUp },
    { id: 'trust-governance', label: 'Governance & Audit', icon: ShieldCheck },
  ];

  return (
    <div className="min-h-screen bg-[#060A10] text-slate-100">
      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 py-7 space-y-7">
        {/* Global STOP ALL AUTOMATIONS Banner if active */}
        {data.stopAllAutomations && (
          <div className="rounded-lg border border-rose-500/60 bg-rose-950/50 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-rose-200 text-xs font-medium">
              <OctagonAlert className="w-4 h-4 text-rose-400 shrink-0" />
              <span>
                GLOBAL EMERGENCY STOP ACTIVE: All automated world-sync loops, factory creation spawns, and Civilization research automations are halted.
              </span>
            </div>
            {isAdmin && (
              <button
                type="button"
                disabled={busyKey === 'stop_all'}
                onClick={() =>
                  void callAdmin(
                    'stop_all',
                    '/api/infinity/admin/stop-all',
                    'POST',
                    { stop: false },
                    'Global automations resumed cleanly.',
                  )
                }
                className="px-3.5 py-1.5 rounded-md bg-emerald-400 text-slate-950 font-semibold text-xs whitespace-nowrap shrink-0 cursor-pointer"
              >
                Resume Automations
              </button>
            )}
          </div>
        )}

        {/* Sovereign Child No. 3 Header */}
        <header className="border-b border-white/10 pb-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-slate-400">
              <button
                type="button"
                onClick={onBackToParent}
                className="inline-flex items-center gap-1.5 text-emerald-400 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                FINDIT Parent
              </button>
              <span aria-hidden="true">/</span>
              {onOpenFindit2070 && (
                <>
                  <button type="button" onClick={onOpenFindit2070} className="hover:text-amber-300 transition-colors cursor-pointer">
                    Child 1: FINDIT 2070
                  </button>
                  <span aria-hidden="true">/</span>
                </>
              )}
              {onOpenEmpire && (
                <>
                  <button type="button" onClick={onOpenEmpire} className="hover:text-purple-300 transition-colors cursor-pointer">
                    Child 2: FINDIT EMPIRE
                  </button>
                  <span aria-hidden="true">/</span>
                </>
              )}
              {onOpenCivilization && (
                <>
                  <button type="button" onClick={onOpenCivilization} className="hover:text-teal-300 transition-colors cursor-pointer">
                    FINDIT CIVILIZATION
                  </button>
                  <span aria-hidden="true">/</span>
                </>
              )}
              <span className="text-sky-400 font-semibold">Child 3: FINDIT ∞</span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
              FINDIT ∞ — The World Engine
            </h1>
            <p className="text-sm text-slate-300 max-w-3xl">{data.subtitle}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              disabled={!isAdmin || busyKey === 'stop_all'}
              onClick={() =>
                void callAdmin(
                  'stop_all',
                  '/api/infinity/admin/stop-all',
                  'POST',
                  { stop: !data.stopAllAutomations },
                  !data.stopAllAutomations ? 'STOP ALL AUTOMATIONS activated.' : 'Automations resumed.',
                )
              }
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg font-semibold text-xs whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-45 ${
                data.stopAllAutomations
                  ? 'bg-emerald-500 text-slate-950 hover:bg-emerald-400'
                  : 'bg-rose-600 text-white hover:bg-rose-500'
              }`}
            >
              <ShieldAlert className="w-3.5 h-3.5" />
              {data.stopAllAutomations ? 'Resume All Automations' : 'STOP ALL AUTOMATIONS'}
            </button>
            <button
              type="button"
              onClick={() => void loadOverview()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-white/15 text-slate-200 hover:border-sky-400 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Refresh
            </button>
          </div>
        </header>

        {/* Precision Telemetry KPI Strip */}
        <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {[
            { label: 'Fundamental Powers', val: `${data.kpis.powers_active}` },
            { label: 'Economic Map Nodes', val: `${data.kpis.map_nodes}` },
            { label: 'Economic Relationships', val: `${data.kpis.map_edges}` },
            { label: 'Systems in Lineage', val: `${data.kpis.systems_in_lineage}` },
            { label: 'Pending Human Approvals', val: `${data.kpis.pending_approvals}` },
            { label: 'Actual FINDIT Revenue', val: fmtUsd(data.kpis.actual_findit_revenue_usd) },
          ].map((k) => (
            <div key={k.label} className="rounded-lg border border-white/10 bg-[#0D131D] p-4">
              <p className="text-xs text-slate-400">{k.label}</p>
              <p className="text-xl font-mono font-bold text-white tabular-nums mt-1">{k.val}</p>
            </div>
          ))}
        </section>

        {/* Workspace Navigation Tabs */}
        <nav aria-label="FINDIT ∞ Navigation" className="flex flex-wrap items-center gap-1 p-1 bg-[#0D131D] border border-white/10 rounded-lg">
          {navTabs.map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active ? 'bg-sky-400 text-slate-950 font-semibold' : 'text-slate-300 hover:text-white hover:bg-white/5'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {t.label}
              </button>
            );
          })}
        </nav>

        {!isAdmin && (
          <div className="rounded-lg border border-amber-400/30 bg-amber-950/20 px-4 py-3 flex items-center justify-between gap-3 text-xs text-amber-200">
            <span className="flex items-center gap-2">
              <Lock className="w-4 h-4 shrink-0" />
              Read-only World Engine telemetry. Sign in as system administrator to sync maps, spawn sandbox systems, or approve deployments.
            </span>
            {onOpenAuth && (
              <button type="button" onClick={onOpenAuth} className="px-3 py-1.5 rounded-md bg-amber-400 text-slate-950 font-semibold whitespace-nowrap shrink-0 cursor-pointer">
                Sign In
              </button>
            )}
          </div>
        )}

        {/* TAB 1: LIVING GLOBAL ECONOMIC MAP & 10 FUNDAMENTAL POWERS */}
        {tab === 'world-map' && (
          <div className="space-y-8">
            <div className="grid lg:grid-cols-3 gap-6">
              {/* Interactive SVG Knowledge Graph */}
              <div className="lg:col-span-2 rounded-lg border border-white/10 bg-[#0D131D] p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h2 className="font-display text-lg font-semibold text-white">Living Global Economic Map</h2>
                    <p className="text-xs text-slate-400">Click any node to inspect verified cross-ecosystem relationships, reliability, and source origin.</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <select
                      value={entityFilter}
                      onChange={(e) => setEntityFilter(e.target.value)}
                      className="px-2.5 py-1.5 rounded-lg border border-white/10 bg-[#060A10] text-xs text-white"
                    >
                      <option value="ALL">All 14 Entity Types</option>
                      {data.entityTypes.map((et) => (
                        <option key={et} value={et}>
                          {et}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      disabled={!isAdmin || busyKey === 'sync_map'}
                      onClick={() =>
                        void callAdmin('sync_map', '/api/infinity/admin/map/sync', 'POST', {}, 'Living Economic Map synced from all FINDIT databases.')
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-400 text-slate-950 font-semibold text-xs whitespace-nowrap shrink-0 disabled:opacity-45 cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      Sync Live Ecosystem
                    </button>
                  </div>
                </div>

                {/* SVG Graph Stage */}
                <div className="rounded-lg border border-white/10 bg-[#060A10] relative overflow-hidden">
                  <svg viewBox="0 0 800 420" className="w-full h-[360px] block select-none">
                    {/* Subtle coordinate grid */}
                    <defs>
                      <pattern id="inf-grid" width="40" height="40" patternUnits="userSpaceOnUse">
                        <path d="M 40 0 L 0 0 0 40" fill="none" stroke="rgba(148,163,184,0.06)" strokeWidth="1" />
                      </pattern>
                    </defs>
                    <rect width="800" height="420" fill="url(#inf-grid)" />

                    {/* Edges */}
                    {data.edges.map((ed) => {
                      const fromN = visibleNodes.find((n) => String(n.node_uid) === String(ed.from_node_uid));
                      const toN = visibleNodes.find((n) => String(n.node_uid) === String(ed.to_node_uid));
                      if (!fromN || !toN) return null;
                      const x1 = Number(fromN.pos_x || 50) * 7.6 + 20;
                      const y1 = Number(fromN.pos_y || 50) * 3.8 + 20;
                      const x2 = Number(toN.pos_x || 50) * 7.6 + 20;
                      const y2 = Number(toN.pos_y || 50) * 3.8 + 20;
                      const highlighted =
                        selectedNode &&
                        (String(selectedNode.node_uid) === String(fromN.node_uid) ||
                          String(selectedNode.node_uid) === String(toN.node_uid));
                      return (
                        <line
                          key={String(ed.edge_uid)}
                          x1={x1}
                          y1={y1}
                          x2={x2}
                          y2={y2}
                          stroke={highlighted ? '#38BDF8' : 'rgba(148,163,184,0.22)'}
                          strokeWidth={highlighted ? 2 : 1}
                        />
                      );
                    })}

                    {/* Nodes */}
                    {visibleNodes.map((n) => {
                      const cx = Number(n.pos_x || 50) * 7.6 + 20;
                      const cy = Number(n.pos_y || 50) * 3.8 + 20;
                      const isSel = selectedNode && String(selectedNode.node_uid) === String(n.node_uid);
                      const color = ORIGIN_COLOR[String(n.ecosystem_origin)] || '#38BDF8';
                      return (
                        <g
                          key={String(n.node_uid)}
                          onClick={() => setSelectedNodeUid(String(n.node_uid))}
                          className="cursor-pointer"
                        >
                          <circle
                            cx={cx}
                            cy={cy}
                            r={isSel ? 12 : 8}
                            fill={color}
                            stroke={isSel ? '#FFFFFF' : '#060A10'}
                            strokeWidth={isSel ? 2.5 : 1.5}
                          />
                          <text
                            x={cx}
                            y={cy + 20}
                            textAnchor="middle"
                            fill="#CBD5E1"
                            fontSize="9"
                            fontFamily="monospace"
                          >
                            {String(n.label).slice(0, 22)}
                          </text>
                        </g>
                      );
                    })}
                  </svg>
                </div>

                {/* Origin Color Legend (plain text, zero pills) */}
                <div className="flex flex-wrap items-center gap-5 text-xs text-slate-400">
                  {Object.entries(ORIGIN_COLOR).map(([origin, color]) => (
                    <span key={origin} className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-sm inline-block" style={{ backgroundColor: color }} aria-hidden="true" />
                      <span>{origin}</span>
                    </span>
                  ))}
                </div>
              </div>

              {/* Right Column: Node Inspector + Add Entity Node & Edge */}
              <div className="space-y-5">
                <div className="rounded-lg border border-white/10 bg-[#0D131D] p-5 space-y-2.5">
                  <p className="text-xs font-mono text-sky-400">Inspector · Selected Map Node</p>
                  {selectedNode ? (
                    <>
                      <h3 className="text-base font-semibold text-white">{String(selectedNode.label)}</h3>
                      <div className="text-xs text-slate-400 space-x-2">
                        <span>{String(selectedNode.entity_type)}</span>
                        <span aria-hidden="true">·</span>
                        <span>{String(selectedNode.ecosystem_origin)}</span>
                        <span aria-hidden="true">·</span>
                        <span>Reliability {Number(selectedNode.reliability_score || 0)}%</span>
                      </div>
                      <p className="text-xs text-slate-300 leading-relaxed">{String(selectedNode.summary || selectedNode.sector)}</p>
                      <div className="text-xs text-slate-400 pt-2 border-t border-white/10 font-mono space-y-1">
                        <p>Source: {String(selectedNode.source_ref)}</p>
                        <p>Observed: {String(selectedNode.observed_date)} · {String(selectedNode.verification_status)}</p>
                        <p>Linked Edges: {selectedEdges.length}</p>
                      </div>
                    </>
                  ) : (
                    <p className="text-xs text-slate-400">No node selected.</p>
                  )}
                </div>

                <form
                  onSubmit={async (e: FormEvent) => {
                    e.preventDefault();
                    const res = await callAdmin(
                      'add_node',
                      '/api/infinity/admin/map/nodes',
                      'POST',
                      { entity_type: nodeType, label: nodeLabel, source_ref: nodeSource, sector: nodeSector },
                      'Node added to Living Global Economic Map.',
                    );
                    if (res) {
                      setNodeLabel('');
                      setNodeSource('');
                    }
                  }}
                  className="rounded-lg border border-white/10 bg-[#0D131D] p-5 space-y-2.5"
                >
                  <h3 className="text-sm font-semibold text-white">Add Verified Map Entity</h3>
                  <select value={nodeType} onChange={(e) => setNodeType(e.target.value)} className="w-full rounded-lg border border-white/10 bg-[#060A10] px-3 py-2 text-xs text-white">
                    {data.entityTypes.map((et) => (
                      <option key={et} value={et}>
                        {et}
                      </option>
                    ))}
                  </select>
                  <input value={nodeLabel} onChange={(e) => setNodeLabel(e.target.value)} placeholder="Entity label (e.g. Dire Dawa Solar Factory)" className="w-full rounded-lg border border-white/10 bg-[#060A10] px-3 py-2 text-xs text-white" />
                  <div className="grid grid-cols-2 gap-2">
                    <input value={nodeSector} onChange={(e) => setNodeSector(e.target.value)} placeholder="Sector" className="rounded-lg border border-white/10 bg-[#060A10] px-3 py-2 text-xs text-white" />
                    <input value={nodeSource} onChange={(e) => setNodeSource(e.target.value)} placeholder="Source citation" className="rounded-lg border border-white/10 bg-[#060A10] px-3 py-2 text-xs text-white" />
                  </div>
                  <button type="submit" disabled={!isAdmin || busyKey === 'add_node'} className="w-full rounded-lg bg-sky-400 hover:bg-sky-300 text-slate-950 font-semibold text-xs py-2 disabled:opacity-45 cursor-pointer">
                    Add Node
                  </button>
                </form>

                <form
                  onSubmit={async (e: FormEvent) => {
                    e.preventDefault();
                    const res = await callAdmin(
                      'add_edge',
                      '/api/infinity/admin/map/edges',
                      'POST',
                      { from_node_uid: edgeFrom, to_node_uid: edgeTo, relation_type: edgeRel, evidence_note: edgeNote },
                      'Relationship edge connected cleanly.',
                    );
                    if (res) setEdgeNote('');
                  }}
                  className="rounded-lg border border-white/10 bg-[#0D131D] p-5 space-y-2.5"
                >
                  <h3 className="text-sm font-semibold text-white">Connect Economic Relationship</h3>
                  <select value={edgeFrom} onChange={(e) => setEdgeFrom(e.target.value)} className="w-full rounded-lg border border-white/10 bg-[#060A10] px-3 py-2 text-xs text-white">
                    <option value="">From Node...</option>
                    {data.nodes.map((n) => (
                      <option key={`from_${String(n.node_uid)}`} value={String(n.node_uid)}>
                        {String(n.entity_type)}: {String(n.label).slice(0, 42)}
                      </option>
                    ))}
                  </select>
                  <select value={edgeTo} onChange={(e) => setEdgeTo(e.target.value)} className="w-full rounded-lg border border-white/10 bg-[#060A10] px-3 py-2 text-xs text-white">
                    <option value="">To Node...</option>
                    {data.nodes.map((n) => (
                      <option key={`to_${String(n.node_uid)}`} value={String(n.node_uid)}>
                        {String(n.entity_type)}: {String(n.label).slice(0, 42)}
                      </option>
                    ))}
                  </select>
                  <input value={edgeRel} onChange={(e) => setEdgeRel(e.target.value)} placeholder="Relation (e.g. manufactures_for)" className="w-full rounded-lg border border-white/10 bg-[#060A10] px-3 py-2 text-xs text-white" />
                  <input value={edgeNote} onChange={(e) => setEdgeNote(e.target.value)} placeholder="Evidence linking these nodes" className="w-full rounded-lg border border-white/10 bg-[#060A10] px-3 py-2 text-xs text-white" />
                  <button type="submit" disabled={!isAdmin || busyKey === 'add_edge'} className="w-full rounded-lg border border-sky-400/50 text-sky-300 hover:bg-sky-400/10 font-semibold text-xs py-2 disabled:opacity-45 cursor-pointer">
                    Link Nodes
                  </button>
                </form>
              </div>
            </div>

            {/* 10 Fundamental Powers Grid */}
            <section className="space-y-4">
              <h2 className="font-display text-lg font-semibold text-white">The Ten Fundamental Powers of FINDIT ∞</h2>
              <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-3">
                {data.powers.map((p) => (
                  <div key={p.power_code} className="rounded-lg border border-white/10 bg-[#0D131D] p-4 space-y-1.5">
                    <p className="text-xs font-mono text-sky-400">{String(p.power_number).padStart(2, '0')}. {p.power_code}</p>
                    <h3 className="text-sm font-semibold text-white">{p.name}</h3>
                    <p className="text-xs text-slate-300 leading-relaxed">{p.mandate}</p>
                    <p className="text-xs text-amber-300/90 pt-1.5 border-t border-white/10">{p.safeguard}</p>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}

        {/* TAB 2: FINDIT SYSTEM CREATION FACTORY */}
        {tab === 'system-factory' && (
          <div className="grid lg:grid-cols-3 gap-6">
            {/* Existing Lineage Hierarchy & Sandbox Controls */}
            <div className="lg:col-span-2 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="font-display text-lg font-semibold text-white">Parent → Child → Grandchild Lineage ({data.systems.length})</h2>
                  <p className="text-xs text-slate-400">No arbitrary cap. Every proposed system passes duplicate screening, automated sandbox tests, and human approval before deployment.</p>
                </div>
              </div>

              <div className="space-y-3">
                {data.systems.map((sys) => {
                  const status = String(sys.lifecycle_status);
                  return (
                    <div key={String(sys.system_uid)} className="rounded-lg border border-white/10 bg-[#0D131D] p-5 space-y-2.5">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-slate-400">
                          <GitBranch className="w-3.5 h-3.5 text-sky-400" />
                          <span>Depth {Number(sys.generation_depth || 0)}</span>
                          <span aria-hidden="true">·</span>
                          <span>{String(sys.classification)}</span>
                          <span aria-hidden="true">·</span>
                          <span className={status === 'authorized_deployed' ? 'text-emerald-400' : 'text-amber-300'}>
                            {status}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">${Number(sys.estimated_monthly_cost_usd || 0)}/mo est.</span>
                        </div>

                        {isAdmin && status === 'sandbox_draft' && (
                          <button
                            type="button"
                            disabled={busyKey === `test_${String(sys.system_uid)}`}
                            onClick={() =>
                              void callAdmin(
                                `test_${String(sys.system_uid)}`,
                                `/api/infinity/admin/factory/${String(sys.system_uid)}/test`,
                                'POST',
                                {},
                                'Automated sandbox tests completed cleanly.',
                              )
                            }
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-sky-400 text-slate-950 font-semibold text-xs whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            <Play className="w-3 h-3" />
                            Run Automated Tests &amp; Queue Approval
                          </button>
                        )}
                      </div>

                      <h3 className="text-base font-semibold text-white">{String(sys.system_name)}</h3>
                      <p className="text-xs text-slate-300">{String(sys.mission)}</p>
                      <div className="grid sm:grid-cols-3 gap-2 pt-2 border-t border-white/10 text-xs text-slate-400">
                        <p>Database: {String(sys.database_blueprint)}</p>
                        <p>API: {String(sys.api_blueprint)}</p>
                        <p>Duplicate Check: {String(sys.duplicate_check_report)}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Child / Grandchild Creation Studio */}
            <form
              onSubmit={async (e: FormEvent) => {
                e.preventDefault();
                const res = await callAdmin(
                  'prop_sys',
                  '/api/infinity/admin/factory/propose',
                  'POST',
                  {
                    parent_system_uid: sysParentUid,
                    system_name: sysName,
                    mission: sysMission,
                    unique_purpose: sysPurpose,
                    target_users: sysUsers,
                    estimated_monthly_cost_usd: Number(sysCost || 0),
                    value_model: sysValueModel,
                  },
                  'Created isolated sandbox draft in System Creation Factory.',
                );
                if (res) {
                  setSysName('');
                  setSysMission('');
                  setSysPurpose('');
                  setDupResult(null);
                }
              }}
              className="rounded-lg border border-white/10 bg-[#0D131D] p-5 space-y-3 self-start"
            >
              <p className="text-xs font-mono text-sky-400">04. Child Creation Studio</p>
              <h3 className="font-display text-base font-semibold text-white">Design New Child or Grandchild</h3>
              <select value={sysParentUid} onChange={(e) => setSysParentUid(e.target.value)} className="w-full rounded-lg border border-white/10 bg-[#060A10] px-3 py-2 text-xs text-white">
                {data.systems.map((s) => (
                  <option key={String(s.system_uid)} value={String(s.system_uid)}>
                    Parent: {String(s.system_name)}
                  </option>
                ))}
              </select>
              <input value={sysName} onChange={(e) => setSysName(e.target.value)} placeholder="System name (e.g. FINDIT AgriLogistics Grid)" className="w-full rounded-lg border border-white/10 bg-[#060A10] px-3 py-2 text-xs text-white" />
              <textarea rows={2} value={sysMission} onChange={(e) => setSysMission(e.target.value)} placeholder="Core mission statement" className="w-full rounded-lg border border-white/10 bg-[#060A10] px-3 py-2 text-xs text-white" />
              <textarea rows={2} value={sysPurpose} onChange={(e) => setSysPurpose(e.target.value)} placeholder="Unique purpose not solved by existing children" className="w-full rounded-lg border border-white/10 bg-[#060A10] px-3 py-2 text-xs text-white" />
              <div className="grid grid-cols-2 gap-2">
                <input value={sysUsers} onChange={(e) => setSysUsers(e.target.value)} placeholder="Target users" className="rounded-lg border border-white/10 bg-[#060A10] px-3 py-2 text-xs text-white" />
                <input type="number" min="0" value={sysCost} onChange={(e) => setSysCost(e.target.value)} placeholder="Est. $/mo" className="rounded-lg border border-white/10 bg-[#060A10] px-3 py-2 text-xs text-white tabular-nums" />
              </div>
              <input value={sysValueModel} onChange={(e) => setSysValueModel(e.target.value)} placeholder="Revenue or efficiency value model" className="w-full rounded-lg border border-white/10 bg-[#060A10] px-3 py-2 text-xs text-white" />

              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={!isAdmin || busyKey === 'dup_check'}
                  onClick={async () => {
                    const out = await callAdmin<{ recommendation: string; rationale: string; overlaps: Array<{ system: string; reason: string }> }>(
                      'dup_check',
                      '/api/infinity/admin/factory/check-duplicates',
                      'POST',
                      { system_name: sysName, unique_purpose: sysPurpose },
                    );
                    if (out) setDupResult(out);
                  }}
                  className="flex-1 rounded-lg border border-white/15 text-slate-200 hover:border-sky-400 text-xs font-medium py-2 disabled:opacity-45 cursor-pointer"
                >
                  Check Duplicates
                </button>
                <button
                  type="submit"
                  disabled={!isAdmin || busyKey === 'prop_sys'}
                  className="flex-1 rounded-lg bg-sky-400 hover:bg-sky-300 text-slate-950 font-semibold text-xs py-2 disabled:opacity-45 cursor-pointer"
                >
                  Create Sandbox
                </button>
              </div>

              {dupResult && (
                <div className="rounded-md border border-white/10 bg-[#060A10] p-3 text-xs space-y-1">
                  <p className="font-mono text-sky-400">Recommended Tier: {dupResult.recommendation}</p>
                  <p className="text-slate-300">{dupResult.rationale}</p>
                  {dupResult.overlaps.map((o, i) => (
                    <p key={i} className="text-amber-300">Overlap with {o.system}: {o.reason}</p>
                  ))}
                </div>
              )}
            </form>
          </div>
        )}

        {/* TAB 3: UNIVERSAL DISCOVERY & INVENTION LAB */}
        {tab === 'discovery-invention' && (
          <div className="grid lg:grid-cols-2 gap-6">
            <div className="space-y-4">
              <h2 className="font-display text-lg font-semibold text-white">Universal Discovery Engine ({data.discoveries.length})</h2>
              <form
                onSubmit={async (e: FormEvent) => {
                  e.preventDefault();
                  const ok = await callAdmin(
                    'add_disc',
                    '/api/infinity/admin/discoveries',
                    'POST',
                    { title: discTitle, gap_type: discGapType, source_ref: discSource, evidence_summary: discEvidence },
                    'Evidence-backed discovery recorded.',
                  );
                  if (ok) {
                    setDiscTitle('');
                    setDiscSource('');
                    setDiscEvidence('');
                  }
                }}
                className="rounded-lg border border-white/10 bg-[#0D131D] p-4 space-y-2.5"
              >
                <input value={discTitle} onChange={(e) => setDiscTitle(e.target.value)} placeholder="Unmet need, shortage, or supply gap title" className="w-full rounded-lg border border-white/10 bg-[#060A10] px-3 py-2 text-xs text-white" />
                <div className="grid grid-cols-2 gap-2">
                  <input value={discGapType} onChange={(e) => setDiscGapType(e.target.value)} placeholder="Gap classification" className="rounded-lg border border-white/10 bg-[#060A10] px-3 py-2 text-xs text-white" />
                  <input value={discSource} onChange={(e) => setDiscSource(e.target.value)} placeholder="Evidence source" className="rounded-lg border border-white/10 bg-[#060A10] px-3 py-2 text-xs text-white" />
                </div>
                <textarea rows={2} value={discEvidence} onChange={(e) => setDiscEvidence(e.target.value)} placeholder="Verifiable evidence (never present speculation as fact)..." className="w-full rounded-lg border border-white/10 bg-[#060A10] px-3 py-2 text-xs text-white" />
                <button type="submit" disabled={!isAdmin || busyKey === 'add_disc'} className="w-full rounded-lg bg-sky-400 text-slate-950 font-semibold text-xs py-2 disabled:opacity-45 cursor-pointer">
                  Record Discovery
                </button>
              </form>

              <div className="space-y-2.5">
                {data.discoveries.length === 0 ? (
                  <p className="text-xs text-slate-400">No unmet-need discoveries logged yet.</p>
                ) : (
                  data.discoveries.map((d) => (
                    <div key={String(d.disc_uid)} className="rounded-lg border border-white/10 bg-[#0D131D] p-4 space-y-1 text-xs">
                      <div className="text-slate-400 font-mono">
                        {String(d.gap_type)} · Demand {Number(d.demand_score)} · Feasibility {Number(d.feasibility_score)} · Risk {Number(d.risk_score)}
                      </div>
                      <h3 className="text-sm font-semibold text-white">{String(d.title)}</h3>
                      <p className="text-slate-300">{String(d.evidence_summary)}</p>
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        <p className="text-slate-500">Source: {String(d.source_ref)}</p>
                        {isAdmin && (
                          <button
                            type="button"
                            disabled={busyKey === `to_emp_disc_${String(d.disc_uid)}`}
                            onClick={() =>
                              void callAdmin(
                                `to_emp_disc_${String(d.disc_uid)}`,
                                '/api/infinity/admin/bridge/to-empire',
                                'POST',
                                { source_platform: 'infinity_discovery', uid: String(d.disc_uid) },
                                'Discovery submitted to FINDIT EMPIRE Venture Studio (pending human approval).',
                              )
                            }
                            className="px-2.5 py-1 rounded border border-amber-400/40 text-amber-300 hover:bg-amber-400/10 font-medium whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-45"
                          >
                            Propose as EMPIRE Venture
                          </button>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="space-y-4">
              <h2 className="font-display text-lg font-semibold text-white">Invention &amp; Solution Engine ({data.inventions.length})</h2>
              <form
                onSubmit={async (e: FormEvent) => {
                  e.preventDefault();
                  const ok = await callAdmin(
                    'add_inv',
                    '/api/infinity/admin/inventions',
                    'POST',
                    { title: invTitle, domain: invDomain, technical_spec: invSpec, prototype_plan: invPlan, comparable_ip_notes: invIp },
                    'Invention specification saved cleanly.',
                  );
                  if (ok) {
                    setInvTitle('');
                    setInvSpec('');
                    setInvPlan('');
                    setInvIp('');
                  }
                }}
                className="rounded-lg border border-white/10 bg-[#0D131D] p-4 space-y-2.5"
              >
                <div className="grid grid-cols-2 gap-2">
                  <input value={invTitle} onChange={(e) => setInvTitle(e.target.value)} placeholder="Invention concept" className="rounded-lg border border-white/10 bg-[#060A10] px-3 py-2 text-xs text-white" />
                  <input value={invDomain} onChange={(e) => setInvDomain(e.target.value)} placeholder="Domain" className="rounded-lg border border-white/10 bg-[#060A10] px-3 py-2 text-xs text-white" />
                </div>
                <textarea rows={2} value={invSpec} onChange={(e) => setInvSpec(e.target.value)} placeholder="Technical specification & architecture" className="w-full rounded-lg border border-white/10 bg-[#060A10] px-3 py-2 text-xs text-white" />
                <input value={invPlan} onChange={(e) => setInvPlan(e.target.value)} placeholder="Prototype development roadmap" className="w-full rounded-lg border border-white/10 bg-[#060A10] px-3 py-2 text-xs text-white" />
                <input value={invIp} onChange={(e) => setInvIp(e.target.value)} placeholder="Comparable inventions & IP conflict note" className="w-full rounded-lg border border-white/10 bg-[#060A10] px-3 py-2 text-xs text-white" />
                <button type="submit" disabled={!isAdmin || busyKey === 'add_inv'} className="w-full rounded-lg bg-sky-400 text-slate-950 font-semibold text-xs py-2 disabled:opacity-45 cursor-pointer">
                  Save Invention Blueprint
                </button>
              </form>

              <div className="space-y-2.5">
                {data.inventions.length === 0 ? (
                  <p className="text-xs text-slate-400">No invention specifications logged yet.</p>
                ) : (
                  data.inventions.map((inv) => (
                    <div key={String(inv.inv_uid)} className="rounded-lg border border-white/10 bg-[#0D131D] p-4 space-y-1 text-xs">
                      <div className="text-sky-400 font-mono">{String(inv.domain)} · {String(inv.status)}</div>
                      <h3 className="text-sm font-semibold text-white">{String(inv.title)}</h3>
                      <p className="text-slate-300">{String(inv.technical_spec)}</p>
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        <p className="text-amber-300/90">IP Check: {String(inv.comparable_ip_notes)}</p>
                        {isAdmin && (
                          <button
                            type="button"
                            disabled={busyKey === `to_emp_inv_${String(inv.inv_uid)}`}
                            onClick={() =>
                              void callAdmin(
                                `to_emp_inv_${String(inv.inv_uid)}`,
                                '/api/infinity/admin/bridge/to-empire',
                                'POST',
                                { source_platform: 'infinity_invention', uid: String(inv.inv_uid) },
                                'Invention submitted to FINDIT EMPIRE Venture Studio (pending human approval).',
                              )
                            }
                            className="px-2.5 py-1 rounded border border-amber-400/40 text-amber-300 hover:bg-amber-400/10 font-medium whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-45"
                          >
                            Propose as EMPIRE Venture
                          </button>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: COLLECTIVE INTELLIGENCE, RESOURCE EXCHANGE & REALITY ENGINE */}
        {tab === 'collective-reality' && (
          <div className="grid lg:grid-cols-3 gap-6">
            {/* Collective Intelligence Peer Critique */}
            <div className="rounded-lg border border-white/10 bg-[#0D131D] p-5 space-y-4">
              <h2 className="font-display text-base font-semibold text-white flex items-center gap-2">
                <Globe2 className="w-4 h-4 text-sky-400" />
                05. Collective Intelligence
              </h2>
              <form
                onSubmit={async (e: FormEvent) => {
                  e.preventDefault();
                  const ok = await callAdmin(
                    'add_col',
                    '/api/infinity/admin/collective/critique',
                    'POST',
                    { topic: colTopic, origin_entity: colOrigin, reviewer_entity: colReviewer, critique_summary: colCritique },
                    'Peer critique & consensus log saved.',
                  );
                  if (ok) {
                    setColTopic('');
                    setColCritique('');
                  }
                }}
                className="space-y-2"
              >
                <input value={colTopic} onChange={(e) => setColTopic(e.target.value)} placeholder="Proposal / Topic under review" className="w-full rounded-lg border border-white/10 bg-[#060A10] px-3 py-2 text-xs text-white" />
                <div className="grid grid-cols-2 gap-2">
                  <input value={colOrigin} onChange={(e) => setColOrigin(e.target.value)} placeholder="Origin child/agent" className="rounded-lg border border-white/10 bg-[#060A10] px-3 py-2 text-xs text-white" />
                  <input value={colReviewer} onChange={(e) => setColReviewer(e.target.value)} placeholder="Reviewer child/agent" className="rounded-lg border border-white/10 bg-[#060A10] px-3 py-2 text-xs text-white" />
                </div>
                <textarea rows={2} value={colCritique} onChange={(e) => setColCritique(e.target.value)} placeholder="Technical challenge, flaw detection, or consensus note" className="w-full rounded-lg border border-white/10 bg-[#060A10] px-3 py-2 text-xs text-white" />
                <button type="submit" disabled={!isAdmin || busyKey === 'add_col'} className="w-full rounded-lg bg-sky-400 text-slate-950 font-semibold text-xs py-2 disabled:opacity-45 cursor-pointer">
                  Log Peer Review
                </button>
              </form>
              <div className="space-y-2 max-h-72 overflow-y-auto text-xs">
                {data.collectiveLogs.map((c) => (
                  <div key={String(c.collab_uid)} className="p-3 rounded-md bg-[#060A10] border border-white/10 space-y-1">
                    <p className="font-mono text-sky-300">{String(c.reviewer_entity)} reviewed {String(c.origin_entity)}</p>
                    <p className="font-semibold text-white">{String(c.topic)}</p>
                    <p className="text-slate-300">{String(c.critique_summary)}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Resource Exchange */}
            <div className="rounded-lg border border-white/10 bg-[#0D131D] p-5 space-y-4">
              <h2 className="font-display text-base font-semibold text-white flex items-center gap-2">
                <Activity className="w-4 h-4 text-emerald-400" />
                06. Resource Exchange
              </h2>
              <form
                onSubmit={async (e: FormEvent) => {
                  e.preventDefault();
                  const ok = await callAdmin(
                    'add_res',
                    '/api/infinity/admin/resources',
                    'POST',
                    { resource_type: resType, supply_label: resSupply, demand_label: resDemand, match_rationale: resRationale },
                    'Resource match logged cleanly.',
                  );
                  if (ok) {
                    setResSupply('');
                    setResDemand('');
                    setResRationale('');
                  }
                }}
                className="space-y-2"
              >
                <input value={resType} onChange={(e) => setResType(e.target.value)} placeholder="Resource category" className="w-full rounded-lg border border-white/10 bg-[#060A10] px-3 py-2 text-xs text-white" />
                <input value={resSupply} onChange={(e) => setResSupply(e.target.value)} placeholder="Available resource / capacity" className="w-full rounded-lg border border-white/10 bg-[#060A10] px-3 py-2 text-xs text-white" />
                <input value={resDemand} onChange={(e) => setResDemand(e.target.value)} placeholder="Matching unmet demand" className="w-full rounded-lg border border-white/10 bg-[#060A10] px-3 py-2 text-xs text-white" />
                <textarea rows={2} value={resRationale} onChange={(e) => setResRationale(e.target.value)} placeholder="Match rationale (public visibility never implies ownership)" className="w-full rounded-lg border border-white/10 bg-[#060A10] px-3 py-2 text-xs text-white" />
                <button type="submit" disabled={!isAdmin || busyKey === 'add_res'} className="w-full rounded-lg bg-emerald-400 text-slate-950 font-semibold text-xs py-2 disabled:opacity-45 cursor-pointer">
                  Match Resource
                </button>
              </form>
              <div className="space-y-2 max-h-72 overflow-y-auto text-xs">
                {data.resourceMatches.map((m) => (
                  <div key={String(m.match_uid)} className="p-3 rounded-md bg-[#060A10] border border-white/10 space-y-1">
                    <p className="font-mono text-emerald-300">{String(m.resource_type)}</p>
                    <p className="text-white font-semibold">{String(m.supply_label)} → {String(m.demand_label)}</p>
                    <p className="text-slate-400">{String(m.ownership_permission_status)}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Reality Engine Physical Verification */}
            <div className="rounded-lg border border-white/10 bg-[#0D131D] p-5 space-y-4">
              <h2 className="font-display text-base font-semibold text-white flex items-center gap-2">
                <Wrench className="w-4 h-4 text-amber-300" />
                07. Reality Engine
              </h2>
              <form
                onSubmit={async (e: FormEvent) => {
                  e.preventDefault();
                  const ok = await callAdmin(
                    'add_mil',
                    '/api/infinity/admin/reality',
                    'POST',
                    { solution_title: milTitle, stage: milStage, target_deliverable: milTarget },
                    'Reality milestone tracked.',
                  );
                  if (ok) {
                    setMilTitle('');
                    setMilTarget('');
                  }
                }}
                className="space-y-2"
              >
                <input value={milTitle} onChange={(e) => setMilTitle(e.target.value)} placeholder="Physical solution / deployment" className="w-full rounded-lg border border-white/10 bg-[#060A10] px-3 py-2 text-xs text-white" />
                <select value={milStage} onChange={(e) => setMilStage(e.target.value)} className="w-full rounded-lg border border-white/10 bg-[#060A10] px-3 py-2 text-xs text-white">
                  <option value="prototype">Prototype</option>
                  <option value="manufacturing">Manufacturing</option>
                  <option value="field_testing">Field Testing</option>
                  <option value="service_delivery">Service Delivery</option>
                </select>
                <input value={milTarget} onChange={(e) => setMilTarget(e.target.value)} placeholder="Concrete physical deliverable" className="w-full rounded-lg border border-white/10 bg-[#060A10] px-3 py-2 text-xs text-white" />
                <button type="submit" disabled={!isAdmin || busyKey === 'add_mil'} className="w-full rounded-lg bg-amber-400 text-slate-950 font-semibold text-xs py-2 disabled:opacity-45 cursor-pointer">
                  Track Physical Milestone
                </button>
              </form>
              <div className="space-y-2 max-h-72 overflow-y-auto text-xs">
                {data.realityMilestones.map((rm) => (
                  <div key={String(rm.mil_uid)} className="p-3 rounded-md bg-[#060A10] border border-white/10 space-y-1.5">
                    <div className="flex items-center justify-between font-mono text-amber-300">
                      <span>{String(rm.stage)}</span>
                      <span>{Number(rm.verified_executed) === 1 ? 'VERIFIED EXECUTED' : 'UNVERIFIED'}</span>
                    </div>
                    <p className="text-white font-semibold">{String(rm.solution_title)}</p>
                    <p className="text-slate-300">{String(rm.target_deliverable)}</p>
                    {Number(rm.verified_executed) === 0 && isAdmin ? (
                      <div className="flex gap-1.5 pt-1">
                        <input
                          value={verifyNoteMap[String(rm.mil_uid)] || ''}
                          onChange={(e) => setVerifyNoteMap((prev) => ({ ...prev, [String(rm.mil_uid)]: e.target.value }))}
                          placeholder="Proof ref / inspection note"
                          className="flex-1 rounded border border-white/15 bg-[#0D131D] px-2 py-1 text-xs text-white"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            void callAdmin(
                              `ver_${String(rm.mil_uid)}`,
                              `/api/infinity/admin/reality/${String(rm.mil_uid)}/verify`,
                              'PATCH',
                              { evidence_url_or_note: verifyNoteMap[String(rm.mil_uid)] || '' },
                              'Physical action verified with proof.',
                            )
                          }
                          className="px-2.5 py-1 rounded bg-emerald-400 text-slate-950 font-semibold cursor-pointer"
                        >
                          Verify
                        </button>
                      </div>
                    ) : (
                      String(rm.evidence_url_or_note || '') && (
                        <p className="text-emerald-300">Proof: {String(rm.evidence_url_or_note)}</p>
                      )
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* TAB 5: VALUE ENGINE (ACTUAL VS FORECAST & GMV VS NET) & EVOLUTION ENGINE */}
        {tab === 'value-evolution' && (
          <div className="space-y-6">
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="rounded-lg border border-white/10 bg-[#0D131D] p-4">
                <p className="text-xs text-slate-400">Parent Marketplace GMV (Actual ETB)</p>
                <p className="text-xl font-mono font-bold text-white tabular-nums mt-1">
                  {Number(data.ecosystemLiveSummary.parent_marketplace_gmv_etb || 0).toLocaleString()} ETB
                </p>
              </div>
              <div className="rounded-lg border border-white/10 bg-[#0D131D] p-4">
                <p className="text-xs text-slate-400">EMPIRE Actual Revenue (USD)</p>
                <p className="text-xl font-mono font-bold text-emerald-400 tabular-nums mt-1">
                  {fmtUsd(data.ecosystemLiveSummary.findit_empire_actual_revenue_usd)}
                </p>
              </div>
              <div className="rounded-lg border border-white/10 bg-[#0D131D] p-4">
                <p className="text-xs text-slate-400">FINDIT ∞ Actual Net Revenue (USD)</p>
                <p className="text-xl font-mono font-bold text-emerald-400 tabular-nums mt-1">
                  {fmtUsd(data.kpis.actual_findit_revenue_usd)}
                </p>
              </div>
              <div className="rounded-lg border border-white/10 bg-[#0D131D] p-4">
                <p className="text-xs text-slate-400">Forecast Pipeline (Separate)</p>
                <p className="text-xl font-mono font-bold text-amber-300 tabular-nums mt-1">
                  {fmtUsd(data.kpis.forecast_pipeline_usd)}
                </p>
              </div>
            </div>

            <div className="grid lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2 rounded-lg border border-white/10 bg-[#0D131D] p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-base font-semibold text-white">Evolution Engine System Audits</h2>
                  <button
                    type="button"
                    disabled={!isAdmin || busyKey === 'evol_audit'}
                    onClick={() =>
                      void callAdmin('evol_audit', '/api/infinity/admin/evolution/audit', 'POST', {}, 'Evolution audit generated & queued for review.')
                    }
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md bg-sky-400 text-slate-950 font-semibold text-xs cursor-pointer disabled:opacity-45"
                  >
                    <Compass className="w-3.5 h-3.5" />
                    Run Ecosystem Audit
                  </button>
                </div>
                {data.evolutionAudits.length === 0 ? (
                  <p className="text-xs text-slate-400">No evolution audits recorded yet. Run an audit to inspect duplicates, costs, and weak systems.</p>
                ) : (
                  <div className="space-y-2.5 text-xs">
                    {data.evolutionAudits.map((a) => (
                      <div key={String(a.audit_uid)} className="p-3.5 rounded-md bg-[#060A10] border border-white/10 space-y-1">
                        <div className="font-mono text-sky-400">
                          {String(a.focus_system)} · {String(a.finding_type)} · {String(a.status)}
                        </div>
                        <p className="text-slate-200">{String(a.recommendation)}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <form
                onSubmit={async (e: FormEvent) => {
                  e.preventDefault();
                  const ok = await callAdmin(
                    'add_val',
                    '/api/infinity/admin/value-ledger',
                    'POST',
                    { child_system: valChild, record_kind: valKind, metric_scope: valScope, amount_usd: Number(valAmount || 0), description: valDesc, verification_ref: valRef },
                    'Value entry recorded strictly in separated ledger.',
                  );
                  if (ok) {
                    setValAmount('');
                    setValDesc('');
                    setValRef('');
                  }
                }}
                className="rounded-lg border border-white/10 bg-[#0D131D] p-5 space-y-2.5"
              >
                <p className="text-xs font-mono text-sky-400">09. Value Ledger</p>
                <h3 className="text-sm font-semibold text-white">Log Actual or Forecast Value</h3>
                <input value={valChild} onChange={(e) => setValChild(e.target.value)} placeholder="Child system" className="w-full rounded-lg border border-white/10 bg-[#060A10] px-3 py-2 text-xs text-white" />
                <div className="grid grid-cols-2 gap-2">
                  <select value={valKind} onChange={(e) => setValKind(e.target.value as 'actual' | 'forecast')} className="rounded-lg border border-white/10 bg-[#060A10] px-3 py-2 text-xs text-white">
                    <option value="forecast">Forecast</option>
                    <option value="actual">Actual (Verified)</option>
                  </select>
                  <select value={valScope} onChange={(e) => setValScope(e.target.value)} className="rounded-lg border border-white/10 bg-[#060A10] px-3 py-2 text-xs text-white">
                    <option value="findit_net_revenue">FINDIT Net Revenue</option>
                    <option value="marketplace_gmv">Marketplace GMV</option>
                    <option value="expense">Expense</option>
                    <option value="cost_savings">Cost Savings</option>
                  </select>
                </div>
                <input type="number" step="0.01" min="0.01" value={valAmount} onChange={(e) => setValAmount(e.target.value)} placeholder="Amount USD" className="w-full rounded-lg border border-white/10 bg-[#060A10] px-3 py-2 text-xs text-white tabular-nums" />
                <input value={valDesc} onChange={(e) => setValDesc(e.target.value)} placeholder="Description" className="w-full rounded-lg border border-white/10 bg-[#060A10] px-3 py-2 text-xs text-white" />
                <input value={valRef} onChange={(e) => setValRef(e.target.value)} placeholder="Payment/audit ref (required for Actual revenue)" className="w-full rounded-lg border border-white/10 bg-[#060A10] px-3 py-2 text-xs text-white" />
                <button type="submit" disabled={!isAdmin || busyKey === 'add_val'} className="w-full rounded-lg bg-sky-400 text-slate-950 font-semibold text-xs py-2 disabled:opacity-45 cursor-pointer">
                  Record Value Entry
                </button>
              </form>
            </div>
          </div>
        )}

        {/* TAB 6: TRUST, MANDATORY HUMAN APPROVALS & AUDIT TRAIL */}
        {tab === 'trust-governance' && (
          <div className="grid lg:grid-cols-2 gap-6">
            <div className="rounded-lg border border-white/10 bg-[#0D131D] p-5 space-y-4">
              <h2 className="font-display text-base font-semibold text-white">Human Approval Queue ({data.approvals.length})</h2>
              {data.approvals.length === 0 ? (
                <p className="text-xs text-slate-400">No pending production deployments or architecture modifications.</p>
              ) : (
                <div className="space-y-3 text-xs">
                  {data.approvals.map((a) => (
                    <div key={String(a.approval_uid)} className="p-4 rounded-md bg-[#060A10] border border-white/10 space-y-2">
                      <div className="flex items-center justify-between font-mono text-slate-400">
                        <span className="text-sky-400">{String(a.requested_by_power)} · {String(a.approval_type)}</span>
                        <span className={a.status === 'approved' ? 'text-emerald-400' : a.status === 'rejected' ? 'text-rose-400' : 'text-amber-300'}>
                          {String(a.status)}
                        </span>
                      </div>
                      <h3 className="text-sm font-semibold text-white">{String(a.title)}</h3>
                      <p className="text-slate-300">{String(a.details)}</p>
                      {a.status === 'pending' && isAdmin && (
                        <div className="flex items-center gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() =>
                              void callAdmin(
                                `apr_${String(a.approval_uid)}`,
                                `/api/infinity/admin/approvals/${String(a.approval_uid)}/decide`,
                                'POST',
                                { decision: 'approved' },
                                'Approved cleanly.',
                              )
                            }
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md bg-emerald-400 text-slate-950 font-semibold cursor-pointer"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Approve
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              void callAdmin(
                                `rej_${String(a.approval_uid)}`,
                                `/api/infinity/admin/approvals/${String(a.approval_uid)}/decide`,
                                'POST',
                                { decision: 'rejected' },
                                'Proposal rejected.',
                              )
                            }
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md border border-rose-500/40 text-rose-300 hover:bg-rose-500/10 cursor-pointer"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            Reject
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-lg border border-white/10 bg-[#0D131D] p-5 space-y-4">
              <h2 className="font-display text-base font-semibold text-white flex items-center gap-2">
                <History className="w-4 h-4 text-sky-400" />
                Permanent World Engine Audit Trail
              </h2>
              <div className="divide-y divide-white/10 text-xs max-h-[480px] overflow-y-auto">
                {data.auditTrail.map((row) => (
                  <div key={String(row.audit_id)} className="py-2.5 space-y-1">
                    <div className="flex items-center justify-between font-mono text-slate-400">
                      <span className="text-sky-400">{String(row.power_code)} · {String(row.action)}</span>
                      <span>{String(row.created_at).slice(0, 16)}</span>
                    </div>
                    <p className="text-slate-200">{String(row.summary)} ({String(row.actor)})</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
