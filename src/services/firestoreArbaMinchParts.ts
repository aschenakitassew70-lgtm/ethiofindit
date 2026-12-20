import { collection, doc, getCountFromServer, setDoc } from 'firebase/firestore';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';

export interface ArbaMinchPartsCloudStatus {
  authenticated: boolean;
  emailVerified: boolean;
  email: string | null;
  productsCount: number | null;
  suppliersCount: number | null;
  ordersCount: number | null;
  purchaseOrdersCount: number | null;
  error?: string;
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

function safeId(raw: unknown, fallback = 'amp'): string {
  const cleaned = String(raw ?? fallback)
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 96);
  return cleaned.length >= 2 ? cleaned : `${fallback}_${cleaned || '01'}`;
}

function cap(raw: unknown, max: number): string {
  return String(raw ?? '').slice(0, max);
}

export interface ArbaMinchPartsFirestoreBundle {
  motor_parts_products: Array<Record<string, unknown>>;
  motor_parts_suppliers: Array<Record<string, unknown>>;
  motor_parts_wholesale_accounts: Array<Record<string, unknown>>;
  motor_parts_orders: Array<Record<string, unknown>>;
  motor_parts_purchase_orders: Array<Record<string, unknown>>;
  motor_parts_stock_movements: Array<Record<string, unknown>>;
  motor_parts_agent_jobs: Array<Record<string, unknown>>;
}

export async function fetchArbaMinchPartsCloudStatus(): Promise<ArbaMinchPartsCloudStatus> {
  const user = await waitForAuth();
  if (!user || !user.emailVerified) {
    return {
      authenticated: Boolean(user),
      emailVerified: Boolean(user?.emailVerified),
      email: user?.email ?? null,
      productsCount: null,
      suppliersCount: null,
      ordersCount: null,
      purchaseOrdersCount: null,
      error: 'Sign in with verified Admin Google account to inspect Arba Minch Motor Parts Firestore collections.',
    };
  }
  try {
    const [pSnap, sSnap, oSnap, poSnap] = await Promise.all([
      getCountFromServer(collection(db, 'motor_parts_products')),
      getCountFromServer(collection(db, 'motor_parts_suppliers')),
      getCountFromServer(collection(db, 'motor_parts_orders')),
      getCountFromServer(collection(db, 'motor_parts_purchase_orders')),
    ]);
    return {
      authenticated: true,
      emailVerified: true,
      email: user.email ?? null,
      productsCount: pSnap.data().count,
      suppliersCount: sSnap.data().count,
      ordersCount: oSnap.data().count,
      purchaseOrdersCount: poSnap.data().count,
    };
  } catch (err) {
    return {
      authenticated: true,
      emailVerified: true,
      email: user.email ?? null,
      productsCount: null,
      suppliersCount: null,
      ordersCount: null,
      purchaseOrdersCount: null,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

export async function syncArbaMinchPartsToFirestore(
  bundle: ArbaMinchPartsFirestoreBundle,
): Promise<{ synced: number; skippedReason?: string }> {
  const user = await waitForAuth();
  if (!user || !user.emailVerified) {
    return {
      synced: 0,
      skippedReason: 'Sign in with verified Admin Google account to sync Arba Minch Motor Parts collections to Firestore.',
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

  for (const p of (bundle.motor_parts_products || []).slice(0, 60)) {
    const id = safeId(p.sku, 'sku');
    await writeSafe('motor_parts_products', id, {
      sku: id,
      slug: cap(p.slug || id.toLowerCase(), 120),
      barcode: cap(p.barcode || '', 32),
      title: cap(p.title || 'Motor Spare Part', 180),
      category_slug: cap(p.category_slug || 'spark-plugs', 64),
      make_slug: cap(p.make_slug || 'bajaj', 40),
      physical_stock: Math.max(0, Number(p.physical_stock || 0)),
      planned_starter_qty: Math.max(0, Number(p.planned_starter_qty || 0)),
      landed_cost_etb: Math.max(0, Number(p.landed_cost_etb || 0)),
      level1_wholesale_etb: Math.max(0, Number(p.level1_wholesale_etb || 0)),
      level2_reseller_etb: Math.max(0, Number(p.level2_reseller_etb || 0)),
      level3_retail_etb: Math.max(0, Number(p.level3_retail_etb || 0)),
      status: p.status === 'inactive' ? 'inactive' : 'active',
      updated_at: cap(p.updated_at || new Date().toISOString(), 64),
    });
  }

  for (const s of (bundle.motor_parts_suppliers || []).slice(0, 30)) {
    const id = safeId(s.supplier_uid, 'sup');
    await writeSafe('motor_parts_suppliers', id, {
      supplier_uid: id,
      supplier_name: cap(s.supplier_name || id, 140),
      city: cap(s.city || 'Addis Ababa', 80),
      verification_status: cap(s.verification_status || 'pending_verification', 48),
      delivery_available: Boolean(s.delivery_available),
      last_checked_at: cap(s.last_checked_at || new Date().toISOString(), 64),
    });
  }

  for (const a of (bundle.motor_parts_wholesale_accounts || []).slice(0, 40)) {
    const id = safeId(a.account_uid, 'acc');
    await writeSafe('motor_parts_wholesale_accounts', id, {
      account_uid: id,
      owner_uid: cap(a.user_id ? String(a.user_id) : user.uid, 128),
      business_name: cap(a.business_name || 'Wholesale Buyer', 140),
      customer_type: cap(a.customer_type || 'mechanic', 40),
      city: cap(a.city || 'Arba Minch', 80),
      pricing_tier: cap(a.pricing_tier || 'level2_reseller', 32),
      approval_status: ['pending', 'approved', 'rejected', 'suspended'].includes(String(a.approval_status))
        ? String(a.approval_status)
        : 'pending',
      created_at: cap(a.created_at || new Date().toISOString(), 64),
    });
  }

  for (const o of (bundle.motor_parts_orders || []).slice(0, 40)) {
    const id = safeId(o.order_number, 'ord');
    await writeSafe('motor_parts_orders', id, {
      order_number: id,
      buyer_uid: cap(o.account_uid || user.uid, 128),
      delivery_city: cap(o.delivery_city || 'Arba Minch', 80),
      total_etb: Math.max(0, Number(o.total_etb || 0)),
      order_status: cap(o.order_status || 'placed', 40),
      payment_status: cap(o.payment_status || 'pending_verification', 40),
      created_at: cap(o.created_at || new Date().toISOString(), 64),
    });
  }

  for (const po of (bundle.motor_parts_purchase_orders || []).slice(0, 30)) {
    const id = safeId(po.po_uid, 'po');
    await writeSafe('motor_parts_purchase_orders', id, {
      po_uid: id,
      supplier_uid: safeId(po.supplier_uid, 'sup'),
      total_units: Math.max(0, Number(po.total_units || 0)),
      total_landed_etb: Math.max(0, Number(po.total_landed_etb || 0)),
      approval_status: cap(po.approval_status || 'pending_admin_approval', 48),
      receipt_status: cap(po.receipt_status || 'awaiting_approval', 48),
      created_at: cap(po.created_at || new Date().toISOString(), 64),
    });
  }

  for (const m of (bundle.motor_parts_stock_movements || []).slice(0, 30)) {
    const id = safeId(m.movement_uid, 'mv');
    await writeSafe('motor_parts_stock_movements', id, {
      movement_uid: id,
      product_sku: safeId(m.product_sku, 'sku'),
      movement_type: cap(m.movement_type || 'stock_in', 48),
      qty_delta: Number(m.qty_delta || 0),
      stock_after: Math.max(0, Number(m.stock_after || 0)),
      created_at: cap(m.created_at || new Date().toISOString(), 64),
    });
  }

  for (const j of (bundle.motor_parts_agent_jobs || []).slice(0, 25)) {
    const id = safeId(j.job_uid, 'job');
    await writeSafe('motor_parts_agent_jobs', id, {
      job_uid: id,
      cadence: cap(j.cadence || '15m_supplier_catalog', 48),
      agent_key: cap(j.agent_key || 'wholesale_scout', 48),
      status: ['running', 'completed', 'failed'].includes(String(j.status)) ? String(j.status) : 'completed',
      db_writes: Math.max(0, Number(j.db_writes || 0)),
      started_at: cap(j.started_at || new Date().toISOString(), 64),
    });
  }

  return { synced };
}
