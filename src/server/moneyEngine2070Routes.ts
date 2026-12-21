import type { Express, Request, RequestHandler, Response } from 'express';
import { db } from './db.ts';
import {
  discoverRealOpportunitiesFromCatalog,
  enqueueMoneyTask,
  ensureMoneyEngine2070Schema,
  getDailyMoneyActionCenter,
  getMoneyEnginePublicOverview,
  logWorkerEvent,
  makeMoneyUid,
  MONEY_SECTORS,
  processMoneyTaskQueue,
  REVENUE_MODELS,
  runBuyerSupplierMatching,
  setMoneySetting,
  TEN_MONEY_WORKERS,
} from './moneyEngine2070.ts';

interface AuthedReq extends Request {
  user?: { id: number; name: string; email: string; role: string };
}

export function registerMoneyEngine2070Routes(
  app: Express,
  deps: {
    attachUser: RequestHandler;
    requireRole: (roles: Array<'buyer' | 'seller' | 'admin'>) => RequestHandler;
  },
): void {
  ensureMoneyEngine2070Schema();
  const requireAdmin = deps.requireRole(['admin']);

  // 1. Public Overview (Zero PII — safe for homepage & public /money-engine landing)
  app.get('/api/money-engine/overview', (_req: Request, res: Response) => {
    res.json(getMoneyEnginePublicOverview());
  });

  // 2. Public Non-PII Opportunity Feed
  app.get('/api/money-engine/opportunities', (req: Request, res: Response) => {
    ensureMoneyEngine2070Schema();
    const sector = String(req.query.sector || 'all').trim();
    const status = String(req.query.status || 'all').trim();
    const where: string[] = [];
    const binds: string[] = [];
    if (sector && sector !== 'all') {
      where.push('sector_slug = ?');
      binds.push(sector);
    }
    if (status && status !== 'all') {
      where.push('verification_status = ?');
      binds.push(status);
    }
    const sql = `
      SELECT opportunity_uid, sector_slug, title, customer_need, demand_source,
             market_price_etb, market_price_source, selling_price_etb,
             estimated_margin_etb, commission_rate_pct, revenue_model_key,
             verification_status, next_action, approval_status, last_checked_at, created_at
      FROM money_opportunities
      ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
      ORDER BY estimated_margin_etb DESC, created_at DESC
      LIMIT 60`;
    const items = db.prepare(sql).all(...binds);
    res.json({ items, total: items.length });
  });

  // 3. Admin Full Command Dashboard + Firestore Sync Bundle (All 11 Collections)
  app.get('/api/money-engine/dashboard', requireAdmin, (_req: Request, res: Response) => {
    const overview = getMoneyEnginePublicOverview();
    const dailyActions = getDailyMoneyActionCenter();
    const opportunities = db.prepare('SELECT * FROM money_opportunities ORDER BY created_at DESC LIMIT 80').all();
    const buyers = db.prepare('SELECT * FROM money_buyers ORDER BY created_at DESC LIMIT 80').all();
    const suppliers = db.prepare('SELECT * FROM money_suppliers ORDER BY created_at DESC LIMIT 80').all();
    const matches = db
      .prepare(
        `SELECT m.*, b.buyer_name, b.city as buyer_city, s.supplier_name, s.city as supplier_city
         FROM money_matches m
         LEFT JOIN money_buyers b ON b.buyer_uid = m.buyer_uid
         LEFT JOIN money_suppliers s ON s.supplier_uid = m.supplier_uid
         ORDER BY m.created_at DESC LIMIT 80`,
      )
      .all();
    const quotations = db.prepare('SELECT * FROM money_quotations ORDER BY created_at DESC LIMIT 60').all();
    const transactions = db.prepare('SELECT * FROM money_transactions ORDER BY created_at DESC LIMIT 60').all();
    const commissions = db.prepare('SELECT * FROM money_commissions ORDER BY created_at DESC LIMIT 60').all();
    const expenses = db.prepare('SELECT * FROM money_expenses ORDER BY created_at DESC LIMIT 60').all();
    const tasks = db.prepare('SELECT * FROM money_tasks ORDER BY created_at DESC LIMIT 50').all();
    const workerLogs = db.prepare('SELECT * FROM money_worker_logs ORDER BY created_at DESC LIMIT 80').all();
    const settings = db.prepare('SELECT * FROM money_settings ORDER BY setting_key ASC').all();

    const firestoreSyncBundle = {
      money_opportunities: opportunities.slice(0, 40),
      money_buyers: buyers.slice(0, 40),
      money_suppliers: suppliers.slice(0, 40),
      money_matches: matches.slice(0, 40),
      money_quotations: quotations.slice(0, 30),
      money_transactions: transactions.slice(0, 30),
      money_commissions: commissions.slice(0, 30),
      money_expenses: expenses.slice(0, 30),
      money_tasks: tasks.slice(0, 30),
      money_worker_logs: workerLogs.slice(0, 30),
      money_settings: settings,
    };

    res.json({
      ...overview,
      dailyActions,
      opportunities,
      buyers,
      suppliers,
      matches,
      quotations,
      transactions,
      commissions,
      expenses,
      tasks,
      workerLogs,
      settings,
      firestoreSyncBundle,
    });
  });

  // 4. Action: Discover Real Opportunities from Database
  app.post('/api/money-engine/actions/discover', requireAdmin, (req: AuthedReq, res: Response) => {
    const result = discoverRealOpportunitiesFromCatalog(req.user?.name || 'opportunity_scout');
    res.json({ ok: true, ...result, mission001: getMoneyEnginePublicOverview().mission001 });
  });

  // 5. Create Manual Opportunity
  app.post('/api/money-engine/opportunities', requireAdmin, (req: AuthedReq, res: Response) => {
    ensureMoneyEngine2070Schema();
    const b = req.body as Record<string, unknown>;
    const title = String(b.title || '').trim().slice(0, 180);
    const need = String(b.customerNeed || '').trim().slice(0, 400);
    const source = String(b.demandSource || 'Owner Verified Lead').trim().slice(0, 140);
    if (title.length < 3 || need.length < 3) {
      res.status(400).json({ error: 'Opportunity title and customer need are required.' });
      return;
    }
    const sectorSlug = MONEY_SECTORS.some((s) => s.slug === String(b.sectorSlug))
      ? String(b.sectorSlug)
      : 'wholesale-retail';
    const marketPrice = Math.max(0, Number(b.marketPriceEtb || 0));
    const sellPrice = Math.max(0, Number(b.sellingPriceEtb || 0));
    const commPct = Math.max(0, Math.min(50, Number(b.commissionRatePct ?? 7)));
    const estMargin = sellPrice > marketPrice && marketPrice > 0
      ? Number((sellPrice - marketPrice).toFixed(2))
      : Number(((sellPrice * commPct) / 100).toFixed(2));
    const modelKey = REVENUE_MODELS.some((m) => m.key === String(b.revenueModelKey))
      ? String(b.revenueModelKey)
      : 'referral_commission';
    const uid = makeMoneyUid('mopp');
    const fp = `manual_${uid}`;

    db.prepare(
      `INSERT INTO money_opportunities (
        opportunity_uid, sector_slug, title, customer_need, demand_source, source_ref,
        potential_supplier, supplier_contact, market_price_etb, market_price_source,
        selling_price_etb, estimated_margin_etb, commission_rate_pct, revenue_model_key,
        verification_status, next_action, approval_status, fingerprint_hash
      ) VALUES (?, ?, ?, ?, ?, 'owner_entry', ?, ?, ?, ?, ?, ?, ?, ?, 'needs_verification', ?, 'pending', ?)`,
    ).run(
      uid,
      sectorSlug,
      title,
      need,
      source,
      String(b.potentialSupplier || '').slice(0, 140),
      String(b.supplierContact || '').slice(0, 120),
      marketPrice,
      String(b.marketPriceSource || 'Manual entry').slice(0, 120),
      sellPrice,
      estMargin,
      commPct,
      modelKey,
      String(b.nextAction || 'Verify supplier quote & prepare quotation.').slice(0, 240),
      fp,
    );
    logWorkerEvent({
      workerKey: 'opportunity_scout',
      action: 'create_opportunity',
      status: 'info',
      message: `Added opportunity "${title}" (${sectorSlug}).`,
      actor: req.user?.name || 'Admin',
    });
    const opportunity = db.prepare('SELECT * FROM money_opportunities WHERE opportunity_uid = ?').get(uid);
    res.status(201).json({ ok: true, opportunity });
  });

  // 6. Verify / Approve Opportunity
  app.post('/api/money-engine/opportunities/:uid/verify', requireAdmin, (req: AuthedReq, res: Response) => {
    const uid = String(req.params.uid || '').trim();
    const chg = db
      .prepare("UPDATE money_opportunities SET verification_status = 'verified', approval_status = 'approved', last_checked_at = datetime('now') WHERE opportunity_uid = ?")
      .run(uid);
    if (chg.changes === 0) {
      res.status(404).json({ error: 'Opportunity not found.' });
      return;
    }
    logWorkerEvent({
      workerKey: 'revenue_auditor',
      action: 'verify_opportunity',
      status: 'approved',
      message: `Owner verified opportunity ${uid}.`,
      actor: req.user?.name || 'Admin',
    });
    res.json({ ok: true, opportunity: db.prepare('SELECT * FROM money_opportunities WHERE opportunity_uid = ?').get(uid) });
  });

  // 7. Buyers CRUD
  app.post('/api/money-engine/buyers', requireAdmin, (req: AuthedReq, res: Response) => {
    ensureMoneyEngine2070Schema();
    const b = req.body as Record<string, unknown>;
    const buyerName = String(b.buyerName || '').trim().slice(0, 140);
    const requirement = String(b.requirement || '').trim().slice(0, 360);
    if (buyerName.length < 2 || requirement.length < 3) {
      res.status(400).json({ error: 'Buyer name and requirement are required.' });
      return;
    }
    const uid = makeMoneyUid('mbuy');
    db.prepare(
      `INSERT INTO money_buyers (buyer_uid, sector_slug, buyer_name, contact_phone, contact_email, city, requirement, budget_etb, source_label, consent_status, lead_status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active')`,
    ).run(
      uid,
      String(b.sectorSlug || 'wholesale-retail'),
      buyerName,
      String(b.contactPhone || '').slice(0, 40),
      String(b.contactEmail || '').slice(0, 140),
      String(b.city || 'Arba Minch').slice(0, 80),
      requirement,
      Math.max(0, Number(b.budgetEtb || 0)),
      String(b.sourceLabel || 'owner_entry').slice(0, 100),
      b.consentGranted ? 'consented' : 'pending',
    );
    logWorkerEvent({ workerKey: 'buyer_finder', action: 'add_buyer', status: 'info', message: `Added buyer lead "${buyerName}".`, actor: req.user?.name || 'Admin' });
    res.status(201).json({ ok: true, buyer: db.prepare('SELECT * FROM money_buyers WHERE buyer_uid = ?').get(uid) });
  });

  // 8. Suppliers CRUD
  app.post('/api/money-engine/suppliers', requireAdmin, (req: AuthedReq, res: Response) => {
    ensureMoneyEngine2070Schema();
    const b = req.body as Record<string, unknown>;
    const supplierName = String(b.supplierName || '').trim().slice(0, 140);
    if (supplierName.length < 2) {
      res.status(400).json({ error: 'Supplier name is required.' });
      return;
    }
    const uid = makeMoneyUid('msup');
    db.prepare(
      `INSERT INTO money_suppliers (
        supplier_uid, sector_slug, supplier_name, contact_phone, contact_email, city,
        delivery_capability, products_summary, unit_price_etb, reliability_score,
        verification_status, source_label, lead_status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active')`,
    ).run(
      uid,
      String(b.sectorSlug || 'wholesale-retail'),
      supplierName,
      String(b.contactPhone || '').slice(0, 40),
      String(b.contactEmail || '').slice(0, 140),
      String(b.city || 'Addis Ababa').slice(0, 80),
      String(b.deliveryCapability || 'Confirm per order').slice(0, 140),
      String(b.productsSummary || '').slice(0, 260),
      Math.max(0, Number(b.unitPriceEtb || 0)),
      b.verified ? 85 : 50,
      b.verified ? 'verified_contact' : 'pending_verification',
      String(b.sourceLabel || 'owner_entry').slice(0, 100),
    );
    logWorkerEvent({ workerKey: 'supplier_scout', action: 'add_supplier', status: 'info', message: `Added supplier "${supplierName}".`, actor: req.user?.name || 'Admin' });
    res.status(201).json({ ok: true, supplier: db.prepare('SELECT * FROM money_suppliers WHERE supplier_uid = ?').get(uid) });
  });

  // 9. Action: Match Buyers & Suppliers
  app.post('/api/money-engine/actions/match', requireAdmin, (req: AuthedReq, res: Response) => {
    const result = runBuyerSupplierMatching(req.user?.name || 'sales_assistant');
    res.json({ ok: true, ...result });
  });

  // 10. Approve Match (Mandatory Gate before Outreach)
  app.post('/api/money-engine/matches/:uid/approve', requireAdmin, (req: AuthedReq, res: Response) => {
    const uid = String(req.params.uid || '').trim();
    const chg = db
      .prepare("UPDATE money_matches SET approval_status = 'approved', status = 'approved_for_outreach' WHERE match_uid = ?")
      .run(uid);
    if (chg.changes === 0) {
      res.status(404).json({ error: 'Match not found.' });
      return;
    }
    logWorkerEvent({ workerKey: 'sales_assistant', action: 'approve_match', status: 'approved', message: `Owner approved match ${uid} for outreach.`, actor: req.user?.name || 'Admin' });
    res.json({ ok: true, match: db.prepare('SELECT * FROM money_matches WHERE match_uid = ?').get(uid) });
  });

  // 11. Action: Profit & Commission Calculator
  app.post('/api/money-engine/actions/calculate-profit', requireAdmin, (req: Request, res: Response) => {
    const b = req.body as Record<string, unknown>;
    const qty = Math.max(1, Number(b.quantity || 1));
    const costUnit = Math.max(0, Number(b.costUnitEtb || 0));
    const transport = Math.max(0, Number(b.transportEtb || 0));
    const otherExp = Math.max(0, Number(b.otherExpensesEtb || 0));
    const sellUnit = Math.max(0, Number(b.sellUnitEtb || 0));
    const commPct = Math.max(0, Math.min(50, Number(b.commissionPct || 0)));

    const totalCost = Number((costUnit * qty + transport + otherExp).toFixed(2));
    const totalRevenue = Number((sellUnit * qty).toFixed(2));
    const grossProfit = Number((totalRevenue - totalCost).toFixed(2));
    const marginPct = totalRevenue > 0 ? Number(((grossProfit / totalRevenue) * 100).toFixed(2)) : 0;
    const brokerCommission = Number(((totalRevenue * commPct) / 100).toFixed(2));

    res.json({
      ok: true,
      quantity: qty,
      totalCostEtb: totalCost,
      totalRevenueEtb: totalRevenue,
      grossProfitEtb: grossProfit,
      marginPct,
      brokerCommissionEtb: brokerCommission,
    });
  });

  // 12. Generate Quotation (Pending Owner Approval)
  app.post('/api/money-engine/quotations', requireAdmin, (req: AuthedReq, res: Response) => {
    ensureMoneyEngine2070Schema();
    const b = req.body as Record<string, unknown>;
    const buyerName = String(b.buyerName || '').trim().slice(0, 140);
    const itemSummary = String(b.itemSummary || '').trim().slice(0, 260);
    if (!buyerName || !itemSummary) {
      res.status(400).json({ error: 'Buyer name and item summary are required.' });
      return;
    }
    const qty = Math.max(1, Math.floor(Number(b.quantity || 1)));
    const costUnit = Math.max(0, Number(b.costUnitEtb || 0));
    const sellUnit = Math.max(0, Number(b.sellUnitEtb || 0));
    const totalSell = Number((sellUnit * qty).toFixed(2));
    const commEtb = Number((b.commissionEtb !== undefined ? Number(b.commissionEtb) : Math.max(0, (sellUnit - costUnit) * qty)).toFixed(2));
    const uid = makeMoneyUid('mquo');

    db.prepare(
      `INSERT INTO money_quotations (
        quotation_uid, match_uid, opportunity_uid, buyer_name, supplier_name,
        item_summary, quantity, cost_unit_etb, sell_unit_etb, total_sell_etb,
        commission_etb, revenue_model_key, terms_note, approval_status, send_status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending_approval', 'draft')`,
    ).run(
      uid,
      String(b.matchUid || ''),
      String(b.opportunityUid || ''),
      buyerName,
      String(b.supplierName || '').slice(0, 140),
      itemSummary,
      qty,
      costUnit,
      sellUnit,
      totalSell,
      commEtb,
      String(b.revenueModelKey || 'referral_commission'),
      String(b.termsNote || 'Price valid 7 days. Delivery & payment confirmed via verified Telebirr/CBE reference.').slice(0, 300),
    );
    logWorkerEvent({ workerKey: 'sales_assistant', action: 'generate_quotation', status: 'info', message: `Drafted quotation ${uid} for ${buyerName} (${totalSell} ETB).`, actor: req.user?.name || 'Admin' });
    res.status(201).json({ ok: true, quotation: db.prepare('SELECT * FROM money_quotations WHERE quotation_uid = ?').get(uid) });
  });

  app.post('/api/money-engine/quotations/:uid/approve', requireAdmin, (req: AuthedReq, res: Response) => {
    const uid = String(req.params.uid || '').trim();
    const chg = db
      .prepare("UPDATE money_quotations SET approval_status = 'approved', send_status = 'approved_ready' WHERE quotation_uid = ?")
      .run(uid);
    if (chg.changes === 0) {
      res.status(404).json({ error: 'Quotation not found.' });
      return;
    }
    logWorkerEvent({ workerKey: 'sales_assistant', action: 'approve_quotation', status: 'approved', message: `Owner approved quotation ${uid}.`, actor: req.user?.name || 'Admin' });
    res.json({ ok: true, quotation: db.prepare('SELECT * FROM money_quotations WHERE quotation_uid = ?').get(uid) });
  });

  // 13. Prepare Grounded Bilingual Marketing Draft (No Auto-Publish!)
  app.post('/api/money-engine/actions/prepare-marketing', requireAdmin, (req: AuthedReq, res: Response) => {
    const oppUid = String((req.body as { opportunityUid?: string })?.opportunityUid || '').trim();
    const opp = oppUid
      ? (db.prepare('SELECT * FROM money_opportunities WHERE opportunity_uid = ?').get(oppUid) as Record<string, unknown> | undefined)
      : (db.prepare("SELECT * FROM money_opportunities WHERE selling_price_etb > 0 ORDER BY estimated_margin_etb DESC LIMIT 1").get() as Record<string, unknown> | undefined);
    if (!opp) {
      res.status(404).json({ error: 'Add or discover an opportunity first to prepare grounded marketing copy.' });
      return;
    }
    const priceLabel = Number(opp.selling_price_etb || 0) > 0
      ? `${Number(opp.selling_price_etb).toLocaleString()} ETB`
      : 'Request Verified Quote';
    const draftEn = `${String(opp.title)}\nAvailable via FINDIT ETHIO (${String(opp.sector_slug)}).\nPrice: ${priceLabel}\nNote: Confirm current stock and delivery terms before payment.\nVisit: https://findit-ethio-1.ai.studio/money-engine`;
    const draftAm = `${String(opp.title)}\nበFINDIT ETHIO በኩል ይገኛል።\nዋጋ: ${priceLabel}\nማሳሰቢያ፡ ከክፍያ በፊት ወቅታዊ አቅርቦትና መላኪያ ያረጋግጡ።`;
    logWorkerEvent({ workerKey: 'marketing_agent', action: 'prepare_marketing', status: 'completed', message: `Prepared EN/AM draft for ${String(opp.opportunity_uid)}.`, actor: req.user?.name || 'Admin' });
    res.json({ ok: true, opportunityUid: opp.opportunity_uid, draftEn, draftAm });
  });

  // 14. Transactions & Verified Payment Gate (Never marks paid without evidence!)
  app.post('/api/money-engine/transactions', requireAdmin, (req: AuthedReq, res: Response) => {
    ensureMoneyEngine2070Schema();
    const b = req.body as Record<string, unknown>;
    const buyerName = String(b.buyerName || '').trim().slice(0, 140);
    const description = String(b.description || '').trim().slice(0, 260);
    const gross = Math.max(0, Number(b.grossAmountEtb || 0));
    const comm = Math.max(0, Number(b.commissionAmountEtb || 0));
    if (!buyerName || !description || gross <= 0) {
      res.status(400).json({ error: 'Buyer name, description, and positive gross ETB amount are required.' });
      return;
    }
    const uid = makeMoneyUid('mtx');
    db.prepare(
      `INSERT INTO money_transactions (
        tx_uid, quotation_uid, opportunity_uid, buyer_name, description, revenue_model_key,
        gross_amount_etb, commission_amount_etb, amount_received_etb, payment_method,
        payment_reference, verification_status, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, 'pending_verification', 'pending')`,
    ).run(
      uid,
      String(b.quotationUid || ''),
      String(b.opportunityUid || ''),
      buyerName,
      description,
      String(b.revenueModelKey || 'referral_commission'),
      gross,
      comm,
      String(b.paymentMethod || 'telebirr_manual').slice(0, 40),
      String(b.paymentReference || '').slice(0, 80),
    );
    logWorkerEvent({ workerKey: 'revenue_auditor', action: 'record_transaction', status: 'info', message: `Recorded pending transaction ${uid} (${gross} ETB).`, actor: req.user?.name || 'Admin' });
    res.status(201).json({ ok: true, transaction: db.prepare('SELECT * FROM money_transactions WHERE tx_uid = ?').get(uid) });
  });

  app.post('/api/money-engine/transactions/:uid/verify-payment', requireAdmin, (req: AuthedReq, res: Response) => {
    const uid = String(req.params.uid || '').trim();
    const b = req.body as { paymentReference?: string; amountReceivedEtb?: number };
    const tx = db.prepare('SELECT * FROM money_transactions WHERE tx_uid = ?').get(uid) as Record<string, unknown> | undefined;
    if (!tx) {
      res.status(404).json({ error: 'Transaction not found.' });
      return;
    }
    const ref = String(b.paymentReference || tx.payment_reference || '').trim();
    if (ref.length < 4) {
      res.status(400).json({ error: 'Verified Telebirr/CBE/Bank reference (>= 4 chars) is required before confirming payment.' });
      return;
    }
    const received = Math.max(0, Number(b.amountReceivedEtb ?? tx.gross_amount_etb ?? 0));
    if (received <= 0) {
      res.status(400).json({ error: 'Amount received must be greater than 0 ETB.' });
      return;
    }

    db.transaction(() => {
      db.prepare(
        `UPDATE money_transactions
         SET payment_reference = ?, amount_received_etb = ?, verification_status = 'verified',
             status = 'paid', verified_by = ?, verified_at = datetime('now')
         WHERE tx_uid = ?`,
      ).run(ref, received, req.user?.name || 'Admin', uid);

      const commAmt = Number(tx.commission_amount_etb || 0);
      if (commAmt > 0) {
        db.prepare(
          `INSERT INTO money_commissions (commission_uid, tx_uid, revenue_model_key, payer, amount_etb, status, agreement_confirmed, notes)
           VALUES (?, ?, ?, ?, ?, 'confirmed', 1, ?)`,
        ).run(makeMoneyUid('mcom'), uid, String(tx.revenue_model_key), String(tx.buyer_name), commAmt, `Verified ref: ${ref}`);
      }
    })();

    logWorkerEvent({
      workerKey: 'revenue_auditor',
      action: 'verify_payment',
      status: 'audit',
      message: `Verified payment ${received} ETB (ref: ${ref}) on transaction ${uid}.`,
      actor: req.user?.name || 'Admin',
    });
    res.json({ ok: true, transaction: db.prepare('SELECT * FROM money_transactions WHERE tx_uid = ?').get(uid) });
  });

  // 15. Operating Expenses
  app.post('/api/money-engine/expenses', requireAdmin, (req: AuthedReq, res: Response) => {
    ensureMoneyEngine2070Schema();
    const b = req.body as Record<string, unknown>;
    const desc = String(b.description || '').trim().slice(0, 260);
    const amount = Number(b.amountEtb || 0);
    if (!desc || amount <= 0) {
      res.status(400).json({ error: 'Description and positive ETB amount are required.' });
      return;
    }
    const uid = makeMoneyUid('mexp');
    db.prepare(
      'INSERT INTO money_expenses (expense_uid, category, description, amount_etb, paid_to, reference_note) VALUES (?, ?, ?, ?, ?, ?)',
    ).run(uid, String(b.category || 'operations').slice(0, 60), desc, amount, String(b.paidTo || '').slice(0, 120), String(b.referenceNote || '').slice(0, 120));
    logWorkerEvent({ workerKey: 'revenue_auditor', action: 'record_expense', status: 'audit', message: `Recorded operating expense ${amount} ETB (${desc}).`, actor: req.user?.name || 'Admin' });
    res.status(201).json({ ok: true, expense: db.prepare('SELECT * FROM money_expenses WHERE expense_uid = ?').get(uid) });
  });

  // 16. Shared Worker Task Queue & Settings
  app.post('/api/money-engine/workers/enqueue', requireAdmin, (req: Request, res: Response) => {
    const b = req.body as { workerKey?: string; taskType?: string; priority?: number };
    const workerKey = TEN_MONEY_WORKERS.some((w) => w.key === b.workerKey) ? String(b.workerKey) : 'opportunity_scout';
    const taskType = String(b.taskType || 'discover_opportunities').slice(0, 60);
    const resQueue = enqueueMoneyTask({
      workerKey,
      taskType,
      priority: Number(b.priority ?? 50),
      idempotencyKey: `${workerKey}:${taskType}:${Date.now()}`,
    });
    res.status(201).json({ ok: true, ...resQueue });
  });

  app.post('/api/money-engine/workers/process-queue', requireAdmin, async (req: AuthedReq, res: Response) => {
    const result = await processMoneyTaskQueue(req.user?.name || 'manual_admin_run');
    res.json({ ok: true, ...result });
  });

  app.put('/api/money-engine/settings', requireAdmin, (req: AuthedReq, res: Response) => {
    const b = req.body as Record<string, unknown>;
    if (b.schedulerEnabled !== undefined) setMoneySetting('scheduler_enabled', b.schedulerEnabled ? '1' : '0');
    if (b.intervalMinutes !== undefined) setMoneySetting('scheduler_interval_minutes', String(Math.max(5, Math.min(180, Number(b.intervalMinutes)))));
    if (b.maxTasksPerRun !== undefined) setMoneySetting('max_tasks_per_run', String(Math.max(1, Math.min(20, Number(b.maxTasksPerRun)))));
    if (b.dailyAiBudgetUsd !== undefined) setMoneySetting('daily_ai_budget_usd', String(Math.max(0.05, Number(b.dailyAiBudgetUsd)).toFixed(2)));
    logWorkerEvent({ workerKey: 'revenue_auditor', action: 'update_settings', status: 'audit', message: 'Updated Money Engine scheduler/budget settings.', actor: req.user?.name || 'Admin' });
    res.json({ ok: true, settings: db.prepare('SELECT * FROM money_settings ORDER BY setting_key ASC').all() });
  });
}
