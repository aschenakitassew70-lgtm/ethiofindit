import {
  CheckCircle2,
  Lock,
  Play,
  Plus,
  RefreshCw,
  ShieldAlert,
  Trash2,
  XCircle,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  CUSTOMER_JOURNEY_STAGES,
  type JourneyStageKey,
} from '../../lib/desireToRevenueEngine';
import {
  deleteD2ROwnerRecord,
  runAutonomousImprovementScan,
  saveD2ROwnerRecord,
  updateD2ROwnerRecord,
  type D2RCustomerRecord,
  type D2RFunnelEvent,
  type D2ROwnerRecord,
} from '../../services/firestoreDesireToRevenue';
import type { LanguageCode, Product } from '../../types/marketplace';

interface SharedOwnerPanelProps {
  language: LanguageCode;
  isOwner: boolean;
  products: Product[];
  events: D2RFunnelEvent[];
  localEvents: D2RFunnelEvent[];
  customerRecords: D2RCustomerRecord[];
  ownerRecords: D2ROwnerRecord[];
  loading: boolean;
  onRefresh: () => void;
  onOpenAuth: () => void;
  onOwnerRecordsChange: (next: D2ROwnerRecord[]) => void;
  onNotify: (msg: string, tone?: 'success' | 'info' | 'error') => void;
}

function OwnerLockNotice({
  isAm,
  onOpenAuth,
  title,
}: {
  isAm: boolean;
  onOpenAuth: () => void;
  title: string;
}) {
  return (
    <div className="p-8 rounded-xl border border-[#C5A059]/35 bg-[#FAF8F3] dark:bg-[#0F1713] text-center space-y-3">
      <Lock className="w-6 h-6 mx-auto text-[#C5A059]" />
      <h3 className="text-base font-semibold text-[#0F291E] dark:text-[#F2EEE6]">{title}</h3>
      <p className="text-xs text-[#556059] dark:text-[#A9B3AD] max-w-md mx-auto">
        {isAm
          ? 'ይህ ክፍል እውነተኛ የገቢ፣ የደንበኛ ባህሪ እና የባለቤት ፈቃድ መረጃዎችን ስለያዘ ለባለቤት (Aschenaki Tassew Andarge) ብቻ የተገደበ ነው።'
          : 'This section holds real revenue, funnel, and approval-gated records restricted strictly to the verified owner account.'}
      </p>
      <button
        type="button"
        onClick={onOpenAuth}
        className="inline-flex items-center px-4 py-2 rounded-lg bg-[#0F291E] dark:bg-[#C5A059] text-[#FAF8F3] dark:text-[#0B100D] text-xs font-semibold cursor-pointer"
      >
        {isAm ? 'በባለቤት መለያ ይግቡ' : 'Sign In as Owner'}
      </button>
    </div>
  );
}

// ── D. 10-Stage Customer Journey ─────────────────────────────────────────────
export function CustomerJourneyPanel({
  language,
  isOwner,
  events,
  localEvents,
  products,
  onNotify,
}: Pick<SharedOwnerPanelProps, 'language' | 'isOwner' | 'events' | 'localEvents' | 'products' | 'onNotify'>) {
  const isAm = language === 'am';
  const activeEvents = isOwner && events.length > 0 ? events : localEvents;
  const sourceLabel =
    isOwner && events.length > 0
      ? isAm ? `ከFirestore (${events.length} እውነተኛ ድርጊቶች)` : `Live Firestore (${events.length} events)`
      : isAm ? `የዚህ ብራውዘር ክፍለ-ጊዜ (${localEvents.length} ድርጊቶች)` : `Current browser session (${localEvents.length} events)`;

  const stageCounts = useMemo(() => {
    const counts: Record<JourneyStageKey, number> = {
      discover: 0,
      understand: 0,
      compare: 0,
      convince: 0,
      choose: 0,
      purchase: 0,
      receive: 0,
      experience: 0,
      review: 0,
      return: 0,
    };
    for (const ev of activeEvents) {
      if (ev.stage in counts) {
        counts[ev.stage as JourneyStageKey] += 1;
      } else if (ev.stage === 'search') {
        counts.discover += 1;
      } else if (ev.stage === 'product_view') {
        counts.compare += 1;
      } else if (ev.stage === 'seller_inquiry' || ev.stage === 'checkout_start') {
        counts.choose += 1;
      }
    }
    return counts;
  }, [activeEvents]);

  const maxCount = Math.max(1, ...Object.values(stageCounts));
  const weakListingsCount = products.filter((p) => !p.description || p.description.length < 60).length;

  const handleQueueStageFix = async (stageLabel: string, improvement: string) => {
    if (!isOwner) {
      onNotify(
        isAm ? 'የማሻሻያ ጥያቄ ለማስቀመጥ የባለቤት መግቢያ ያስፈልጋል።' : 'Sign in as owner to save improvement proposals.',
        'info',
      );
      return;
    }
    try {
      await saveD2ROwnerRecord({
        record_type: 'improvement_proposal',
        title: `Journey Fix — ${stageLabel}`,
        category: 'customer_journey',
        summary: improvement,
        impact_stage: stageLabel.toLowerCase(),
        estimated_cost_etb: 0,
        requires_owner_approval: false,
        priority: 'medium',
        status: 'pending_approval',
      });
      onNotify(isAm ? 'የማሻሻያ ሀሳብ ተቀምጧል።' : `Queued improvement for ${stageLabel}.`, 'success');
    } catch {
      onNotify(isAm ? 'ማስቀመጥ አልተቻለም።' : 'Could not save proposal.', 'error');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h3 className="text-lg font-semibold text-[#0F291E] dark:text-[#F2EEE6]">
            {isAm ? 'ቀጣይ የደንበኛ ጉዞ (10 ደረጃዎች)' : 'Continuous 10-Stage Customer Journey'}
          </h3>
          <p className="text-xs text-[#556059] dark:text-[#A9B3AD] mt-0.5">
            {isAm ? 'የመረጃ ምንጭ፡ ' : 'Source: '}{sourceLabel} · {weakListingsCount} {isAm ? 'አጭር መግለጫ ያላቸው ዝርዝሮች' : 'listings with short descriptions'}
          </p>
        </div>
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        {CUSTOMER_JOURNEY_STAGES.map((stage, idx) => {
          const count = stageCounts[stage.key];
          const prevCount = idx > 0 ? stageCounts[CUSTOMER_JOURNEY_STAGES[idx - 1].key] : count;
          const pctBar = Math.min(100, Math.round((count / maxCount) * 100));
          const dropNote =
            idx > 0 && prevCount > 0 && count < prevCount
              ? `${Math.round(((prevCount - count) / prevCount) * 100)}% ${isAm ? 'መቀነስ' : 'drop from previous'}`
              : isAm ? 'መረጃ እየተሰበሰበ' : 'Tracking live activity';

          return (
            <div
              key={stage.key}
              className="p-4 rounded-xl bg-white dark:bg-[#0B100D] border border-[#141916]/10 dark:border-white/10 space-y-2.5"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[11px] font-mono tabular-nums text-[#8B6E2F] dark:text-[#DFC48C]">
                    {String(stage.step).padStart(2, '0')}
                  </p>
                  <h4 className="text-sm font-semibold text-[#0F291E] dark:text-[#F2EEE6]">
                    {isAm ? stage.labelAm : stage.labelEn}
                  </h4>
                </div>
                <div className="text-right">
                  <p className="text-base font-mono font-bold tabular-nums text-[#0F291E] dark:text-[#F2EEE6]">
                    {count.toLocaleString('en-US')}
                  </p>
                  <p className="text-[11px] text-[#5D6862] dark:text-[#9CA6A0]">{dropNote}</p>
                </div>
              </div>

              <div className="h-1.5 rounded-full bg-[#EFEAE0] dark:bg-white/10 overflow-hidden">
                <div
                  className="h-full bg-[#0F291E] dark:bg-[#C5A059] transition-all duration-200"
                  style={{ width: `${pctBar}%` }}
                />
              </div>

              <p className="text-xs text-[#3C4641] dark:text-[#CBD3CE]">
                {isAm ? stage.goalAm : stage.goalEn}
              </p>
              <div className="pt-2 border-t border-[#141916]/8 dark:border-white/8 space-y-1 text-[11px]">
                <p className="text-[#8A3B22] dark:text-[#E59D84]">
                  {isAm ? 'እንቅፋት፡ ' : 'Obstacle: '}{isAm ? stage.typicalObstacleAm : stage.typicalObstacleEn}
                </p>
                <p className="text-[#1B6B4F] dark:text-[#6FB5AC]">
                  {isAm ? 'ማሻሻያ፡ ' : 'Improvement: '}{isAm ? stage.improvementAm : stage.improvementEn}
                </p>
              </div>
              {isOwner && (
                <button
                  type="button"
                  onClick={() =>
                    void handleQueueStageFix(stage.labelEn, stage.improvementEn)
                  }
                  className="text-[11px] font-semibold text-[#0F291E] dark:text-[#DFC48C] underline underline-offset-4 cursor-pointer"
                >
                  {isAm ? 'ወደ ማሻሻያ ዝርዝር ጨምር' : 'Queue improvement proposal'}
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ── G. Revenue Conversion Intelligence ───────────────────────────────────────
export function RevenueFunnelPanel({
  language,
  isOwner,
  events,
  ownerRecords,
  onOpenAuth,
  onOwnerRecordsChange,
  onNotify,
}: SharedOwnerPanelProps) {
  const isAm = language === 'am';
  const [cacTitle, setCacTitle] = useState('');
  const [cacAmount, setCacAmount] = useState('');
  const [cacChannel, setCacChannel] = useState('organic');
  const [savingCac, setSavingCac] = useState(false);

  if (!isOwner) {
    return (
      <OwnerLockNotice
        isAm={isAm}
        onOpenAuth={onOpenAuth}
        title={isAm ? 'የገቢና ፈነል ትንተና (ለባለቤት ብቻ)' : 'Revenue Conversion Intelligence (Owner Only)'}
      />
    );
  }

  const sessions = new Set(events.map((e) => e.session_id || e.actor_uid)).size;
  const searches = events.filter((e) => e.stage === 'search').length;
  const productViews = events.filter((e) => e.stage === 'product_view').length;
  const inquiries = events.filter((e) => e.stage === 'seller_inquiry').length;
  const qualifiedLeads = events.filter((e) => e.stage === 'qualified_lead').length;
  const checkoutStarts = events.filter((e) => e.stage === 'checkout_start').length;
  const purchases = events.filter((e) => e.stage === 'purchase');
  const returnEvents = events.filter((e) => e.stage === 'return').length;
  const totalSalesEtb = purchases.reduce((s, e) => s + (e.value_etb || 0), 0);
  const totalCommissionEtb = purchases.reduce((s, e) => s + (e.commission_etb || 0), 0);
  const uniqueBuyers = new Set(purchases.map((e) => e.actor_uid)).size;
  const cacRecords = ownerRecords.filter((r) => r.record_type === 'cac_expense');
  const totalCacEtb = cacRecords.reduce((s, r) => s + (r.amount_etb || 0), 0);
  const cacPerCustomer = uniqueBuyers > 0 ? totalCacEtb / uniqueBuyers : null;
  const revPerCustomer = uniqueBuyers > 0 ? totalSalesEtb / uniqueBuyers : null;

  const funnelRows = [
    { label: isAm ? 'ጎብኚዎች / ክፍለ-ጊዜዎች' : 'Visitors (unique sessions)', value: sessions },
    { label: isAm ? 'የፍለጋ እንቅስቃሴዎች' : 'Search activity', value: searches },
    { label: isAm ? 'የምርት እይታዎች' : 'Product views', value: productViews },
    { label: isAm ? 'የሻጭ ጥያቄዎች' : 'Seller inquiries', value: inquiries },
    { label: isAm ? 'ብቁ ደንበኞች (leads)' : 'Qualified leads', value: qualifiedLeads },
    { label: isAm ? 'የግዢ ጅምሮች' : 'Checkout starts', value: checkoutStarts },
    { label: isAm ? 'የተጠናቀቁ ግዢዎች' : 'Completed purchases', value: purchases.length },
    { label: isAm ? 'ተመላሽ ድርጊቶች' : 'Repeat / return actions', value: returnEvents },
  ];

  const handleAddCac = async (e: React.FormEvent) => {
    e.preventDefault();
    const amount = Number(cacAmount);
    if (!cacTitle.trim() || !Number.isFinite(amount) || amount < 0) return;
    setSavingCac(true);
    try {
      const rec = await saveD2ROwnerRecord({
        record_type: 'cac_expense',
        title: cacTitle.trim(),
        channel: cacChannel,
        amount_etb: amount,
        status: 'logged',
      });
      onOwnerRecordsChange([rec, ...ownerRecords]);
      setCacTitle('');
      setCacAmount('');
      onNotify(isAm ? 'እውነተኛ የማስተዋወቂያ ወጪ ተመዝግቧል።' : 'Acquisition expense logged.', 'success');
    } catch {
      onNotify(isAm ? 'መመዝገብ አልተቻለም።' : 'Failed to log expense.', 'error');
    } finally {
      setSavingCac(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="p-4 rounded-xl bg-white dark:bg-[#0B100D] border border-[#141916]/10 dark:border-white/10">
          <p className="text-[11px] text-[#5D6862] dark:text-[#9CA6A0]">{isAm ? 'እውነተኛ ኮሚሽን' : 'Actual Commissions'}</p>
          <p className="mt-1 text-xl font-mono font-bold tabular-nums text-[#0F291E] dark:text-[#DFC48C]">
            {Math.round(totalCommissionEtb).toLocaleString('en-US')} ETB
          </p>
        </div>
        <div className="p-4 rounded-xl bg-white dark:bg-[#0B100D] border border-[#141916]/10 dark:border-white/10">
          <p className="text-[11px] text-[#5D6862] dark:text-[#9CA6A0]">{isAm ? 'የተመዘገበ የግዢ ዋጋ' : 'Verified Purchase Volume'}</p>
          <p className="mt-1 text-xl font-mono font-bold tabular-nums text-[#0F291E] dark:text-[#F2EEE6]">
            {Math.round(totalSalesEtb).toLocaleString('en-US')} ETB
          </p>
        </div>
        <div className="p-4 rounded-xl bg-white dark:bg-[#0B100D] border border-[#141916]/10 dark:border-white/10">
          <p className="text-[11px] text-[#5D6862] dark:text-[#9CA6A0]">{isAm ? 'የአንድ ደንበኛ ወጪ (CAC)' : 'Customer Acquisition Cost'}</p>
          <p className="mt-1 text-xl font-mono font-bold tabular-nums text-[#0F291E] dark:text-[#F2EEE6]">
            {cacPerCustomer === null ? (isAm ? 'ውሂብ የለም' : 'No buyers yet') : `${Math.round(cacPerCustomer).toLocaleString('en-US')} ETB`}
          </p>
          <p className="text-[11px] text-[#6B746E] dark:text-[#98A39C]">
            {isAm ? 'ጠቅላላ ወጪ፡ ' : 'Logged spend: '}{Math.round(totalCacEtb).toLocaleString('en-US')} ETB
          </p>
        </div>
        <div className="p-4 rounded-xl bg-white dark:bg-[#0B100D] border border-[#141916]/10 dark:border-white/10">
          <p className="text-[11px] text-[#5D6862] dark:text-[#9CA6A0]">{isAm ? 'ገቢ በአንድ ደንበኛ' : 'Revenue per Customer'}</p>
          <p className="mt-1 text-xl font-mono font-bold tabular-nums text-[#0F291E] dark:text-[#F2EEE6]">
            {revPerCustomer === null ? '—' : `${Math.round(revPerCustomer).toLocaleString('en-US')} ETB`}
          </p>
        </div>
      </div>

      {/* Funnel table */}
      <div className="overflow-x-auto border border-[#141916]/10 dark:border-white/10 rounded-xl bg-white dark:bg-[#0B100D]">
        <table className="w-full text-left text-xs min-w-[460px]">
          <thead className="bg-[#F3EEE4] dark:bg-[#131C18] text-[#3F4944] dark:text-[#B9C2BC]">
            <tr>
              <th className="py-2.5 px-4 font-semibold">{isAm ? 'የገቢ ፈነል ደረጃ' : 'Funnel Metric'}</th>
              <th className="py-2.5 px-4 font-semibold text-right">{isAm ? 'እውነተኛ ቆጠራ' : 'Recorded Count'}</th>
              <th className="py-2.5 px-4 font-semibold text-right">{isAm ? 'ከቀደመው ልወጣ' : 'Step Conversion'}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#141916]/8 dark:divide-white/8">
            {funnelRows.map((row, i) => {
              const prev = i > 0 ? funnelRows[i - 1].value : row.value;
              const rate = prev > 0 ? `${Math.round((row.value / prev) * 100)}%` : '—';
              return (
                <tr key={row.label}>
                  <td className="py-2.5 px-4 font-medium">{row.label}</td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums">{row.value.toLocaleString('en-US')}</td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums text-[#5D6862] dark:text-[#9CA6A0]">
                    {i === 0 ? '100%' : rate}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Real CAC Expense Log */}
      <div className="p-5 rounded-xl bg-[#FAF8F3] dark:bg-[#0F1713] border border-[#141916]/10 dark:border-white/10 space-y-4">
        <div>
          <h4 className="text-sm font-semibold text-[#0F291E] dark:text-[#F2EEE6]">
            {isAm ? 'እውነተኛ የደንበኛ ማግኛ ወጪ (CAC) መዝግብ' : 'Log Actual Acquisition Cost (CAC)'}
          </h4>
          <p className="text-xs text-[#556059] dark:text-[#A9B3AD]">
            {isAm ? 'ግምታዊ ቁጥር አንጠቀምም — የወጣ እውነተኛ የማስታወቂያ ወጪን ብቻ ያስገቡ።' : 'No simulated CAC numbers — record only real spend to compute true payback.'}
          </p>
        </div>
        <form onSubmit={handleAddCac} className="grid gap-2.5 sm:grid-cols-[1.5fr_1fr_1fr_auto]">
          <input
            type="text"
            required
            value={cacTitle}
            onChange={(e) => setCacTitle(e.target.value)}
            placeholder={isAm ? 'የወጪ መግለጫ' : 'Campaign or referral cost'}
            className="h-10 px-3 rounded-lg bg-white dark:bg-[#0B100D] border border-[#141916]/15 dark:border-white/15 text-xs"
          />
          <input
            type="number"
            min="0"
            required
            value={cacAmount}
            onChange={(e) => setCacAmount(e.target.value)}
            placeholder="ETB"
            className="h-10 px-3 rounded-lg bg-white dark:bg-[#0B100D] border border-[#141916]/15 dark:border-white/15 text-xs font-mono tabular-nums"
          />
          <select
            value={cacChannel}
            onChange={(e) => setCacChannel(e.target.value)}
            className="h-10 px-3 rounded-lg bg-white dark:bg-[#0B100D] border border-[#141916]/15 dark:border-white/15 text-xs"
          >
            <option value="organic">Organic / SEO</option>
            <option value="telegram">Telegram</option>
            <option value="referral">Referral Payout</option>
            <option value="paid_ads">Paid Ads</option>
            <option value="seller_outreach">Seller Outreach</option>
          </select>
          <button
            type="submit"
            disabled={savingCac}
            className="h-10 px-4 inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#0F291E] dark:bg-[#C5A059] text-[#FAF8F3] dark:text-[#0B100D] text-xs font-semibold cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{isAm ? 'መዝግብ' : 'Add'}</span>
          </button>
        </form>
        {cacRecords.length > 0 && (
          <div className="divide-y divide-[#141916]/8 dark:divide-white/8 text-xs">
            {cacRecords.slice(0, 6).map((r) => (
              <div key={r.record_uid} className="py-2 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <span className="font-medium">{r.title}</span>
                  <span className="text-[#5D6862] dark:text-[#9CA6A0]"> · {r.channel || 'general'}</span>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span className="font-mono tabular-nums">{Math.round(r.amount_etb || 0).toLocaleString('en-US')} ETB</span>
                  <button
                    type="button"
                    aria-label="Delete expense"
                    onClick={async () => {
                      await deleteD2ROwnerRecord(r.record_uid);
                      onOwnerRecordsChange(ownerRecords.filter((x) => x.record_uid !== r.record_uid));
                    }}
                    className="text-[#8A3B22] dark:text-[#E59D84] cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ── I. Autonomous Daily Improvement Engine ───────────────────────────────────
export function AutonomousImprovementPanel({
  language,
  isOwner,
  products,
  events,
  customerRecords,
  ownerRecords,
  onOpenAuth,
  onOwnerRecordsChange,
  onNotify,
}: SharedOwnerPanelProps) {
  const isAm = language === 'am';
  const [running, setRunning] = useState(false);

  if (!isOwner) {
    return (
      <OwnerLockNotice
        isAm={isAm}
        onOpenAuth={onOpenAuth}
        title={isAm ? 'ዕለታዊ ራስ-ማሻሻያ ሞተር (ለባለቤት ብቻ)' : 'Autonomous Daily Improvement (Owner Only)'}
      />
    );
  }

  const proposals = ownerRecords.filter((r) => r.record_type === 'improvement_proposal');
  const snapshots = ownerRecords.filter((r) => r.record_type === 'daily_analysis');

  const handleRunScan = async () => {
    setRunning(true);
    try {
      const scan = runAutonomousImprovementScan(products, events, customerRecords);
      const created: D2ROwnerRecord[] = [];
      const snap = await saveD2ROwnerRecord({
        record_type: 'daily_analysis',
        title: `Daily Scan — ${new Date().toISOString().slice(0, 10)}`,
        summary: scan.summary,
        period_key: new Date().toISOString().slice(0, 10),
        metrics_json: JSON.stringify(scan.metrics),
        status: 'logged',
      });
      created.push(snap);

      const existingTitles = new Set(proposals.map((p) => p.title));
      for (const prop of scan.proposals) {
        if (existingTitles.has(prop.title)) continue;
        const saved = await saveD2ROwnerRecord({
          record_type: 'improvement_proposal',
          title: prop.title,
          category: prop.category,
          summary: prop.summary,
          evidence: prop.evidence,
          impact_stage: prop.impact_stage,
          estimated_cost_etb: prop.estimated_cost_etb,
          requires_owner_approval: prop.requires_owner_approval,
          priority: prop.priority,
          product_id: prop.product_id,
          seller_name: prop.seller_name,
          status: 'pending_approval',
        });
        created.push(saved);
      }

      onOwnerRecordsChange([...created, ...ownerRecords]);
      onNotify(
        isAm
          ? `ዕለታዊ ትንተና ተጠናቀቀ (${created.length - 1} አዲስ የማሻሻያ ሀሳቦች)።`
          : `Daily scan complete — ${created.length - 1} new proposal(s) saved.`,
        'success',
      );
    } catch {
      onNotify(isAm ? 'ትንተና ማካሄድ አልተቻለም።' : 'Could not complete scan right now.', 'error');
    } finally {
      setRunning(false);
    }
  };

  const handleDecision = async (rec: D2ROwnerRecord, status: D2ROwnerRecord['status']) => {
    try {
      const updated = await updateD2ROwnerRecord({ ...rec, status });
      onOwnerRecordsChange(ownerRecords.map((x) => (x.record_uid === rec.record_uid ? updated : x)));
      onNotify(isAm ? 'ውሳኔ ተመዝግቧል።' : `Proposal marked ${status}.`, 'success');
    } catch {
      onNotify(isAm ? 'ማዘመን አልተቻለም።' : 'Could not update proposal.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 p-5 rounded-xl bg-[#FAF8F3] dark:bg-[#0F1713] border border-[#C5A059]/30">
        <div className="space-y-1 max-w-xl">
          <h3 className="text-base font-semibold text-[#0F291E] dark:text-[#F2EEE6]">
            {isAm ? 'ዕለታዊ ፍለጋ፣ ክፍተት እና ማሻሻያ ትንተና' : 'Daily Search, Gap & Presentation Analyzer'}
          </h3>
          <p className="text-xs text-[#556059] dark:text-[#A9B3AD]">
            {isAm
              ? 'ሁሉም እውነተኛ ዝርዝሮች፣ ያልተመለሱ ፍለጋዎች፣ የጎደሉ ፎቶዎችና ግምገማዎች ይመረመራሉ። ማንኛውም የገንዘብ ወጪ ያለ ባለቤት ፈቃድ አይፈጸምም።'
              : 'Scans live listings, unanswered searches, missing photos, abandoned journeys, and low ratings. Paid promotions always require explicit owner approval.'}
          </p>
        </div>
        <button
          type="button"
          disabled={running}
          onClick={() => void handleRunScan()}
          className="inline-flex items-center gap-2 h-10 px-4 rounded-lg bg-[#0F291E] dark:bg-[#C5A059] text-[#FAF8F3] dark:text-[#0B100D] text-xs font-semibold cursor-pointer whitespace-nowrap disabled:opacity-60"
        >
          {running ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />}
          <span>{running ? (isAm ? 'በመመርመር ላይ…' : 'Scanning…') : isAm ? 'ዕለታዊ ትንተና አሂድ' : 'Run Real Analysis Scan'}</span>
        </button>
      </div>

      {snapshots.length > 0 && (
        <div className="p-4 rounded-xl bg-white dark:bg-[#0B100D] border border-[#141916]/10 dark:border-white/10 text-xs space-y-1">
          <p className="font-semibold text-[#0F291E] dark:text-[#DFC48C]">{snapshots[0].title}</p>
          <p className="text-[#3C4641] dark:text-[#CBD3CE]">{snapshots[0].summary}</p>
        </div>
      )}

      <div className="space-y-3">
        <h4 className="text-sm font-semibold text-[#0F291E] dark:text-[#F2EEE6]">
          {isAm ? `የማሻሻያ ሀሳቦች (${proposals.length})` : `Improvement Proposals (${proposals.length})`}
        </h4>
        {proposals.length === 0 ? (
          <p className="text-xs text-[#556059] dark:text-[#A9B3AD] p-5 rounded-xl border border-[#141916]/10 dark:border-white/10">
            {isAm ? 'የመጀመሪያውን ትንተና ለማፍራት "ዕለታዊ ትንተና አሂድ" የሚለውን ይጫኑ።' : 'Click "Run Real Analysis Scan" to inspect live inventory and customer activity.'}
          </p>
        ) : (
          proposals.map((p) => (
            <div
              key={p.record_uid}
              className="p-4 rounded-xl bg-white dark:bg-[#0B100D] border border-[#141916]/10 dark:border-white/10 space-y-2"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="space-y-1 min-w-0">
                  <p className="text-[11px] text-[#6B746E] dark:text-[#98A39C]">
                    {(p.category || 'general').replace(/_/g, ' ')} · {p.priority || 'medium'} priority · {p.status.replace(/_/g, ' ')}
                    {p.requires_owner_approval ? ` · ${isAm ? 'የገንዘብ ፈቃድ ያስፈልጋል' : 'Owner financial authorization required'}` : ''}
                  </p>
                  <h5 className="text-sm font-semibold text-[#0F291E] dark:text-[#F2EEE6] flex items-center gap-1.5">
                    {p.requires_owner_approval && <ShieldAlert className="w-4 h-4 text-[#C5A059] shrink-0" />}
                    <span>{p.title}</span>
                  </h5>
                </div>
                {(p.estimated_cost_etb || 0) > 0 && (
                  <span className="font-mono tabular-nums text-xs text-[#8A3B22] dark:text-[#E59D84]">
                    Est. {Math.round(p.estimated_cost_etb || 0).toLocaleString('en-US')} ETB
                  </span>
                )}
              </div>
              <p className="text-xs text-[#3C4641] dark:text-[#CBD3CE]">{p.summary}</p>
              {p.evidence && (
                <p className="text-[11px] text-[#5D6862] dark:text-[#9CA6A0]">{p.evidence}</p>
              )}
              {p.status === 'pending_approval' && (
                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => void handleDecision(p, 'approved')}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#0F291E] dark:bg-[#C5A059] text-[#FAF8F3] dark:text-[#0B100D] text-[11px] font-semibold cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>{isAm ? 'አጽድቅ' : 'Approve'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDecision(p, 'rejected')}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#141916]/15 dark:border-white/15 text-[11px] font-medium cursor-pointer"
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    <span>{isAm ? 'አትቀበል' : 'Reject'}</span>
                  </button>
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}

// ── J. Dedicated Owner Analytics Dashboard ───────────────────────────────────
export function OwnerDashboardPanel({
  language,
  isOwner,
  products,
  events,
  customerRecords,
  ownerRecords,
  onOpenAuth,
}: SharedOwnerPanelProps) {
  const isAm = language === 'am';

  if (!isOwner) {
    return (
      <OwnerLockNotice
        isAm={isAm}
        onOpenAuth={onOpenAuth}
        title={isAm ? 'የባለቤት ትንተና ዳሽቦርድ' : 'Owner Desire-to-Revenue Dashboard'}
      />
    );
  }

  const searchEvents = events.filter((e) => e.stage === 'search' && e.problem_query);
  const topProblems: Array<[string, number]> = Object.entries(
    searchEvents.reduce<Record<string, number>>((acc, e) => {
      const k = (e.problem_query || '').trim().slice(0, 60);
      if (k) acc[k] = (acc[k] || 0) + 1;
      return acc;
    }, {}),
  )
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5);

  const topCategories: Array<[string, number]> = Object.entries(
    events.reduce<Record<string, number>>((acc, e) => {
      if (e.category_slug) acc[e.category_slug] = (acc[e.category_slug] || 0) + 1;
      return acc;
    }, {}),
  )
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5);

  const topConvincing: Array<[string, number]> = Object.entries(
    events
      .filter((e) => e.stage === 'convince' && e.product_title)
      .reduce<Record<string, number>>((acc, e) => {
        const k = e.product_title || '';
        acc[k] = (acc[k] || 0) + 1;
        return acc;
      }, {}),
  )
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5);

  const abandonReasons: Array<[string, number]> = Object.entries(
    events
      .filter((e) => e.stage === 'abandon')
      .reduce<Record<string, number>>((acc, e) => {
        const k = e.reason || 'Not specified';
        acc[k] = (acc[k] || 0) + 1;
        return acc;
      }, {}),
  ).sort((a, b) => b[1] - a[1]);

  const reviews = customerRecords.filter((r) => r.record_type === 'review' && typeof r.rating === 'number');
  const avgSatisfaction =
    reviews.length > 0
      ? reviews.reduce((s, r) => s + (r.rating || 0), 0) / reviews.length
      : null;

  const returnUsers = new Set(
    customerRecords
      .filter((r) => r.record_type === 'saved_search' || r.record_type === 'price_alert' || r.record_type === 'reorder_reminder')
      .map((r) => r.owner_uid),
  ).size;

  const purchases = events.filter((e) => e.stage === 'purchase');
  const totalRevenue = purchases.reduce((s, e) => s + (e.value_etb || 0), 0);
  const sessions = new Set(events.map((e) => e.session_id || e.actor_uid)).size;
  const convRate = sessions > 0 ? ((purchases.length / sessions) * 100).toFixed(1) : null;

  const sellerStats: Array<{ name: string; listings: number; views: number; sales: number; verified: boolean }> =
    Object.values(
      products.reduce<Record<string, { name: string; listings: number; views: number; sales: number; verified: boolean }>>(
        (acc, p) => {
          const name = p.seller_name || 'Marketplace Seller';
          if (!acc[name]) acc[name] = { name, listings: 0, views: 0, sales: 0, verified: Boolean(p.seller_verified) };
          acc[name].listings += 1;
          acc[name].views += p.views || 0;
          acc[name].sales += p.sales_count || 0;
          if (p.seller_verified) acc[name].verified = true;
          return acc;
        },
        {},
      ),
    )
      .sort((a, b) => b.sales - a.sales || b.views - a.views)
      .slice(0, 6);

  const pendingProposals = ownerRecords.filter(
    (r) => r.record_type === 'improvement_proposal' && r.status === 'pending_approval',
  );

  return (
    <div className="space-y-6">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="p-4 rounded-xl bg-white dark:bg-[#0B100D] border border-[#141916]/10 dark:border-white/10">
          <p className="text-[11px] text-[#5D6862] dark:text-[#9CA6A0]">{isAm ? 'የልወጣ መጠን' : 'Conversion Rate'}</p>
          <p className="mt-1 text-xl font-mono font-bold tabular-nums text-[#0F291E] dark:text-[#F2EEE6]">
            {convRate === null ? '—' : `${convRate}%`}
          </p>
        </div>
        <div className="p-4 rounded-xl bg-white dark:bg-[#0B100D] border border-[#141916]/10 dark:border-white/10">
          <p className="text-[11px] text-[#5D6862] dark:text-[#9CA6A0]">{isAm ? 'የደንበኛ እርካታ' : 'Customer Satisfaction'}</p>
          <p className="mt-1 text-xl font-mono font-bold tabular-nums text-[#0F291E] dark:text-[#DFC48C]">
            {avgSatisfaction === null ? (isAm ? 'ግምገማ የለም' : 'No reviews yet') : `${avgSatisfaction.toFixed(1)} / 5`}
          </p>
        </div>
        <div className="p-4 rounded-xl bg-white dark:bg-[#0B100D] border border-[#141916]/10 dark:border-white/10">
          <p className="text-[11px] text-[#5D6862] dark:text-[#9CA6A0]">{isAm ? 'ተመላሽ ደንበኞች' : 'Returning Customers'}</p>
          <p className="mt-1 text-xl font-mono font-bold tabular-nums text-[#0F291E] dark:text-[#F2EEE6]">
            {returnUsers.toLocaleString('en-US')}
          </p>
        </div>
        <div className="p-4 rounded-xl bg-white dark:bg-[#0B100D] border border-[#141916]/10 dark:border-white/10">
          <p className="text-[11px] text-[#5D6862] dark:text-[#9CA6A0]">{isAm ? 'የተገኘ ገቢ' : 'Verified Revenue'}</p>
          <p className="mt-1 text-xl font-mono font-bold tabular-nums text-[#0F291E] dark:text-[#DFC48C]">
            {Math.round(totalRevenue).toLocaleString('en-US')} ETB
          </p>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="p-4 rounded-xl bg-white dark:bg-[#0B100D] border border-[#141916]/10 dark:border-white/10 space-y-2">
          <h4 className="text-sm font-semibold text-[#0F291E] dark:text-[#DFC48C]">
            {isAm ? 'ደንበኞች ለመፍታት የሚፈልጉት ችግር' : 'Problems Customers Are Solving'}
          </h4>
          {topProblems.length === 0 ? (
            <p className="text-xs text-[#6B746E] dark:text-[#98A39C]">No problem searches recorded yet.</p>
          ) : (
            <ul className="divide-y divide-[#141916]/8 dark:divide-white/8 text-xs">
              {topProblems.map(([q, c]) => (
                <li key={q} className="py-1.5 flex justify-between gap-2">
                  <span className="truncate">{q}</span>
                  <span className="font-mono tabular-nums shrink-0">{c}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="p-4 rounded-xl bg-white dark:bg-[#0B100D] border border-[#141916]/10 dark:border-white/10 space-y-2">
          <h4 className="text-sm font-semibold text-[#0F291E] dark:text-[#DFC48C]">
            {isAm ? 'በብዛት የተጠየቁ መፍትሄዎች' : 'Most Requested Categories'}
          </h4>
          {topCategories.length === 0 ? (
            <p className="text-xs text-[#6B746E] dark:text-[#98A39C]">No category demand logged yet.</p>
          ) : (
            <ul className="divide-y divide-[#141916]/8 dark:divide-white/8 text-xs">
              {topCategories.map(([cat, c]) => (
                <li key={cat} className="py-1.5 flex justify-between gap-2">
                  <span>{cat}</span>
                  <span className="font-mono tabular-nums">{c}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="p-4 rounded-xl bg-white dark:bg-[#0B100D] border border-[#141916]/10 dark:border-white/10 space-y-2">
          <h4 className="text-sm font-semibold text-[#0F291E] dark:text-[#DFC48C]">
            {isAm ? 'በጣም የታዩ ባለ 10 ክፍል መግለጫዎች' : 'Most Viewed Persuasive Presentations'}
          </h4>
          {topConvincing.length === 0 ? (
            <p className="text-xs text-[#6B746E] dark:text-[#98A39C]">No 10-part presentations opened yet.</p>
          ) : (
            <ul className="divide-y divide-[#141916]/8 dark:divide-white/8 text-xs">
              {topConvincing.map(([title, c]) => (
                <li key={title} className="py-1.5 flex justify-between gap-2">
                  <span className="truncate">{title}</span>
                  <span className="font-mono tabular-nums shrink-0">{c}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="p-4 rounded-xl bg-white dark:bg-[#0B100D] border border-[#141916]/10 dark:border-white/10 space-y-2">
          <h4 className="text-sm font-semibold text-[#8A3B22] dark:text-[#E59D84]">
            {isAm ? 'ግዢ የተቋረጠባቸው ምክንያቶች' : 'Reasons Customers Abandon Purchases'}
          </h4>
          {abandonReasons.length === 0 ? (
            <p className="text-xs text-[#6B746E] dark:text-[#98A39C]">No abandonment reasons logged yet.</p>
          ) : (
            <ul className="divide-y divide-[#141916]/8 dark:divide-white/8 text-xs">
              {abandonReasons.map(([r, c]) => (
                <li key={r} className="py-1.5 flex justify-between gap-2">
                  <span className="truncate">{r}</span>
                  <span className="font-mono tabular-nums shrink-0">{c}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* Seller Performance */}
      <div className="overflow-x-auto border border-[#141916]/10 dark:border-white/10 rounded-xl bg-white dark:bg-[#0B100D]">
        <table className="w-full text-left text-xs min-w-[520px]">
          <thead className="bg-[#F3EEE4] dark:bg-[#131C18] text-[#3F4944] dark:text-[#B9C2BC]">
            <tr>
              <th className="py-2.5 px-4 font-semibold">{isAm ? 'ሻጭ' : 'Seller'}</th>
              <th className="py-2.5 px-4 font-semibold">{isAm ? 'ማረጋገጫ' : 'Status'}</th>
              <th className="py-2.5 px-4 font-semibold text-right">{isAm ? 'ዝርዝሮች' : 'Listings'}</th>
              <th className="py-2.5 px-4 font-semibold text-right">{isAm ? 'እይታዎች' : 'Views'}</th>
              <th className="py-2.5 px-4 font-semibold text-right">{isAm ? 'ሽያጮች' : 'Recorded Sales'}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#141916]/8 dark:divide-white/8">
            {sellerStats.map((s) => (
              <tr key={s.name}>
                <td className="py-2.5 px-4 font-medium">{s.name}</td>
                <td className="py-2.5 px-4">{s.verified ? (isAm ? 'የተረጋገጠ' : 'Verified') : (isAm ? 'ያልተረጋገጠ' : 'Pending')}</td>
                <td className="py-2.5 px-4 text-right font-mono tabular-nums">{s.listings}</td>
                <td className="py-2.5 px-4 text-right font-mono tabular-nums">{s.views.toLocaleString('en-US')}</td>
                <td className="py-2.5 px-4 text-right font-mono tabular-nums">{s.sales}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Recommended Next Improvements */}
      <div className="p-4 rounded-xl bg-[#FAF8F3] dark:bg-[#0F1713] border border-[#C5A059]/30 space-y-2">
        <h4 className="text-sm font-semibold text-[#0F291E] dark:text-[#DFC48C]">
          {isAm ? 'የሚመከሩ ቀጣይ ማሻሻያዎች' : 'Recommended Next Improvements'}
        </h4>
        {pendingProposals.length === 0 ? (
          <p className="text-xs text-[#556059] dark:text-[#A9B3AD]">
            {isAm ? 'አዲስ ምክረ-ሀሳብ ለማየት በ "Autonomous Review" ክፍል ዕለታዊ ትንተና ያሂዱ።' : 'Run a scan in the Autonomous Review tab to populate actionable recommendations.'}
          </p>
        ) : (
          <ul className="space-y-1.5 text-xs text-[#3C4641] dark:text-[#CBD3CE]">
            {pendingProposals.slice(0, 5).map((p) => (
              <li key={p.record_uid}>
                {p.title}
                {p.requires_owner_approval ? ` (${isAm ? 'ፈቃድ ያስፈልጋል' : 'requires approval'})` : ''}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
