import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  Compass,
  FlaskConical,
  GraduationCap,
  History,
  Lightbulb,
  Lock,
  Play,
  RefreshCw,
  Search,
  Settings,
  ShieldCheck,
  Users,
} from 'lucide-react';
import type { LanguageCode } from '../types/marketplace';

export interface FinditCivilizationPortalProps {
  language: LanguageCode;
  isAdmin: boolean;
  authToken?: string | null;
  onBackToParent: () => void;
  onOpenInfinity?: () => void;
  onOpenEmpire?: () => void;
  onOpenAuth?: () => void;
  onNotify?: (msg: string) => void;
}

type CivTab = 'library' | 'research' | 'inventions' | 'education' | 'workforce' | 'governance';

interface CivOverviewPayload {
  ok: boolean;
  platformName: string;
  subtitle: string;
  disciplines: string[];
  kpis: {
    departments_count: number;
    knowledge_items: number;
    verified_sources: number;
    contradictions_or_outdated: number;
    research_studies: number;
    inventions: number;
    education_modules: number;
    active_agents: number;
    automation_paused: boolean;
  };
  departments: Array<{
    dept_code: string;
    dept_number: number;
    name: string;
    short_name: string;
    focus: string;
    disciplines: string;
  }>;
  knowledge: Array<Record<string, unknown>>;
  research: Array<Record<string, unknown>>;
  inventions: Array<Record<string, unknown>>;
  education: Array<Record<string, unknown>>;
  agents: Array<Record<string, unknown>>;
  tasks: Array<Record<string, unknown>>;
  config: Array<{ config_key: string; config_value: string; updated_at: string }>;
  history: Array<Record<string, unknown>>;
  ecosystemBridge: {
    parent_categories: number;
    parent_approved_products: number;
    findit_2070_opportunities: number;
    findit_empire_ventures: number;
  };
}

export function FinditCivilizationPortal({
  isAdmin,
  authToken,
  onBackToParent,
  onOpenInfinity,
  onOpenEmpire,
  onOpenAuth,
  onNotify,
}: FinditCivilizationPortalProps) {
  const [tab, setTab] = useState<CivTab>('library');
  const [data, setData] = useState<CivOverviewPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [disciplineFilter, setDisciplineFilter] = useState('All');

  // Forms
  const [kbTitle, setKbTitle] = useState('');
  const [kbDisc, setKbDisc] = useState('Technology');
  const [kbSource, setKbSource] = useState('');
  const [kbAuthor, setKbAuthor] = useState('');
  const [kbDate, setKbDate] = useState('2025');
  const [kbConf, setKbConf] = useState('85');
  const [kbSummary, setKbSummary] = useState('');

  const [resDisc, setResDisc] = useState('Engineering');
  const [resQuestion, setResQuestion] = useState('');

  const [invTitle, setInvTitle] = useState('');
  const [invCat, setInvCat] = useState('Energy & Cold-Chain');
  const [invHyp, setInvHyp] = useState('');
  const [invSpec, setInvSpec] = useState('');
  const [invIp, setInvIp] = useState('');

  const [eduTitle, setEduTitle] = useState('');
  const [eduDisc, setEduDisc] = useState('Engineering');
  const [eduLevel, setEduLevel] = useState('Applied Practitioner');
  const [eduSyllabus, setEduSyllabus] = useState('');

  const [taskDept, setTaskDept] = useState('CIV_01');
  const [taskAgent, setTaskAgent] = useState('Archivist Librarian AI');
  const [taskTitle, setTaskTitle] = useState('');
  const [taskDetails, setTaskDetails] = useState('');

  const notify = useCallback(
    (msg: string) => {
      if (onNotify) onNotify(msg);
    },
    [onNotify],
  );

  const loadOverview = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/civilization/overview', { cache: 'no-store' });
      const json = (await res.json()) as CivOverviewPayload & { error?: string };
      if (!res.ok || !json.ok) {
        setErrorMsg(json.error || 'Unable to load FINDIT CIVILIZATION.');
      } else {
        setData(json);
        setErrorMsg(null);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Network error loading FINDIT CIVILIZATION.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  const callAdmin = async (key: string, url: string, method: 'POST' | 'PATCH', body: Record<string, unknown>, okMsg: string) => {
    if (!authToken) {
      notify('Please sign in with an administrator account to perform actions.');
      if (onOpenAuth) onOpenAuth();
      return false;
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
      const json = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) {
        notify(json.error || 'Action failed.');
        return false;
      }
      notify(okMsg);
      await loadOverview();
      return true;
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Request failed.');
      return false;
    } finally {
      setBusyKey(null);
    }
  };

  if (loading && !data) {
    return (
      <div className="min-h-[70vh] bg-[#081214] text-slate-100 flex items-center justify-center p-10">
        <div className="flex items-center gap-3 text-sm font-mono text-teal-300">
          <RefreshCw className="w-4 h-4 animate-spin" />
          <span>Loading FINDIT CIVILIZATION workspace...</span>
        </div>
      </div>
    );
  }

  if (errorMsg || !data) {
    return (
      <div className="min-h-[60vh] bg-[#081214] text-slate-100 flex flex-col items-center justify-center p-10 text-center space-y-4">
        <p className="text-rose-400 text-sm">{errorMsg || 'FINDIT CIVILIZATION unavailable.'}</p>
        <button
          type="button"
          onClick={() => void loadOverview()}
          className="px-4 py-2 rounded-lg bg-teal-400 text-slate-950 font-semibold text-xs"
        >
          Retry
        </button>
      </div>
    );
  }

  const filteredKnowledge = data.knowledge.filter((item) => {
    const matchDisc = disciplineFilter === 'All' || String(item.discipline) === disciplineFilter;
    const q = searchTerm.trim().toLowerCase();
    const matchSearch =
      !q ||
      String(item.title).toLowerCase().includes(q) ||
      String(item.summary).toLowerCase().includes(q) ||
      String(item.source_name).toLowerCase().includes(q);
    return matchDisc && matchSearch;
  });

  const navTabs: Array<{ id: CivTab; label: string; icon: typeof BookOpen }> = [
    { id: 'library', label: 'Knowledge Library', icon: BookOpen },
    { id: 'research', label: 'International Research', icon: FlaskConical },
    { id: 'inventions', label: 'Invention Lab', icon: Lightbulb },
    { id: 'education', label: 'Open Education', icon: GraduationCap },
    { id: 'workforce', label: 'Workforce & Tasks', icon: Users },
    { id: 'governance', label: 'Analytics & Governance', icon: ShieldCheck },
  ];

  return (
    <div className="min-h-screen bg-[#081214] text-slate-100">
      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 py-7 space-y-7">
        {/* Sovereign Child Header */}
        <header className="border-b border-white/10 pb-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-slate-400">
              <button
                type="button"
                onClick={onBackToParent}
                className="inline-flex items-center gap-1.5 text-teal-300 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                FINDIT Parent
              </button>
              <span aria-hidden="true">/</span>
              <span>Global Knowledge &amp; Innovation Child</span>
              {data.kpis.automation_paused && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-amber-300 font-semibold">Research Automation Paused</span>
                </>
              )}
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
              FINDIT CIVILIZATION
            </h1>
            <p className="text-sm text-slate-300 max-w-2xl">{data.subtitle}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {onOpenEmpire && (
              <button
                type="button"
                onClick={onOpenEmpire}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-amber-400/40 text-amber-300 hover:bg-amber-400/10 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
              >
                Open FINDIT EMPIRE
              </button>
            )}
            {onOpenInfinity && (
              <button
                type="button"
                onClick={onOpenInfinity}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-sky-400/40 text-sky-300 hover:bg-sky-400/10 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Compass className="w-3.5 h-3.5" />
                Open FINDIT ∞
              </button>
            )}
            <button
              type="button"
              onClick={() => void loadOverview()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-white/15 text-slate-200 hover:border-teal-400 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Refresh
            </button>
          </div>
        </header>

        {/* Quantitative Metrics Strip (Tabular Figures) */}
        <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {[
            { label: 'Departments', val: data.kpis.departments_count },
            { label: 'Knowledge Items', val: data.kpis.knowledge_items },
            { label: 'Verified Citations', val: data.kpis.verified_sources },
            { label: 'Contradiction Flags', val: data.kpis.contradictions_or_outdated },
            { label: 'Research Studies', val: data.kpis.research_studies },
            { label: 'Invention Blueprints', val: data.kpis.inventions },
          ].map((m) => (
            <div key={m.label} className="rounded-lg border border-white/10 bg-[#0D1B1E] p-4">
              <p className="text-xs text-slate-400">{m.label}</p>
              <p className="text-2xl font-mono font-bold text-white tabular-nums mt-1">{m.val}</p>
            </div>
          ))}
        </section>

        {/* Internal Workspace Navigation */}
        <nav aria-label="FINDIT CIVILIZATION Navigation" className="flex flex-wrap items-center gap-1 p-1 bg-[#0D1B1E] border border-white/10 rounded-lg">
          {navTabs.map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active ? 'bg-teal-400 text-slate-950 font-semibold' : 'text-slate-300 hover:text-white hover:bg-white/5'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {t.label}
              </button>
            );
          })}
        </nav>

        {/* Admin Sign-In Reminder */}
        {!isAdmin && (
          <div className="rounded-lg border border-amber-400/30 bg-amber-950/20 px-4 py-3 flex items-center justify-between gap-3 text-xs text-amber-200">
            <span className="flex items-center gap-2">
              <Lock className="w-4 h-4 shrink-0" />
              Viewing read-only public knowledge telemetry. Sign in as administrator to publish research, audit citations, or assign agents.
            </span>
            {onOpenAuth && (
              <button
                type="button"
                onClick={onOpenAuth}
                className="px-3 py-1.5 rounded-md bg-amber-400 text-slate-950 font-semibold whitespace-nowrap shrink-0 cursor-pointer"
              >
                Sign In
              </button>
            )}
          </div>
        )}

        {/* TAB 1: KNOWLEDGE LIBRARY & 12 INTELLIGENCE DEPARTMENTS */}
        {tab === 'library' && (
          <div className="space-y-8">
            <div className="grid lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <h2 className="font-display text-lg font-semibold text-white">
                    Global Knowledge Intelligence Library ({filteredKnowledge.length})
                  </h2>
                  <div className="flex items-center gap-2">
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                      <input
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        placeholder="Search topics or sources"
                        className="pl-8 pr-3 py-1.5 rounded-lg border border-white/10 bg-[#0D1B1E] text-xs text-white"
                      />
                    </div>
                    <select
                      value={disciplineFilter}
                      onChange={(e) => setDisciplineFilter(e.target.value)}
                      className="px-2.5 py-1.5 rounded-lg border border-white/10 bg-[#0D1B1E] text-xs text-white"
                    >
                      <option value="All">All Disciplines</option>
                      {data.disciplines.map((d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {filteredKnowledge.length === 0 ? (
                  <div className="rounded-lg border border-white/10 bg-[#0D1B1E] p-6 text-xs text-slate-400 text-center">
                    No matching knowledge records. Adjust filters or submit a source-backed entry.
                  </div>
                ) : (
                  <div className="divide-y divide-white/10 border border-white/10 rounded-lg bg-[#0D1B1E]">
                    {filteredKnowledge.map((k) => (
                      <article key={String(k.item_uid)} className="p-5 space-y-2.5">
                        <div className="flex items-start justify-between gap-4">
                          <h3 className="text-base font-semibold text-white">{String(k.title)}</h3>
                          <span className="font-mono text-xs text-teal-300 tabular-nums shrink-0">
                            {Number(k.confidence_score || 0)}% confidence
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                          <span>{String(k.discipline)}</span>
                          <span aria-hidden="true">·</span>
                          <span>{String(k.author)}</span>
                          <span aria-hidden="true">·</span>
                          <span>Date: {String(k.publication_date || 'Unspecified')}</span>
                          <span aria-hidden="true">·</span>
                          <span>Status: {String(k.verified_status)}</span>
                          <span aria-hidden="true">·</span>
                          <span>{String(k.license_status)}</span>
                        </div>
                        <p className="text-sm text-slate-200 leading-relaxed">{String(k.summary)}</p>
                        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 text-xs text-slate-400">
                          <span>Source: {String(k.source_name)}</span>
                          {isAdmin && (
                            <div className="flex items-center gap-3">
                              <button
                                type="button"
                                disabled={busyKey === `ver_${String(k.item_uid)}`}
                                onClick={() =>
                                  void callAdmin(
                                    `ver_${String(k.item_uid)}`,
                                    `/api/civilization/admin/knowledge/${String(k.item_uid)}/audit`,
                                    'PATCH',
                                    { verified_status: 'verified_source', outdated_flag: false },
                                    'Source verified cleanly.',
                                  )
                                }
                                className="text-emerald-300 hover:underline cursor-pointer"
                              >
                                Mark Verified
                              </button>
                              <button
                                type="button"
                                disabled={busyKey === `out_${String(k.item_uid)}`}
                                onClick={() =>
                                  void callAdmin(
                                    `out_${String(k.item_uid)}`,
                                    `/api/civilization/admin/knowledge/${String(k.item_uid)}/audit`,
                                    'PATCH',
                                    {
                                      verified_status: 'needs_review',
                                      outdated_flag: true,
                                      contradiction_note: 'Flagged by verification review for updated data check.',
                                    },
                                    'Flagged for contradiction or outdated check.',
                                  )
                                }
                                className="text-amber-300 hover:underline cursor-pointer"
                              >
                                Flag Contradiction / Outdated
                              </button>
                            </div>
                          )}
                        </div>
                        {(String(k.contradiction_note || '').trim().length > 0 || Number(k.outdated_flag) === 1) && (
                          <div className="flex items-center gap-2 text-xs text-amber-300 pt-1">
                            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                            <span>{String(k.contradiction_note || 'Marked outdated pending verification update.')}</span>
                          </div>
                        )}
                      </article>
                    ))}
                  </div>
                )}
              </div>

              {/* Add Citation-Tracked Knowledge Entry */}
              <form
                onSubmit={async (e: FormEvent) => {
                  e.preventDefault();
                  const ok = await callAdmin(
                    'add_kb',
                    '/api/civilization/admin/knowledge',
                    'POST',
                    {
                      title: kbTitle,
                      discipline: kbDisc,
                      source_name: kbSource,
                      author: kbAuthor,
                      publication_date: kbDate,
                      confidence_score: Number(kbConf || 75),
                      summary: kbSummary,
                    },
                    'Knowledge entry indexed with citation metadata.',
                  );
                  if (ok) {
                    setKbTitle('');
                    setKbSource('');
                    setKbAuthor('');
                    setKbSummary('');
                  }
                }}
                className="rounded-lg border border-white/10 bg-[#0D1B1E] p-5 space-y-3 self-start"
              >
                <p className="text-xs text-teal-300 font-medium">01. FINDIT Knowledge Indexing</p>
                <h3 className="font-display text-base font-semibold text-white">Record Verified Knowledge</h3>
                <input
                  value={kbTitle}
                  onChange={(e) => setKbTitle(e.target.value)}
                  placeholder="Knowledge title"
                  className="w-full rounded-lg border border-white/10 bg-[#081214] px-3 py-2 text-xs text-white"
                />
                <select
                  value={kbDisc}
                  onChange={(e) => setKbDisc(e.target.value)}
                  className="w-full rounded-lg border border-white/10 bg-[#081214] px-3 py-2 text-xs text-white"
                >
                  {data.disciplines.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
                <input
                  value={kbSource}
                  onChange={(e) => setKbSource(e.target.value)}
                  placeholder="Cited source (e.g. IEEE, FAO, WHO)"
                  className="w-full rounded-lg border border-white/10 bg-[#081214] px-3 py-2 text-xs text-white"
                />
                <div className="grid grid-cols-3 gap-2">
                  <input
                    value={kbAuthor}
                    onChange={(e) => setKbAuthor(e.target.value)}
                    placeholder="Author"
                    className="col-span-2 rounded-lg border border-white/10 bg-[#081214] px-3 py-2 text-xs text-white"
                  />
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={kbConf}
                    onChange={(e) => setKbConf(e.target.value)}
                    placeholder="Conf %"
                    className="rounded-lg border border-white/10 bg-[#081214] px-3 py-2 text-xs text-white tabular-nums"
                  />
                </div>
                <input
                  value={kbDate}
                  onChange={(e) => setKbDate(e.target.value)}
                  placeholder="Publication date (e.g. 2025)"
                  className="w-full rounded-lg border border-white/10 bg-[#081214] px-3 py-2 text-xs text-white"
                />
                <textarea
                  rows={4}
                  value={kbSummary}
                  onChange={(e) => setKbSummary(e.target.value)}
                  placeholder="Structured technical summary and licensing notes..."
                  className="w-full rounded-lg border border-white/10 bg-[#081214] px-3 py-2 text-xs text-white"
                />
                <button
                  type="submit"
                  disabled={!isAdmin || busyKey === 'add_kb'}
                  className="w-full rounded-lg bg-teal-400 hover:bg-teal-300 text-slate-950 font-semibold text-xs py-2.5 disabled:opacity-45 cursor-pointer"
                >
                  Save to Knowledge Library
                </button>
              </form>
            </div>

            {/* 12 Intelligence Departments Directory */}
            <section className="space-y-4">
              <h2 className="font-display text-lg font-semibold text-white">
                12 Intelligence Departments
              </h2>
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {data.departments.map((d) => (
                  <div key={d.dept_code} className="rounded-lg border border-white/10 bg-[#0D1B1E] p-4 space-y-1.5">
                    <p className="text-xs font-mono text-teal-300">
                      {String(d.dept_number).padStart(2, '0')}. {d.short_name}
                    </p>
                    <h3 className="text-sm font-semibold text-white">{d.name}</h3>
                    <p className="text-xs text-slate-300 leading-relaxed">{d.focus}</p>
                    <p className="text-xs text-slate-500 pt-1">{d.disciplines}</p>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}

        {/* TAB 2: INTERNATIONAL RESEARCH WORKSPACE */}
        {tab === 'research' && (
          <div className="grid lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 space-y-4">
              <h2 className="font-display text-lg font-semibold text-white">
                Structured International Research Studies ({data.research.length})
              </h2>
              {data.research.length === 0 ? (
                <div className="rounded-lg border border-white/10 bg-[#0D1B1E] p-6 text-xs text-slate-400 text-center">
                  No research studies yet. Submit a research question across any of the 14 disciplines on the right.
                </div>
              ) : (
                <div className="space-y-3">
                  {data.research.map((r) => (
                    <div key={String(r.research_uid)} className="rounded-lg border border-white/10 bg-[#0D1B1E] p-5 space-y-2">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                        <span className="text-teal-300 font-medium">{String(r.discipline)}</span>
                        <span aria-hidden="true">·</span>
                        <span>{String(r.verification_status)}</span>
                        <span aria-hidden="true">·</span>
                        <span>{String(r.synthesis_provider)}</span>
                      </div>
                      <h3 className="text-base font-semibold text-white">{String(r.question)}</h3>
                      <p className="text-sm text-slate-200 leading-relaxed">{String(r.structured_findings)}</p>
                      <div className="text-xs text-slate-400 pt-2 border-t border-white/10 space-y-1">
                        <p>Methodology: {String(r.methodology)}</p>
                        <p>Qualified Sources: {String(r.qualified_sources)}</p>
                        <p>Recommendations: {String(r.recommendations)}</p>
                      </div>
                      {isAdmin && (
                        <div className="pt-2 flex flex-wrap gap-2">
                          <button
                            type="button"
                            disabled={busyKey === `br_res_${String(r.research_uid)}`}
                            onClick={() =>
                              void callAdmin(
                                `br_res_${String(r.research_uid)}`,
                                '/api/infinity/admin/bridge/civilization-to-infinity',
                                'POST',
                                { kind: 'research', uid: String(r.research_uid) },
                                'Research insight transferred to FINDIT ∞ Discovery & Economic Map.',
                              )
                            }
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-sky-400/40 text-sky-300 hover:bg-sky-400/10 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-45"
                          >
                            Send to FINDIT ∞
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <form
              onSubmit={async (e: FormEvent) => {
                e.preventDefault();
                const ok = await callAdmin(
                  'run_research',
                  '/api/civilization/admin/research',
                  'POST',
                  { discipline: resDisc, question: resQuestion },
                  'Structured research study generated.',
                );
                if (ok) setResQuestion('');
              }}
              className="rounded-lg border border-white/10 bg-[#0D1B1E] p-5 space-y-3 self-start"
            >
              <p className="text-xs text-teal-300 font-medium">02. FINDIT Research</p>
              <h3 className="font-display text-base font-semibold text-white">Commission Research Study</h3>
              <p className="text-xs text-slate-400">Covers 14 global disciplines. Public health queries require institutional references and exclude diagnosis.</p>
              <select
                value={resDisc}
                onChange={(e) => setResDisc(e.target.value)}
                className="w-full rounded-lg border border-white/10 bg-[#081214] px-3 py-2 text-xs text-white"
              >
                {data.disciplines.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
              <textarea
                rows={4}
                value={resQuestion}
                onChange={(e) => setResQuestion(e.target.value)}
                placeholder="Enter structured research question (e.g. Modular solar dehydration units for coffee & mango farmers)..."
                className="w-full rounded-lg border border-white/10 bg-[#081214] px-3 py-2 text-xs text-white"
              />
              <button
                type="submit"
                disabled={!isAdmin || busyKey === 'run_research'}
                className="w-full rounded-lg bg-teal-400 hover:bg-teal-300 text-slate-950 font-semibold text-xs py-2.5 disabled:opacity-45 cursor-pointer"
              >
                Run Research Synthesis
              </button>
            </form>
          </div>
        )}

        {/* TAB 3: INVENTION & INNOVATION LAB */}
        {tab === 'inventions' && (
          <div className="grid lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 space-y-4">
              <h2 className="font-display text-lg font-semibold text-white">
                Invention Laboratory Blueprints ({data.inventions.length})
              </h2>
              {data.inventions.length === 0 ? (
                <div className="rounded-lg border border-white/10 bg-[#0D1B1E] p-6 text-xs text-slate-400 text-center">
                  No invention concepts logged yet. Record an engineering hypothesis, technical spec, and IP note.
                </div>
              ) : (
                <div className="space-y-3">
                  {data.inventions.map((inv) => (
                    <div key={String(inv.invention_uid)} className="rounded-lg border border-white/10 bg-[#0D1B1E] p-5 space-y-2">
                      <div className="flex items-center gap-2 text-xs text-slate-400">
                        <span className="text-teal-300 font-medium">{String(inv.category)}</span>
                        <span aria-hidden="true">·</span>
                        <span>{String(inv.feasibility_status)}</span>
                      </div>
                      <h3 className="text-base font-semibold text-white">{String(inv.title)}</h3>
                      <p className="text-xs text-slate-300">Hypothesis: {String(inv.hypothesis)}</p>
                      <p className="text-sm text-slate-200">{String(inv.technical_spec)}</p>
                      <div className="text-xs text-amber-300/90 pt-2 border-t border-white/10">
                        IP &amp; Prior-Art Audit: {String(inv.ip_conflict_note)}
                      </div>
                      {isAdmin && (
                        <div className="pt-2 flex flex-wrap gap-2">
                          <button
                            type="button"
                            disabled={busyKey === `br_inv_inf_${String(inv.invention_uid)}`}
                            onClick={() =>
                              void callAdmin(
                                `br_inv_inf_${String(inv.invention_uid)}`,
                                '/api/infinity/admin/bridge/civilization-to-infinity',
                                'POST',
                                { kind: 'invention', uid: String(inv.invention_uid) },
                                'Invention blueprint linked to FINDIT ∞ & Economic Map.',
                              )
                            }
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-sky-400/40 text-sky-300 hover:bg-sky-400/10 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-45"
                          >
                            Send to FINDIT ∞
                          </button>
                          <button
                            type="button"
                            disabled={busyKey === `br_inv_emp_${String(inv.invention_uid)}`}
                            onClick={() =>
                              void callAdmin(
                                `br_inv_emp_${String(inv.invention_uid)}`,
                                '/api/infinity/admin/bridge/to-empire',
                                'POST',
                                { source_platform: 'civilization_invention', uid: String(inv.invention_uid) },
                                'Invention submitted to FINDIT EMPIRE Venture Studio (awaiting human approval).',
                              )
                            }
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-amber-400/40 text-amber-300 hover:bg-amber-400/10 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-45"
                          >
                            Propose in EMPIRE
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <form
              onSubmit={async (e: FormEvent) => {
                e.preventDefault();
                const ok = await callAdmin(
                  'add_inv',
                  '/api/civilization/admin/inventions',
                  'POST',
                  { title: invTitle, category: invCat, hypothesis: invHyp, technical_spec: invSpec, ip_conflict_note: invIp },
                  'Invention specification saved.',
                );
                if (ok) {
                  setInvTitle('');
                  setInvHyp('');
                  setInvSpec('');
                  setInvIp('');
                }
              }}
              className="rounded-lg border border-white/10 bg-[#0D1B1E] p-5 space-y-3 self-start"
            >
              <p className="text-xs text-teal-300 font-medium">03. Invention Laboratory</p>
              <h3 className="font-display text-base font-semibold text-white">Document Invention Blueprint</h3>
              <input value={invTitle} onChange={(e) => setInvTitle(e.target.value)} placeholder="Invention name" className="w-full rounded-lg border border-white/10 bg-[#081214] px-3 py-2 text-xs text-white" />
              <input value={invCat} onChange={(e) => setInvCat(e.target.value)} placeholder="Engineering category" className="w-full rounded-lg border border-white/10 bg-[#081214] px-3 py-2 text-xs text-white" />
              <textarea rows={2} value={invHyp} onChange={(e) => setInvHyp(e.target.value)} placeholder="Core scientific / practical hypothesis" className="w-full rounded-lg border border-white/10 bg-[#081214] px-3 py-2 text-xs text-white" />
              <textarea rows={3} value={invSpec} onChange={(e) => setInvSpec(e.target.value)} placeholder="Technical architecture, materials, and tolerances" className="w-full rounded-lg border border-white/10 bg-[#081214] px-3 py-2 text-xs text-white" />
              <input value={invIp} onChange={(e) => setInvIp(e.target.value)} placeholder="Comparable patents / IP notes" className="w-full rounded-lg border border-white/10 bg-[#081214] px-3 py-2 text-xs text-white" />
              <button type="submit" disabled={!isAdmin || busyKey === 'add_inv'} className="w-full rounded-lg bg-teal-400 hover:bg-teal-300 text-slate-950 font-semibold text-xs py-2.5 disabled:opacity-45 cursor-pointer">
                Save Invention Spec
              </button>
            </form>
          </div>
        )}

        {/* TAB 4: OPEN EDUCATION */}
        {tab === 'education' && (
          <div className="grid lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 space-y-4">
              <h2 className="font-display text-lg font-semibold text-white">
                Open Educational Resources ({data.education.length})
              </h2>
              {data.education.length === 0 ? (
                <div className="rounded-lg border border-white/10 bg-[#0D1B1E] p-6 text-xs text-slate-400 text-center">
                  No courses or training guides created yet. Publish a CC-BY-4.0 educational module on the right.
                </div>
              ) : (
                <div className="grid sm:grid-cols-2 gap-4">
                  {data.education.map((ed) => (
                    <div key={String(ed.edu_uid)} className="rounded-lg border border-white/10 bg-[#0D1B1E] p-4 space-y-2">
                      <div className="text-xs text-slate-400">
                        <span>{String(ed.discipline)}</span>
                        <span aria-hidden="true"> · </span>
                        <span>{String(ed.level)}</span>
                      </div>
                      <h3 className="text-sm font-semibold text-white">{String(ed.title)}</h3>
                      <p className="text-xs text-slate-300 leading-relaxed">{String(ed.syllabus_summary)}</p>
                      <p className="text-xs text-teal-300">{String(ed.reusable_license)}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <form
              onSubmit={async (e: FormEvent) => {
                e.preventDefault();
                const ok = await callAdmin(
                  'add_edu',
                  '/api/civilization/admin/education',
                  'POST',
                  { title: eduTitle, discipline: eduDisc, level: eduLevel, syllabus_summary: eduSyllabus },
                  'Educational module published.',
                );
                if (ok) {
                  setEduTitle('');
                  setEduSyllabus('');
                }
              }}
              className="rounded-lg border border-white/10 bg-[#0D1B1E] p-5 space-y-3 self-start"
            >
              <p className="text-xs text-teal-300 font-medium">04. Open Education</p>
              <h3 className="font-display text-base font-semibold text-white">Publish Learning Guide</h3>
              <input value={eduTitle} onChange={(e) => setEduTitle(e.target.value)} placeholder="Course or manual title" className="w-full rounded-lg border border-white/10 bg-[#081214] px-3 py-2 text-xs text-white" />
              <div className="grid grid-cols-2 gap-2">
                <input value={eduDisc} onChange={(e) => setEduDisc(e.target.value)} placeholder="Discipline" className="rounded-lg border border-white/10 bg-[#081214] px-3 py-2 text-xs text-white" />
                <input value={eduLevel} onChange={(e) => setEduLevel(e.target.value)} placeholder="Level" className="rounded-lg border border-white/10 bg-[#081214] px-3 py-2 text-xs text-white" />
              </div>
              <textarea rows={4} value={eduSyllabus} onChange={(e) => setEduSyllabus(e.target.value)} placeholder="Practical curriculum modules and reusable educational notes..." className="w-full rounded-lg border border-white/10 bg-[#081214] px-3 py-2 text-xs text-white" />
              <button type="submit" disabled={!isAdmin || busyKey === 'add_edu'} className="w-full rounded-lg bg-teal-400 hover:bg-teal-300 text-slate-950 font-semibold text-xs py-2.5 disabled:opacity-45 cursor-pointer">
                Publish Open Module
              </button>
            </form>
          </div>
        )}

        {/* TAB 5: AI WORKFORCE & PROJECTS QUEUE */}
        {tab === 'workforce' && (
          <div className="grid lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 space-y-6">
              <div className="space-y-3">
                <h2 className="font-display text-lg font-semibold text-white">AI Research Workforce ({data.agents.length})</h2>
                <div className="grid sm:grid-cols-2 gap-3">
                  {data.agents.map((ag) => (
                    <div key={String(ag.agent_uid)} className="rounded-lg border border-white/10 bg-[#0D1B1E] p-4 space-y-1.5">
                      <div className="flex items-center justify-between text-xs text-slate-400 font-mono">
                        <span className="text-teal-300">{String(ag.dept_code)}</span>
                        <span className="tabular-nums">{Number(ag.runs_count || 0)} runs</span>
                      </div>
                      <h3 className="text-sm font-semibold text-white">{String(ag.name)}</h3>
                      <p className="text-xs text-slate-300">{String(ag.specialization)}</p>
                      <p className="text-xs text-slate-500 pt-1">{String(ag.last_output)}</p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-3">
                <h2 className="font-display text-lg font-semibold text-white">Research Projects &amp; Tasks ({data.tasks.length})</h2>
                {data.tasks.length === 0 ? (
                  <div className="rounded-lg border border-white/10 bg-[#0D1B1E] p-6 text-xs text-slate-400 text-center">
                    No tasks queued yet. Assign a task to an AI research specialist.
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {data.tasks.map((t) => (
                      <div key={String(t.task_uid)} className="rounded-lg border border-white/10 bg-[#0D1B1E] p-4 flex items-start justify-between gap-4">
                        <div className="space-y-1 text-xs">
                          <div className="text-slate-400 font-mono">
                            {String(t.dept_code)} · {String(t.assigned_agent)} · {String(t.status)}
                          </div>
                          <p className="text-sm font-semibold text-white">{String(t.title)}</p>
                          <p className="text-slate-300">{String(t.details)}</p>
                          {String(t.output_summary || '') && (
                            <p className="text-emerald-300">{String(t.output_summary)}</p>
                          )}
                        </div>
                        {t.status === 'queued' && (
                          <button
                            type="button"
                            disabled={!isAdmin || busyKey === `ex_${String(t.task_uid)}`}
                            onClick={() =>
                              void callAdmin(
                                `ex_${String(t.task_uid)}`,
                                `/api/civilization/admin/tasks/${String(t.task_uid)}/execute`,
                                'POST',
                                {},
                                'Task completed cleanly.',
                              )
                            }
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md bg-teal-400 text-slate-950 font-semibold text-xs whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            <Play className="w-3 h-3" />
                            Complete
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <form
              onSubmit={async (e: FormEvent) => {
                e.preventDefault();
                const ok = await callAdmin(
                  'add_task',
                  '/api/civilization/admin/tasks',
                  'POST',
                  { dept_code: taskDept, assigned_agent: taskAgent, title: taskTitle, details: taskDetails },
                  'Research task queued cleanly.',
                );
                if (ok) {
                  setTaskTitle('');
                  setTaskDetails('');
                }
              }}
              className="rounded-lg border border-white/10 bg-[#0D1B1E] p-5 space-y-3 self-start"
            >
              <p className="text-xs text-teal-300 font-medium">11. Workforce Task Queue</p>
              <h3 className="font-display text-base font-semibold text-white">Assign Research Task</h3>
              <select value={taskDept} onChange={(e) => setTaskDept(e.target.value)} className="w-full rounded-lg border border-white/10 bg-[#081214] px-3 py-2 text-xs text-white">
                {data.departments.map((d) => (
                  <option key={d.dept_code} value={d.dept_code}>
                    {d.dept_code} — {d.short_name}
                  </option>
                ))}
              </select>
              <input value={taskAgent} onChange={(e) => setTaskAgent(e.target.value)} placeholder="Assigned agent" className="w-full rounded-lg border border-white/10 bg-[#081214] px-3 py-2 text-xs text-white" />
              <input value={taskTitle} onChange={(e) => setTaskTitle(e.target.value)} placeholder="Task deliverable title" className="w-full rounded-lg border border-white/10 bg-[#081214] px-3 py-2 text-xs text-white" />
              <textarea rows={3} value={taskDetails} onChange={(e) => setTaskDetails(e.target.value)} placeholder="Scope, verification requirements, and target sources..." className="w-full rounded-lg border border-white/10 bg-[#081214] px-3 py-2 text-xs text-white" />
              <button type="submit" disabled={!isAdmin || busyKey === 'add_task'} className="w-full rounded-lg bg-teal-400 hover:bg-teal-300 text-slate-950 font-semibold text-xs py-2.5 disabled:opacity-45 cursor-pointer">
                Queue Task
              </button>
            </form>
          </div>
        )}

        {/* TAB 6: ANALYTICS, ECOSYSTEM BRIDGE, CONFIGURATION & ACTIVITY HISTORY */}
        {tab === 'governance' && (
          <div className="grid lg:grid-cols-2 gap-6">
            <div className="space-y-6">
              <div className="rounded-lg border border-white/10 bg-[#0D1B1E] p-5 space-y-3">
                <h2 className="font-display text-base font-semibold text-white">Read-Only Ecosystem Connections</h2>
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="p-3 rounded-md bg-[#081214] border border-white/10">
                    <span className="text-slate-400 block">Parent Categories</span>
                    <strong className="text-lg font-mono text-white tabular-nums">{data.ecosystemBridge.parent_categories}</strong>
                  </div>
                  <div className="p-3 rounded-md bg-[#081214] border border-white/10">
                    <span className="text-slate-400 block">Parent Approved Products</span>
                    <strong className="text-lg font-mono text-white tabular-nums">{data.ecosystemBridge.parent_approved_products}</strong>
                  </div>
                  <div className="p-3 rounded-md bg-[#081214] border border-white/10">
                    <span className="text-slate-400 block">FINDIT 2070 Opportunities</span>
                    <strong className="text-lg font-mono text-white tabular-nums">{data.ecosystemBridge.findit_2070_opportunities}</strong>
                  </div>
                  <div className="p-3 rounded-md bg-[#081214] border border-white/10">
                    <span className="text-slate-400 block">FINDIT EMPIRE Ventures</span>
                    <strong className="text-lg font-mono text-white tabular-nums">{data.ecosystemBridge.findit_empire_ventures}</strong>
                  </div>
                </div>
              </div>

              <div className="rounded-lg border border-white/10 bg-[#0D1B1E] p-5 space-y-3">
                <div className="flex items-center gap-2 text-white font-semibold text-sm">
                  <Settings className="w-4 h-4 text-teal-300" />
                  Governance Configuration
                </div>
                <div className="divide-y divide-white/10 text-xs">
                  {data.config.map((cfg) => (
                    <div key={cfg.config_key} className="py-2.5 flex items-center justify-between gap-3">
                      <span className="font-mono text-slate-300">{cfg.config_key}</span>
                      <span className="font-mono text-teal-300">{cfg.config_value}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="rounded-lg border border-white/10 bg-[#0D1B1E] p-5 space-y-3">
              <div className="flex items-center gap-2 text-white font-semibold text-sm">
                <History className="w-4 h-4 text-teal-300" />
                Permanent Activity History ({data.history.length})
              </div>
              <div className="divide-y divide-white/10 text-xs max-h-[420px] overflow-y-auto">
                {data.history.map((h) => (
                  <div key={String(h.hist_uid)} className="py-2.5 space-y-1">
                    <div className="flex items-center justify-between text-slate-400 font-mono">
                      <span className="text-teal-300">{String(h.actor)} · {String(h.action_type)}</span>
                      <span>{String(h.created_at).slice(0, 16)}</span>
                    </div>
                    <p className="text-slate-200">{String(h.summary)}</p>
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
