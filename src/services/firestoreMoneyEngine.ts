import { collection, doc, getCountFromServer, setDoc } from 'firebase/firestore';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';

export interface MoneyEngineCloudStatus {
  authenticated: boolean;
  emailVerified: boolean;
  email: string | null;
  opportunitiesCount: number | null;
  buyersCount: number | null;
  suppliersCount: number | null;
  transactionsCount: number | null;
  commissionsCount: number | null;
  error?: string;
}

export interface MoneyEngineFirestoreBundle {
  money_opportunities: Array<Record<string, unknown>>;
  money_buyers: Array<Record<string, unknown>>;
  money_suppliers: Array<Record<string, unknown>>;
  money_matches: Array<Record<string, unknown>>;
  money_quotations: Array<Record<string, unknown>>;
  money_transactions: Array<Record<string, unknown>>;
  money_commissions: Array<Record<string, unknown>>;
  money_expenses: Array<Record<string, unknown>>;
  money_tasks: Array<Record<string, unknown>>;
  money_worker_logs: Array<Record<string, unknown>>;
  money_settings: Array<Record<string, unknown>>;
}

function waitForAuth(): Promise<User | null> {
  if (auth.currentUser) return Promise.resolve(auth.currentUser);
  return new Promise((resolve) => {
    let settled = false;
    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        unsub();
        resolve(auth.currentUser);
      }
    }, 1500);
    const unsub = onAuthStateChanged(auth, (u) => {
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        unsub();
        resolve(u);
      }
    });
  });
}

function safeId(raw: unknown, fallback = 'me'): string {
  const cleaned = String(raw ?? fallback)
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 96);
  return cleaned.length >= 2 ? cleaned : `${fallback}_${cleaned || '01'}`;
}

function cap(raw: unknown, max: number): string {
  return String(raw ?? '').slice(0, max);
}

export async function fetchMoneyEngineCloudStatus(): Promise<MoneyEngineCloudStatus> {
  const user = await waitForAuth();
  if (!user || !user.emailVerified) {
    return {
      authenticated: Boolean(user),
      emailVerified: Boolean(user?.emailVerified),
      email: user?.email ?? null,
      opportunitiesCount: null,
      buyersCount: null,
      suppliersCount: null,
      transactionsCount: null,
      commissionsCount: null,
      error: 'Sign in with verified Admin Google account to inspect Money Engine Firestore collections.',
    };
  }
  try {
    const [oSnap, bSnap, sSnap, tSnap, cSnap] = await Promise.all([
      getCountFromServer(collection(db, 'money_opportunities')),
      getCountFromServer(collection(db, 'money_buyers')),
      getCountFromServer(collection(db, 'money_suppliers')),
      getCountFromServer(collection(db, 'money_transactions')),
      getCountFromServer(collection(db, 'money_commissions')),
    ]);
    return {
      authenticated: true,
      emailVerified: true,
      email: user.email ?? null,
      opportunitiesCount: oSnap.data().count,
      buyersCount: bSnap.data().count,
      suppliersCount: sSnap.data().count,
      transactionsCount: tSnap.data().count,
      commissionsCount: cSnap.data().count,
    };
  } catch (err) {
    return {
      authenticated: true,
      emailVerified: true,
      email: user.email ?? null,
      opportunitiesCount: null,
      buyersCount: null,
      suppliersCount: null,
      transactionsCount: null,
      commissionsCount: null,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

export async function syncMoneyEngineToFirestore(
  bundle: MoneyEngineFirestoreBundle,
): Promise<{ synced: number; skippedReason?: string }> {
  const user = await waitForAuth();
  if (!user || !user.emailVerified) {
    return {
      synced: 0,
      skippedReason: 'Sign in with verified Admin Google account to sync Money Engine collections to Firestore.',
    };
  }

  let synced = 0;
  const writeSafe = async (colName: string, id: string, data: Record<string, unknown>) => {
    try {
      await setDoc(doc(db, colName, id), data, { merge: true });
      synced += 1;
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `${colName}/${id}`);
    }
  };

  for (const o of (bundle.money_opportunities || []).slice(0, 30)) {
    const id = safeId(o.opportunity_uid, 'mopp');
    await writeSafe('money_opportunities', id, {
      opportunity_uid: id,
      sector_slug: cap(o.sector_slug || 'wholesale-retail', 64),
      title: cap(o.title || 'Opportunity', 180),
      demand_source: cap(o.demand_source || 'FINDIT', 140),
      selling_price_etb: Math.max(0, Number(o.selling_price_etb || 0)),
      estimated_margin_etb: Math.max(0, Number(o.estimated_margin_etb || 0)),
      verification_status: cap(o.verification_status || 'unverified', 48),
      updated_at: cap(o.last_checked_at || new Date().toISOString(), 64),
    });
  }

  for (const b of (bundle.money_buyers || []).slice(0, 25)) {
    const id = safeId(b.buyer_uid, 'mbuy');
    await writeSafe('money_buyers', id, {
      buyer_uid: id,
      sector_slug: cap(b.sector_slug || 'wholesale-retail', 64),
      buyer_name: cap(b.buyer_name || 'Buyer Lead', 140),
      city: cap(b.city || 'Ethiopia', 80),
      budget_etb: Math.max(0, Number(b.budget_etb || 0)),
      lead_status: cap(b.lead_status || 'active', 40),
      created_at: cap(b.created_at || new Date().toISOString(), 64),
    });
  }

  for (const s of (bundle.money_suppliers || []).slice(0, 25)) {
    const id = safeId(s.supplier_uid, 'msup');
    await writeSafe('money_suppliers', id, {
      supplier_uid: id,
      sector_slug: cap(s.sector_slug || 'wholesale-retail', 64),
      supplier_name: cap(s.supplier_name || 'Supplier', 140),
      city: cap(s.city || 'Addis Ababa', 80),
      verification_status: cap(s.verification_status || 'pending_verification', 48),
      lead_status: cap(s.lead_status || 'active', 40),
      created_at: cap(s.created_at || new Date().toISOString(), 64),
    });
  }

  for (const m of (bundle.money_matches || []).slice(0, 25)) {
    const id = safeId(m.match_uid, 'mmatch');
    await writeSafe('money_matches', id, {
      match_uid: id,
      buyer_uid: safeId(m.buyer_uid, 'mbuy'),
      supplier_uid: safeId(m.supplier_uid, 'msup'),
      sector_slug: cap(m.sector_slug || 'wholesale-retail', 64),
      match_score: Math.max(0, Number(m.match_score || 0)),
      approval_status: cap(m.approval_status || 'pending_approval', 48),
      created_at: cap(m.created_at || new Date().toISOString(), 64),
    });
  }

  for (const q of (bundle.money_quotations || []).slice(0, 20)) {
    const id = safeId(q.quotation_uid, 'mquo');
    await writeSafe('money_quotations', id, {
      quotation_uid: id,
      buyer_name: cap(q.buyer_name || 'Buyer', 140),
      total_sell_etb: Math.max(0, Number(q.total_sell_etb || 0)),
      commission_etb: Math.max(0, Number(q.commission_etb || 0)),
      approval_status: cap(q.approval_status || 'pending_approval', 48),
      created_at: cap(q.created_at || new Date().toISOString(), 64),
    });
  }

  for (const t of (bundle.money_transactions || []).slice(0, 20)) {
    const id = safeId(t.tx_uid, 'mtx');
    await writeSafe('money_transactions', id, {
      tx_uid: id,
      buyer_name: cap(t.buyer_name || 'Buyer', 140),
      gross_amount_etb: Math.max(0, Number(t.gross_amount_etb || 0)),
      amount_received_etb: Math.max(0, Number(t.amount_received_etb || 0)),
      verification_status: cap(t.verification_status || 'pending_verification', 48),
      status: cap(t.status || 'pending', 40),
      created_at: cap(t.created_at || new Date().toISOString(), 64),
    });
  }

  for (const c of (bundle.money_commissions || []).slice(0, 20)) {
    const id = safeId(c.commission_uid, 'mcom');
    await writeSafe('money_commissions', id, {
      commission_uid: id,
      tx_uid: safeId(c.tx_uid, 'mtx'),
      revenue_model_key: cap(c.revenue_model_key || 'referral_commission', 64),
      amount_etb: Math.max(0, Number(c.amount_etb || 0)),
      status: cap(c.status || 'pending', 40),
      created_at: cap(c.created_at || new Date().toISOString(), 64),
    });
  }

  for (const e of (bundle.money_expenses || []).slice(0, 20)) {
    const id = safeId(e.expense_uid, 'mexp');
    await writeSafe('money_expenses', id, {
      expense_uid: id,
      category: cap(e.category || 'operations', 60),
      description: cap(e.description || 'Expense', 260),
      amount_etb: Math.max(0, Number(e.amount_etb || 0)),
      created_at: cap(e.created_at || new Date().toISOString(), 64),
    });
  }

  for (const tk of (bundle.money_tasks || []).slice(0, 20)) {
    const id = safeId(tk.task_uid, 'mtask');
    await writeSafe('money_tasks', id, {
      task_uid: id,
      worker_key: cap(tk.worker_key || 'opportunity_scout', 60),
      task_type: cap(tk.task_type || 'discover', 60),
      status: cap(tk.status || 'queued', 40),
      attempts: Math.max(0, Number(tk.attempts || 0)),
      created_at: cap(tk.created_at || new Date().toISOString(), 64),
    });
  }

  for (const l of (bundle.money_worker_logs || []).slice(0, 20)) {
    const id = safeId(l.log_uid, 'mlog');
    await writeSafe('money_worker_logs', id, {
      log_uid: id,
      worker_key: cap(l.worker_key || 'system', 60),
      action: cap(l.action || 'log', 60),
      status: cap(l.status || 'info', 40),
      message: cap(l.message || '', 500),
      created_at: cap(l.created_at || new Date().toISOString(), 64),
    });
  }

  for (const st of (bundle.money_settings || []).slice(0, 20)) {
    const id = safeId(st.setting_key, 'mset');
    await writeSafe('money_settings', id, {
      setting_key: id,
      setting_value: cap(st.setting_value || '', 200),
      updated_at: cap(st.updated_at || new Date().toISOString(), 64),
    });
  }

  return { synced };
}
