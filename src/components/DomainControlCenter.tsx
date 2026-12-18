import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  Globe,
  History,
  Lock,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';

interface Props {
  authToken: string | null;
  onNotify: (msg: string) => void;
}

export function DomainControlCenter({ authToken, onNotify }: Props) {
  const [data, setData] = useState<Record<string, any> | null>(null);
  const [loading, setLoading] = useState(true);
  const [verifying, setVerifying] = useState(false);
  const [saving, setSaving] = useState(false);

  const [gscToken, setGscToken] = useState('');
  const [forceHttps, setForceHttps] = useState(true);
  const [redirectWww, setRedirectWww] = useState(true);
  const [apexConfirmed, setApexConfirmed] = useState(false);
  const [wwwConfirmed, setWwwConfirmed] = useState(false);

  const syncForm = (cfg: any) => {
    if (!cfg) return;
    setGscToken(String(cfg.gsc_verification_token || ''));
    setForceHttps(Boolean(cfg.force_https));
    setRedirectWww(Boolean(cfg.redirect_www_to_apex));
    setApexConfirmed(Boolean(cfg.firebase_auth_domain_apex_confirmed));
    setWwwConfirmed(Boolean(cfg.firebase_auth_domain_www_confirmed));
  };

  const fetchOverview = useCallback(async () => {
    if (!authToken) return;
    setLoading(true);
    try {
      const res = await fetch('/api/admin/domain-control/overview', {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (!res.ok) throw new Error('Unable to load Domain Control Center');
      const json = await res.json();
      setData(json);
      syncForm(json.config);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Load failed');
    } finally {
      setLoading(false);
    }
  }, [authToken, onNotify]);

  useEffect(() => {
    fetchOverview();
  }, [fetchOverview]);

  const handleVerifyNow = async () => {
    if (!authToken) return;
    setVerifying(true);
    try {
      const res = await fetch('/api/admin/domain-control/verify', {
        method: 'POST',
        headers: { Authorization: `Bearer ${authToken}` },
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Verification failed');
      setData(json.overview);
      syncForm(json.overview?.config);
      onNotify(`Live domain verification completed: ${json.result?.connection_status}`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Verification failed');
    } finally {
      setVerifying(false);
    }
  };

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authToken) return;
    setSaving(true);
    try {
      const res = await fetch('/api/admin/domain-control/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${authToken}` },
        body: JSON.stringify({
          gsc_verification_token: gscToken,
          force_https: forceHttps,
          redirect_www_to_apex: redirectWww,
          firebase_auth_domain_apex_confirmed: apexConfirmed,
          firebase_auth_domain_www_confirmed: wwwConfirmed,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Save failed');
      onNotify(`Saved domain settings (backup created: ${json.backup_uid}).`);
      await fetchOverview();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  const handleRestore = async (backupUid: string) => {
    if (!authToken) return;
    try {
      const res = await fetch(`/api/admin/domain-control/restore/${encodeURIComponent(backupUid)}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (!res.ok) throw new Error('Restore failed');
      onNotify(`Restored domain config snapshot ${backupUid}.`);
      await fetchOverview();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Restore failed');
    }
  };

  if (loading && !data) {
    return <div className="p-8 text-sm text-[#525D55]">Loading Domain Control Center...</div>;
  }

  const cfg = data?.config || {};
  const latest = data?.latest || null;
  const report = latest?.report || {};
  const checks = report.production_checks || [];
  const errors: string[] = latest?.errors || [];
  const actions: string[] = latest?.recommended_actions || [];

  const badgeClass = (status: string) => {
    if (['live', 'verified', 'active', 'confirmed', 'pass'].includes(status)) {
      return 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300';
    }
    if (['ready_pending_gsc_verification', 'configured_locally', 'warn'].includes(status)) {
      return 'bg-sky-100 text-sky-800 dark:bg-sky-950/60 dark:text-sky-300';
    }
    return 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300';
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="rounded-2xl border border-[#DCE2D4] dark:border-[#24322A] bg-white dark:bg-[#141D18] p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <Globe className="w-5 h-5 text-[#0B6E4F]" />
            <h2 className="text-lg font-bold text-[#121A15] dark:text-white">
              DOMAIN CONTROL CENTER — ethiofindit.com
            </h2>
            <span className={`px-2.5 py-0.5 text-[11px] font-semibold rounded-md ${badgeClass(latest?.connection_status || 'pending')}`}>
              {latest?.connection_status || 'NOT VERIFIED YET'}
            </span>
          </div>
          <p className="text-xs text-[#525D55] dark:text-[#A3B1A8] mt-1">
            Primary Canonical: <strong>{cfg.primary_domain || 'https://ethiofindit.com'}</strong> · Secondary: <strong>{cfg.secondary_domain || 'https://www.ethiofindit.com'}</strong> · Last Verified:{' '}
            {cfg.last_verified_at || 'Never'}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={verifying}
            onClick={handleVerifyNow}
            className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#0B6E4F] text-white hover:bg-[#09573E] flex items-center gap-1.5 disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${verifying ? 'animate-spin' : ''}`} />
            {verifying ? 'Verifying Live DNS & TLS...' : 'Run Live Domain Verification'}
          </button>
          <a
            href="/sitemap.xml"
            target="_blank"
            rel="noreferrer"
            className="px-3 py-2 text-xs font-medium rounded-lg border border-[#DCE2D4] dark:border-[#24322A] text-[#121A15] dark:text-white flex items-center gap-1"
          >
            /sitemap.xml <ExternalLink className="w-3 h-3" />
          </a>
          <a
            href="/robots.txt"
            target="_blank"
            rel="noreferrer"
            className="px-3 py-2 text-xs font-medium rounded-lg border border-[#DCE2D4] dark:border-[#24322A] text-[#121A15] dark:text-white flex items-center gap-1"
          >
            /robots.txt <ExternalLink className="w-3 h-3" />
          </a>
        </div>
      </div>

      {/* 6 Core Status Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-6 gap-3">
        {[
          ['Domain Connection', latest?.connection_status || 'pending'],
          ['DNS Verification', latest?.dns_status || 'pending'],
          ['SSL Certificate', latest?.ssl_status || 'pending'],
          ['Firebase Auth', latest?.firebase_status || 'action_required'],
          ['Canonical Redirect', latest?.redirect_status || 'configured_locally'],
          ['Google Indexing', latest?.seo_status || cfg.google_indexing_status || 'pending'],
        ].map(([label, val]) => (
          <div key={String(label)} className="rounded-xl border border-[#DCE2D4] dark:border-[#24322A] bg-white dark:bg-[#141D18] p-3.5">
            <div className="text-[11px] text-[#525D55] dark:text-[#A3B1A8]">{label}</div>
            <div className={`inline-block mt-1.5 px-2 py-0.5 text-[11px] font-bold rounded ${badgeClass(String(val))}`}>
              {String(val).replace(/_/g, ' ')}
            </div>
          </div>
        ))}
      </div>

      {/* SSL Expiry & Errors / Corrective Actions */}
      {(errors.length > 0 || actions.length > 0) && (
        <div className="rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/70 dark:bg-amber-950/20 p-4 space-y-3">
          <div className="flex items-center gap-2 text-sm font-bold text-amber-900 dark:text-amber-300">
            <AlertTriangle className="w-4 h-4" />
            Live Findings & Recommended Corrective Actions
          </div>
          {errors.length > 0 && (
            <ul className="list-disc pl-5 text-xs text-amber-950 dark:text-amber-100 space-y-1">
              {errors.map((e, idx) => <li key={idx}>{e}</li>)}
            </ul>
          )}
          {actions.length > 0 && (
            <div className="pt-2 border-t border-amber-200 dark:border-amber-900/50 space-y-1">
              <div className="text-xs font-bold text-[#121A15] dark:text-white">Exact Required Actions:</div>
              <ol className="list-decimal pl-5 text-xs text-[#121A15] dark:text-emerald-100 space-y-1">
                {actions.map((a, idx) => <li key={idx}>{a}</li>)}
              </ol>
            </div>
          )}
          <div className="flex flex-wrap gap-2 pt-1">
            <a
              href={`https://console.firebase.google.com/project/${cfg.firebase_project_id || 'hypnic-analog-sk4jk'}/authentication/settings`}
              target="_blank"
              rel="noreferrer"
              className="px-3 py-1.5 text-[11px] font-semibold rounded-lg bg-[#0B6E4F] text-white inline-flex items-center gap-1"
            >
              Open Firebase Authorized Domains <ExternalLink className="w-3 h-3" />
            </a>
            <a
              href="https://console.cloud.google.com/run/domains"
              target="_blank"
              rel="noreferrer"
              className="px-3 py-1.5 text-[11px] font-semibold rounded-lg border border-[#DCE2D4] dark:border-[#24322A] bg-white dark:bg-[#141D18] inline-flex items-center gap-1"
            >
              Open Cloud Run Domain Mappings <ExternalLink className="w-3 h-3" />
            </a>
            <a
              href="https://search.google.com/search-console"
              target="_blank"
              rel="noreferrer"
              className="px-3 py-1.5 text-[11px] font-semibold rounded-lg border border-[#DCE2D4] dark:border-[#24322A] bg-white dark:bg-[#141D18] inline-flex items-center gap-1"
            >
              Open Google Search Console <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        </div>
      )}

      {/* Real DNS Lookup Table & Config Form */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-xl border border-[#DCE2D4] dark:border-[#24322A] bg-white dark:bg-[#141D18] p-4 space-y-3">
          <h3 className="text-sm font-bold text-[#121A15] dark:text-white flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-[#0B6E4F]" />
            Observed Live DNS Records (Never Invented)
          </h3>
          {report.dns ? (
            <div className="space-y-2 text-xs font-mono">
              {['apex', 'www'].map((side) => {
                const d = report.dns[side];
                return (
                  <div key={side} className="p-2.5 rounded-lg border border-[#DCE2D4] dark:border-[#24322A] space-y-1">
                    <div className="font-bold text-[#121A15] dark:text-white">{d.host}</div>
                    <div>A: {d.A?.values?.join(', ') || d.A?.error || 'none'}</div>
                    <div>AAAA: {d.AAAA?.values?.join(', ') || d.AAAA?.error || 'none'}</div>
                    <div>CNAME: {d.CNAME?.values?.join(', ') || d.CNAME?.error || 'none'}</div>
                    <div>TXT: {d.TXT?.values?.join(', ') || d.TXT?.error || 'none'}</div>
                    {d.NS && <div>NS: {d.NS?.values?.join(', ') || d.NS?.error || 'none'}</div>}
                  </div>
                );
              })}
              <div className="text-[11px] font-sans text-[#525D55]">
                SSL Expiry: {latest?.ssl_expires_at ? `${latest.ssl_expires_at} (${latest.ssl_days_remaining}d left)` : 'Pending live certificate'}
              </div>
            </div>
          ) : (
            <p className="text-xs text-[#525D55]">Click "Run Live Domain Verification" to query real DNS and TLS status.</p>
          )}
        </div>

        <form onSubmit={handleSaveConfig} className="rounded-xl border border-[#DCE2D4] dark:border-[#24322A] bg-white dark:bg-[#141D18] p-4 space-y-3">
          <h3 className="text-sm font-bold text-[#121A15] dark:text-white flex items-center gap-1.5">
            <Lock className="w-4 h-4 text-[#0B6E4F]" />
            Canonical, Redirect, Firebase & GSC Settings
          </h3>
          <div className="space-y-2 text-xs">
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={forceHttps} onChange={(e) => setForceHttps(e.target.checked)} />
              <span>Redirect HTTP → HTTPS (301) for ethiofindit.com</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={redirectWww} onChange={(e) => setRedirectWww(e.target.checked)} />
              <span>Redirect www.ethiofindit.com → https://ethiofindit.com (301)</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={apexConfirmed} onChange={(e) => setApexConfirmed(e.target.checked)} />
              <span>Confirmed: <code>ethiofindit.com</code> added to Firebase Authorized Domains</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={wwwConfirmed} onChange={(e) => setWwwConfirmed(e.target.checked)} />
              <span>Confirmed: <code>www.ethiofindit.com</code> added to Firebase Authorized Domains</span>
            </label>
            <div className="pt-1">
              <label className="block text-[11px] font-semibold mb-1">Google Search Console Verification Token</label>
              <input
                value={gscToken}
                onChange={(e) => setGscToken(e.target.value)}
                placeholder="Paste real token only (auto-injects meta tag)"
                className="w-full px-3 py-2 text-xs rounded-lg border border-[#DCE2D4] dark:border-[#24322A] bg-transparent"
              />
            </div>
          </div>
          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#0B6E4F] text-white disabled:opacity-50"
          >
            {saving ? 'Saving (with backup)...' : 'Save Domain Settings (Auto-Backup)'}
          </button>
        </form>
      </div>

      {/* Production Verification Matrix */}
      <div className="rounded-xl border border-[#DCE2D4] dark:border-[#24322A] bg-white dark:bg-[#141D18] p-4 space-y-2">
        <h3 className="text-sm font-bold text-[#121A15] dark:text-white">Production Verification Matrix</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
          {checks.map((c: any) => (
            <div key={c.key} className="p-2.5 rounded-lg border border-[#DCE2D4] dark:border-[#24322A] text-xs flex items-start gap-2">
              {c.status === 'pass' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              )}
              <div>
                <div className="font-semibold text-[#121A15] dark:text-white">{c.label}</div>
                <div className="text-[#525D55] dark:text-[#A3B1A8]">{c.detail}</div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Backups & History */}
      <div className="rounded-xl border border-[#DCE2D4] dark:border-[#24322A] bg-white dark:bg-[#141D18] p-4 space-y-2">
        <h3 className="text-sm font-bold text-[#121A15] dark:text-white flex items-center gap-1.5">
          <History className="w-4 h-4 text-[#0B6E4F]" />
          Configuration Backups ({(data?.backups || []).length})
        </h3>
        {(data?.backups || []).length === 0 ? (
          <div className="text-xs text-[#525D55]">Automatic snapshot backups are saved every time you update domain settings.</div>
        ) : (
          <div className="space-y-1.5 max-h-40 overflow-y-auto text-xs">
            {(data?.backups || []).map((b: any) => (
              <div key={b.backup_uid} className="p-2 rounded border border-[#DCE2D4] dark:border-[#24322A] flex justify-between items-center gap-2">
                <span><strong>{b.backup_uid}</strong> · {b.reason} ({b.created_at})</span>
                <button
                  type="button"
                  onClick={() => handleRestore(b.backup_uid)}
                  className="px-2 py-1 rounded border border-[#DCE2D4] dark:border-[#24322A] inline-flex items-center gap-1 font-semibold"
                >
                  <RotateCcw className="w-3 h-3" /> Restore
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
