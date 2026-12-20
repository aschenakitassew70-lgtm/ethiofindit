import crypto from 'node:crypto';
import type { Express, Request, RequestHandler, Response } from 'express';
import { motorExchangeDb } from './motorExchangeEngine.ts';
import {
  AMP_BIKE_FAMILIES,
  buildAmpFingerprint,
  calculateThreeLevelPricing,
  ensureArbaMinchPartsSchema,
  FIFTY_MOTOR_PARTS_CATEGORIES,
  getArbaMinchBusinessDashboardMetrics,
  getStarterPlanAuditSummary,
  IMG_AMP_POWERTRAIN,
  queryArbaMinchCatalog,
  runArbaMinchAgentCadence,
} from './arbaMinchPartsEngine.ts';

interface AuthedReq extends Request {
  user?: { id: number; name: string; email: string; role: string; phone?: string };
}

function makeUid(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${crypto.randomBytes(3).toString('hex')}`;
}

function slugify(raw: string): string {
  return String(raw || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 96);
}

function parseJsonSafe<T>(raw: unknown, fallback: T): T {
  try {
    return JSON.parse(String(raw || '')) as T;
  } catch {
    return fallback;
  }
}

function csvEscape(v: unknown): string {
  const s = String(v ?? '');
  if (s.includes(',') || s.includes('"') || s.includes('\n')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

function parseCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cur += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      out.push(cur);
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur);
  return out.map((s) => s.trim());
}

export function registerArbaMinchPartsRoutes(
  app: Express,
  deps: {
    attachUser: RequestHandler;
    requireRole: (roles: Array<'buyer' | 'seller' | 'admin'>) => RequestHandler;
  },
): void {
  ensureArbaMinchPartsSchema();

  // 1. Public Department Overview
  app.get('/api/arba-minch-parts/overview', (_req: Request, res: Response) => {
    ensureArbaMinchPartsSchema();
    const metrics = getArbaMinchBusinessDashboardMetrics();
    const categories = motorExchangeDb.prepare('SELECT * FROM amp_categories ORDER BY sort_order ASC').all();
    const deliveryZones = motorExchangeDb.prepare('SELECT * FROM amp_delivery_zones ORDER BY distance_km ASC').all();
    const agents = motorExchangeDb.prepare('SELECT * FROM amp_agents ORDER BY agent_key ASC').all();
    const flagshipProducts = motorExchangeDb
      .prepare(
        `SELECT * FROM amp_products
         WHERE slug IN ('bajaj-spark-plug', 'tvs-brake-shoes', 'motorcycle-inner-tube', 'yamaha-clutch-cable')
            OR physical_stock > 0
         ORDER BY physical_stock DESC, id ASC
         LIMIT 8`,
      )
      .all();

    res.json({
      metrics,
      categories,
      bikeFamilies: AMP_BIKE_FAMILIES,
      deliveryZones,
      agents,
      flagshipProducts,
      starterPlanSummary: getStarterPlanAuditSummary(),
    });
  });

  // 2. Public Searchable Catalog (Barcode, SKU, FTS5, Make, Model, Category, Quality, Stock)
  app.get('/api/arba-minch-parts/catalog', (req: Request, res: Response) => {
    const result = queryArbaMinchCatalog({
      page: Number(req.query.page || 1),
      limit: Number(req.query.limit || 24),
      q: String(req.query.q || ''),
      category: String(req.query.category || 'all'),
      make: String(req.query.make || 'all'),
      model: String(req.query.model || 'all'),
      quality: (String(req.query.quality || 'all') as 'all' | 'oem_genuine' | 'aftermarket_pro'),
      stockFilter: (String(req.query.stockFilter || 'all') as 'all' | 'in_stock' | 'low_stock' | 'planned' | 'dead_stock'),
      sort: (String(req.query.sort || 'featured') as 'featured' | 'fast_moving' | 'price_asc' | 'price_desc' | 'stock_desc'),
    });
    res.json(result);
  });

  // 3. Single Product SEO + Compatibility + Pricing Breakdown
  app.get('/api/arba-minch-parts/products/:slug', (req: Request, res: Response) => {
    ensureArbaMinchPartsSchema();
    const key = decodeURIComponent(String(req.params.slug || '')).trim();
    const prod = motorExchangeDb
      .prepare(
        `SELECT p.*, c.name_en as category_name_en, c.name_am as category_name_am, c.warehouse_zone, c.safety_critical
         FROM amp_products p
         LEFT JOIN amp_categories c ON c.slug = p.category_slug
         WHERE (LOWER(p.slug) = LOWER(?) OR UPPER(p.sku) = UPPER(?) OR p.barcode = ?)
           AND p.status = 'active'
         LIMIT 1`,
      )
      .get(key, key, key) as Record<string, unknown> | undefined;

    if (!prod) {
      res.status(404).json({ error: 'Motor spare part SKU not found.' });
      return;
    }

    const compatibility = motorExchangeDb
      .prepare('SELECT * FROM amp_compatibility WHERE product_sku = ? AND verified_fitment = 1 ORDER BY make_name ASC, model_name ASC')
      .all(String(prod.sku));

    const pricing = calculateThreeLevelPricing({
      purchaseCostEtb: Number(prod.purchase_cost_etb || 0),
      transportCostEtb: Number(prod.transport_cost_etb || 0),
      customsImportEtb: Number(prod.customs_import_etb || 0),
      handlingCostEtb: Number(prod.handling_cost_etb || 0),
      operatingExpenseEtb: Number(prod.operating_expense_etb || 0),
      level1WholesaleEtb: Number(prod.level1_wholesale_etb || 0),
      level2ResellerEtb: Number(prod.level2_reseller_etb || 0),
      level3RetailEtb: Number(prod.level3_retail_etb || 0),
    });

    const quotes = motorExchangeDb
      .prepare('SELECT quote_uid, supplier_name, quoted_unit_price_etb, moq, delivery_cost_etb, quotation_date, status FROM amp_supplier_quotes WHERE product_sku = ? ORDER BY quoted_unit_price_etb ASC LIMIT 10')
      .all(String(prod.sku));

    res.json({ product: prod, compatibility, pricing, quotes });
  });

  // 4. Verified Motorcycle Compatibility Checker
  app.get('/api/arba-minch-parts/compatibility', (req: Request, res: Response) => {
    ensureArbaMinchPartsSchema();
    const make = String(req.query.make || '').trim();
    const model = String(req.query.model || '').trim();
    const year = Number(req.query.year || 0);
    const category = String(req.query.category || 'all').trim();

    const where: string[] = ['c.verified_fitment = 1', "p.status = 'active'"];
    const binds: Array<string | number> = [];

    if (make && make !== 'all') {
      where.push('LOWER(c.make_slug) = LOWER(?)');
      binds.push(make);
    }
    if (model && model !== 'all') {
      where.push('(UPPER(c.model_code) = UPPER(?) OR LOWER(c.model_name) LIKE LOWER(?))');
      binds.push(model, `%${model}%`);
    }
    if (year >= 2005 && year <= 2030) {
      where.push('c.year_from <= ? AND c.year_to >= ?');
      binds.push(year, year);
    }
    if (category && category !== 'all') {
      where.push('p.category_slug = ?');
      binds.push(category);
    }

    const items = motorExchangeDb
      .prepare(
        `SELECT p.sku, p.slug, p.barcode, p.title, p.title_am, p.category_slug, p.quality_tier,
                p.physical_stock, p.planned_starter_qty, p.level1_wholesale_etb, p.level2_reseller_etb, p.level3_retail_etb,
                p.warehouse_location, p.image_url,
                c.make_name, c.model_code, c.model_name, c.year_from, c.year_to, c.verification_source
         FROM amp_compatibility c
         JOIN amp_products p ON p.sku = c.product_sku
         WHERE ${where.join(' AND ')}
         ORDER BY p.physical_stock DESC, p.planned_starter_qty DESC, p.id ASC
         LIMIT 60`,
      )
      .all(...binds);

    res.json({ items, total: items.length, bikeFamilies: AMP_BIKE_FAMILIES });
  });

  // 5. Public Regional Delivery Zones
  app.get('/api/arba-minch-parts/delivery-zones', (_req: Request, res: Response) => {
    ensureArbaMinchPartsSchema();
    const zones = motorExchangeDb.prepare('SELECT * FROM amp_delivery_zones ORDER BY distance_km ASC').all();
    res.json({ zones });
  });

  // 6. Wholesale Customer Portal — Register Account
  app.post('/api/arba-minch-parts/wholesale-accounts', deps.attachUser, (req: AuthedReq, res: Response) => {
    ensureArbaMinchPartsSchema();
    const body = req.body as Record<string, unknown>;
    const businessName = String(body.businessName || '').trim().slice(0, 140);
    const contactName = String(body.contactName || req.user?.name || '').trim().slice(0, 120);
    const phone = String(body.phone || req.user?.phone || '').trim().slice(0, 40);
    const email = String(body.email || req.user?.email || '').trim().slice(0, 140);
    const city = String(body.city || 'Arba Minch').trim().slice(0, 80);
    const customerTypeRaw = String(body.customerType || 'mechanic').trim().toLowerCase();
    const allowedTypes = new Set(['mechanic', 'retailer', 'dealer', 'delivery_fleet', 'regional_reseller']);
    const customerType = allowedTypes.has(customerTypeRaw) ? customerTypeRaw : 'mechanic';
    const tinNumber = String(body.tinNumber || '').trim().slice(0, 40);
    const notes = String(body.notes || '').trim().slice(0, 500);

    if (businessName.length < 2 || contactName.length < 2 || phone.length < 7) {
      res.status(400).json({ error: 'Business name, contact person, and valid Ethiopian phone number are required.' });
      return;
    }

    const defaultTier = customerType === 'dealer' || customerType === 'regional_reseller' ? 'level1_wholesale' : 'level2_reseller';
    const accountUid = makeUid('ampacc');
    motorExchangeDb
      .prepare(
        `INSERT INTO amp_wholesale_customers (
          account_uid, user_id, business_name, contact_name, phone, email, customer_type, city, tin_number, pricing_tier, approval_status, notes
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?)`,
      )
      .run(accountUid, req.user?.id || null, businessName, contactName, phone, email, customerType, city, tinNumber, defaultTier, notes);

    const account = motorExchangeDb.prepare('SELECT * FROM amp_wholesale_customers WHERE account_uid = ?').get(accountUid);
    res.status(201).json({ ok: true, account });
  });

  // 7. Wholesale Account Self-Lookup
  app.get('/api/arba-minch-parts/wholesale-accounts/me', deps.attachUser, (req: AuthedReq, res: Response) => {
    ensureArbaMinchPartsSchema();
    const phone = String(req.query.phone || '').trim();
    const accountUid = String(req.query.accountUid || '').trim();
    let account: Record<string, unknown> | undefined;

    if (accountUid) {
      account = motorExchangeDb.prepare('SELECT * FROM amp_wholesale_customers WHERE account_uid = ?').get(accountUid) as Record<string, unknown> | undefined;
    } else if (req.user?.id) {
      account = motorExchangeDb.prepare('SELECT * FROM amp_wholesale_customers WHERE user_id = ? ORDER BY id DESC LIMIT 1').get(req.user.id) as Record<string, unknown> | undefined;
    } else if (phone) {
      account = motorExchangeDb.prepare('SELECT * FROM amp_wholesale_customers WHERE phone = ? ORDER BY id DESC LIMIT 1').get(phone) as Record<string, unknown> | undefined;
    }

    res.json({ account: account || null });
  });

  // 8. Public / Wholesale Bulk Order + Quotation Creation (Strict Stock Guard!)
  app.post('/api/arba-minch-parts/orders', deps.attachUser, (req: AuthedReq, res: Response) => {
    ensureArbaMinchPartsSchema();
    const body = req.body as {
      items?: Array<{ sku?: string; qty?: number }>;
      buyerName?: string;
      buyerPhone?: string;
      buyerEmail?: string;
      accountUid?: string;
      deliveryCity?: string;
      deliveryAddress?: string;
      fulfillmentMethod?: string;
      paymentMethod?: string;
      allowBackorderQuote?: boolean;
      whatsappInquiry?: boolean;
    };

    const rawItems = Array.isArray(body.items) ? body.items : [];
    const buyerName = String(body.buyerName || req.user?.name || '').trim().slice(0, 120);
    const buyerPhone = String(body.buyerPhone || req.user?.phone || '').trim().slice(0, 40);
    const buyerEmail = String(body.buyerEmail || req.user?.email || '').trim().slice(0, 140);
    const accountUid = String(body.accountUid || '').trim().slice(0, 64);
    const deliveryCity = String(body.deliveryCity || 'Arba Minch').trim().slice(0, 80);
    const deliveryAddress = String(body.deliveryAddress || '').trim().slice(0, 260);
    const fulfillmentMethod = body.fulfillmentMethod === 'delivery' ? 'delivery' : 'pickup';
    const paymentMethod = String(body.paymentMethod || 'telebirr_manual').trim().slice(0, 40);
    const allowBackorderQuote = Boolean(body.allowBackorderQuote) || paymentMethod === 'quotation_request';
    const whatsappInquiry = body.whatsappInquiry ? 1 : 0;

    if (rawItems.length === 0) {
      res.status(400).json({ error: 'Select at least one motor spare part SKU to order or request a quotation.' });
      return;
    }
    if (buyerName.length < 2 || buyerPhone.length < 7) {
      res.status(400).json({ error: 'Buyer name and valid Ethiopian phone number are required.' });
      return;
    }

    // Resolve approved wholesale pricing tier if applicable
    let pricingTier: 'level1_wholesale' | 'level2_reseller' | 'level3_retail' = 'level3_retail';
    let customerType = 'retail';
    if (accountUid) {
      const acc = motorExchangeDb
        .prepare("SELECT pricing_tier, customer_type, approval_status FROM amp_wholesale_customers WHERE account_uid = ?")
        .get(accountUid) as { pricing_tier: string; customer_type: string; approval_status: string } | undefined;
      if (acc && acc.approval_status === 'approved') {
        customerType = acc.customer_type;
        if (acc.pricing_tier === 'level1_wholesale' || acc.pricing_tier === 'level2_reseller') {
          pricingTier = acc.pricing_tier;
        }
      }
    }

    const zone = motorExchangeDb
      .prepare('SELECT * FROM amp_delivery_zones WHERE LOWER(city_name) = LOWER(?) OR LOWER(city_slug) = LOWER(?) LIMIT 1')
      .get(deliveryCity, slugify(deliveryCity)) as
      | { city_name: string; delivery_confirmed: number; base_fee_etb: number; est_hours: string }
      | undefined;

    const deliveryConfirmed = fulfillmentMethod === 'pickup' ? 1 : Number(zone?.delivery_confirmed || 0);
    const deliveryFeeEtb = fulfillmentMethod === 'pickup' ? 0 : deliveryConfirmed ? Number(zone?.base_fee_etb || 0) : 0;

    const orderNumber = `AMP-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;

    try {
      const created = motorExchangeDb.transaction(() => {
        const lineDetails: Array<{
          sku: string;
          title: string;
          qty: number;
          unitPriceEtb: number;
          lineTotalEtb: number;
          unitLandedCostEtb: number;
          stockAllocated: boolean;
        }> = [];
        let subtotalEtb = 0;
        let totalLandedCostEtb = 0;
        let hasBackorder = false;

        const getProd = motorExchangeDb.prepare('SELECT * FROM amp_products WHERE UPPER(sku) = UPPER(?) AND status = \'active\' LIMIT 1');
        const updStock = motorExchangeDb.prepare(
          `UPDATE amp_products
           SET physical_stock = physical_stock - ?,
               sales_count_30d = sales_count_30d + ?,
               sales_count_total = sales_count_total + ?,
               last_sold_at = datetime('now'),
               updated_at = datetime('now')
           WHERE sku = ? AND physical_stock >= ?`,
        );
        const insMove = motorExchangeDb.prepare(
          `INSERT INTO amp_stock_movements (
            movement_uid, product_sku, barcode, movement_type, qty_delta, stock_before, stock_after, unit_cost_etb, warehouse_location, reference_uid, actor, note
          ) VALUES (?, ?, ?, 'sale_dispatch', ?, ?, ?, ?, ?, ?, ?, ?)`,
        );

        for (const item of rawItems.slice(0, 50)) {
          const sku = String(item.sku || '').trim();
          const qty = Math.max(1, Math.floor(Number(item.qty || 1)));
          const prod = getProd.get(sku) as Record<string, unknown> | undefined;
          if (!prod) {
            throw new Error(`SKU_NOT_FOUND:${sku}`);
          }

          const avail = Number(prod.physical_stock || 0);
          let unitPrice = 0;
          if (pricingTier === 'level1_wholesale') unitPrice = Number(prod.level1_wholesale_etb || prod.level2_reseller_etb || prod.level3_retail_etb || 0);
          else if (pricingTier === 'level2_reseller') unitPrice = Number(prod.level2_reseller_etb || prod.level3_retail_etb || 0);
          else unitPrice = Number(prod.level3_retail_etb || 0);

          const landedUnit = Number(prod.landed_cost_etb || 0);

          if (avail >= qty && !allowBackorderQuote) {
            const chg = updStock.run(qty, qty, qty, String(prod.sku), qty);
            if (chg.changes === 0) {
              throw new Error(`OUT_OF_STOCK:${String(prod.sku)}:available=${avail}`);
            }
            insMove.run(
              makeUid('ampmv'),
              String(prod.sku),
              String(prod.barcode || ''),
              -qty,
              avail,
              avail - qty,
              landedUnit,
              String(prod.warehouse_location || 'AM-SIKELA'),
              orderNumber,
              buyerName,
              `Reserved & dispatched on order ${orderNumber}`,
            );
            const lineTotal = Number((unitPrice * qty).toFixed(2));
            subtotalEtb += lineTotal;
            totalLandedCostEtb += Number((landedUnit * qty).toFixed(2));
            lineDetails.push({
              sku: String(prod.sku),
              title: String(prod.title),
              qty,
              unitPriceEtb: unitPrice,
              lineTotalEtb: lineTotal,
              unitLandedCostEtb: landedUnit,
              stockAllocated: true,
            });
          } else if (allowBackorderQuote) {
            hasBackorder = true;
            const lineTotal = Number((unitPrice * qty).toFixed(2));
            subtotalEtb += lineTotal;
            totalLandedCostEtb += Number((landedUnit * qty).toFixed(2));
            lineDetails.push({
              sku: String(prod.sku),
              title: String(prod.title),
              qty,
              unitPriceEtb: unitPrice,
              lineTotalEtb: lineTotal,
              unitLandedCostEtb: landedUnit,
              stockAllocated: false,
            });
          } else {
            throw new Error(`INSUFFICIENT_STOCK:${String(prod.sku)}:requested=${qty}:available=${avail}`);
          }
        }

        const totalEtb = Number((subtotalEtb + deliveryFeeEtb).toFixed(2));
        const estGrossProfit = subtotalEtb > 0 && totalLandedCostEtb > 0
          ? Number((subtotalEtb - totalLandedCostEtb).toFixed(2))
          : 0;
        const orderStatus = hasBackorder ? 'quotation_pending' : 'placed';

        motorExchangeDb
          .prepare(
            `INSERT INTO amp_orders (
              order_number, account_uid, buyer_name, buyer_phone, buyer_email, customer_type, pricing_tier,
              delivery_city, delivery_address, fulfillment_method, delivery_confirmed, delivery_fee_etb,
              subtotal_etb, total_etb, estimated_landed_cost_etb, estimated_gross_profit_etb,
              order_status, payment_status, payment_method, items_json, whatsapp_inquiry
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending_verification', ?, ?, ?)`,
          )
          .run(
            orderNumber,
            accountUid,
            buyerName,
            buyerPhone,
            buyerEmail,
            customerType,
            pricingTier,
            zone?.city_name || deliveryCity,
            deliveryAddress,
            fulfillmentMethod,
            deliveryConfirmed,
            deliveryFeeEtb,
            subtotalEtb,
            totalEtb,
            totalLandedCostEtb,
            estGrossProfit,
            orderStatus,
            paymentMethod,
            JSON.stringify(lineDetails),
            whatsappInquiry,
          );

        return motorExchangeDb.prepare('SELECT * FROM amp_orders WHERE order_number = ?').get(orderNumber) as Record<string, unknown>;
      })();

      res.status(201).json({
        ok: true,
        order: {
          ...created,
          items: parseJsonSafe(created.items_json, []),
        },
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.startsWith('SKU_NOT_FOUND:')) {
        res.status(404).json({ error: `Requested spare part SKU not found: ${msg.split(':')[1]}` });
        return;
      }
      if (msg.startsWith('INSUFFICIENT_STOCK:') || msg.startsWith('OUT_OF_STOCK:')) {
        res.status(409).json({
          error: `Insufficient warehouse stock (${msg}). Toggle "Request Quotation / Pre-Order" to request procurement instead of immediate stock dispatch.`,
        });
        return;
      }
      res.status(400).json({ error: msg });
    }
  });

  // 9. Track Order & Printable Invoice Data
  app.get('/api/arba-minch-parts/orders/track/:orderNumber', deps.attachUser, (req: AuthedReq, res: Response) => {
    ensureArbaMinchPartsSchema();
    const orderNumber = String(req.params.orderNumber || '').trim().toUpperCase();
    const phone = String(req.query.phone || '').trim();
    const ord = motorExchangeDb.prepare('SELECT * FROM amp_orders WHERE UPPER(order_number) = ? LIMIT 1').get(orderNumber) as
      | Record<string, unknown>
      | undefined;
    if (!ord) {
      res.status(404).json({ error: `Order ${orderNumber} not found.` });
      return;
    }

    const isAdmin = req.user?.role === 'admin';
    const phoneMatches = phone && String(ord.buyer_phone || '').replace(/\s+/g, '') === phone.replace(/\s+/g, '');
    const items = parseJsonSafe(ord.items_json, []);

    const safeOrder = isAdmin || phoneMatches
      ? { ...ord, items }
      : {
          order_number: ord.order_number,
          delivery_city: ord.delivery_city,
          fulfillment_method: ord.fulfillment_method,
          delivery_confirmed: ord.delivery_confirmed,
          subtotal_etb: ord.subtotal_etb,
          delivery_fee_etb: ord.delivery_fee_etb,
          total_etb: ord.total_etb,
          order_status: ord.order_status,
          payment_status: ord.payment_status,
          payment_reference: ord.payment_reference ? '***' + String(ord.payment_reference).slice(-4) : '',
          pricing_tier: ord.pricing_tier,
          created_at: ord.created_at,
          items,
          privacyMasked: true,
        };

    res.json({ order: safeOrder });
  });

  // 10. Submit Customer Payment Proof (Does NOT auto-mark paid!)
  app.post('/api/arba-minch-parts/orders/:orderNumber/payment-proof', (req: Request, res: Response) => {
    ensureArbaMinchPartsSchema();
    const orderNumber = String(req.params.orderNumber || '').trim().toUpperCase();
    const body = req.body as { paymentReference?: string; paymentProofNote?: string; paymentMethod?: string };
    const ref = String(body.paymentReference || '').trim().slice(0, 80);
    const note = String(body.paymentProofNote || '').trim().slice(0, 300);
    const method = String(body.paymentMethod || 'telebirr_manual').trim().slice(0, 40);

    if (ref.length < 4) {
      res.status(400).json({ error: 'Valid Telebirr / CBE / Bank transaction reference is required.' });
      return;
    }
    const existing = motorExchangeDb.prepare('SELECT id, payment_status FROM amp_orders WHERE UPPER(order_number) = ?').get(orderNumber) as
      | { id: number; payment_status: string }
      | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    if (existing.payment_status === 'paid') {
      res.status(400).json({ error: 'Payment is already verified as paid.' });
      return;
    }

    motorExchangeDb
      .prepare(
        `UPDATE amp_orders
         SET payment_method = ?,
             payment_reference = ?,
             payment_proof_note = ?,
             payment_status = 'proof_submitted',
             updated_at = datetime('now')
         WHERE id = ?`,
      )
      .run(method, ref, note, existing.id);

    const updated = motorExchangeDb.prepare('SELECT * FROM amp_orders WHERE id = ?').get(existing.id) as Record<string, unknown>;
    res.json({ ok: true, order: { ...updated, items: parseJsonSafe(updated.items_json, []) } });
  });

  // =========================================================================
  // ADMIN-ONLY ERP, STARTER PLAN, SUPPLIER SCOUT, PO & AGENT COMMAND ROUTES
  // =========================================================================
  const requireAdmin = deps.requireRole(['admin']);

  app.get('/api/arba-minch-parts/admin/command-overview', requireAdmin, (_req: Request, res: Response) => {
    ensureArbaMinchPartsSchema();
    const metrics = getArbaMinchBusinessDashboardMetrics();
    const starterPlan = getStarterPlanAuditSummary();
    const suppliers = motorExchangeDb.prepare('SELECT * FROM amp_suppliers ORDER BY supplier_uid ASC').all();
    const quotes = motorExchangeDb.prepare('SELECT * FROM amp_supplier_quotes ORDER BY id DESC LIMIT 100').all();
    const purchaseOrders = motorExchangeDb
      .prepare('SELECT * FROM amp_purchase_orders ORDER BY id DESC LIMIT 60')
      .all()
      .map((po: any) => ({ ...po, items: parseJsonSafe(po.items_json, []) }));
    const stockMovements = motorExchangeDb.prepare('SELECT * FROM amp_stock_movements ORDER BY id DESC LIMIT 80').all();
    const lowStockItems = motorExchangeDb
      .prepare('SELECT sku, slug, barcode, title, physical_stock, reorder_min_level, warehouse_location, level3_retail_etb FROM amp_products WHERE physical_stock > 0 AND physical_stock <= reorder_min_level ORDER BY physical_stock ASC LIMIT 50')
      .all();
    const deadStockItems = motorExchangeDb
      .prepare("SELECT sku, slug, title, physical_stock, landed_cost_etb, last_sold_at FROM amp_products WHERE physical_stock > 0 AND sales_count_30d = 0 AND (last_sold_at IS NULL OR last_sold_at <= datetime('now', '-60 days')) ORDER BY physical_stock DESC LIMIT 50")
      .all();
    const wholesaleAccounts = motorExchangeDb.prepare('SELECT * FROM amp_wholesale_customers ORDER BY id DESC LIMIT 100').all();
    const recentOrders = motorExchangeDb
      .prepare('SELECT * FROM amp_orders ORDER BY id DESC LIMIT 80')
      .all()
      .map((o: any) => ({ ...o, items: parseJsonSafe(o.items_json, []) }));
    const agents = motorExchangeDb.prepare('SELECT * FROM amp_agents ORDER BY agent_key ASC').all();
    const recentJobs = motorExchangeDb.prepare('SELECT * FROM amp_agent_jobs ORDER BY id DESC LIMIT 40').all();
    const schedulerState = motorExchangeDb.prepare("SELECT * FROM amp_scheduler_state WHERE state_key = 'main'").get();
    const cashLedger = motorExchangeDb.prepare('SELECT * FROM amp_cash_ledger ORDER BY id DESC LIMIT 60').all();
    const deliveryZones = motorExchangeDb.prepare('SELECT * FROM amp_delivery_zones ORDER BY distance_km ASC').all();

    const firestoreSyncBundle = {
      motor_parts_products: motorExchangeDb.prepare('SELECT * FROM amp_products ORDER BY physical_stock DESC, id ASC LIMIT 80').all(),
      motor_parts_suppliers: suppliers,
      motor_parts_wholesale_accounts: wholesaleAccounts,
      motor_parts_orders: motorExchangeDb.prepare('SELECT * FROM amp_orders ORDER BY id DESC LIMIT 40').all(),
      motor_parts_purchase_orders: motorExchangeDb.prepare('SELECT * FROM amp_purchase_orders ORDER BY id DESC LIMIT 40').all(),
      motor_parts_stock_movements: stockMovements.slice(0, 40),
      motor_parts_agent_jobs: recentJobs.slice(0, 30),
    };

    res.json({
      metrics,
      starterPlan,
      suppliers,
      quotes,
      purchaseOrders,
      stockMovements,
      lowStockItems,
      deadStockItems,
      wholesaleAccounts,
      recentOrders,
      agents,
      recentJobs,
      schedulerState,
      cashLedger,
      deliveryZones,
      firestoreSyncBundle,
    });
  });

  // Create Product SKU (Strict Uniqueness Enforcement)
  app.post('/api/arba-minch-parts/admin/products', requireAdmin, (req: Request, res: Response) => {
    ensureArbaMinchPartsSchema();
    const body = req.body as Record<string, unknown>;
    const sku = String(body.sku || '').trim().toUpperCase().slice(0, 48);
    const title = String(body.title || '').trim().slice(0, 180);
    const titleAm = String(body.titleAm || '').trim().slice(0, 200);
    const categorySlug = String(body.categorySlug || 'spark-plugs').trim().toLowerCase();
    const makeSlug = String(body.makeSlug || 'bajaj').trim().toLowerCase();
    const makeName = String(body.makeName || makeSlug).trim();
    const primaryModel = String(body.primaryModel || 'Boxer BM 150 / BM 150 X').trim();
    const modelCode = String(body.modelCode || 'BOXER150').trim().toUpperCase();
    const partNumber = String(body.oemPartNumber || sku).trim().toUpperCase();
    const qualityTier = body.qualityTier === 'aftermarket_pro' ? 'aftermarket_pro' : 'oem_genuine';
    const customSlug = slugify(String(body.slug || `${makeName}-${title}`)) || slugify(sku);
    const barcode = String(body.barcode || `699${Date.now().toString().slice(-10)}`).trim().slice(0, 32);

    if (!sku || title.length < 3) {
      res.status(400).json({ error: 'Valid SKU and part title are required.' });
      return;
    }

    const dup = motorExchangeDb
      .prepare('SELECT sku, slug, barcode FROM amp_products WHERE UPPER(sku) = UPPER(?) OR LOWER(slug) = LOWER(?) OR barcode = ? LIMIT 1')
      .get(sku, customSlug, barcode) as { sku: string; slug: string; barcode: string } | undefined;
    if (dup) {
      res.status(409).json({ error: `Duplicate product rejected — SKU (${dup.sku}), slug (${dup.slug}), or barcode (${dup.barcode}) already exists.` });
      return;
    }

    const fp = buildAmpFingerprint({
      categorySlug,
      makeSlug,
      modelName: primaryModel,
      partNumber,
      qualityTier,
    });
    const dupFp = motorExchangeDb.prepare('SELECT sku FROM amp_products WHERE fingerprint_hash = ? LIMIT 1').get(fp) as { sku: string } | undefined;
    if (dupFp) {
      res.status(409).json({ error: `Duplicate technical specification fingerprint matches existing SKU ${dupFp.sku}.` });
      return;
    }

    const calc = calculateThreeLevelPricing({
      purchaseCostEtb: Number(body.purchaseCostEtb || 0),
      transportCostEtb: body.transportCostEtb !== undefined ? Number(body.transportCostEtb) : undefined,
      customsImportEtb: Number(body.customsImportEtb || 0),
      handlingCostEtb: body.handlingCostEtb !== undefined ? Number(body.handlingCostEtb) : undefined,
      operatingExpenseEtb: body.operatingExpenseEtb !== undefined ? Number(body.operatingExpenseEtb) : undefined,
      level1WholesaleEtb: body.level1WholesaleEtb !== undefined ? Number(body.level1WholesaleEtb) : undefined,
      level2ResellerEtb: body.level2ResellerEtb !== undefined ? Number(body.level2ResellerEtb) : undefined,
      level3RetailEtb: body.level3RetailEtb !== undefined ? Number(body.level3RetailEtb) : undefined,
    });

    const catMeta = FIFTY_MOTOR_PARTS_CATEGORIES.find((c) => c.slug === categorySlug);
    const warehouseLocation = String(body.warehouseLocation || `${catMeta?.warehouse_zone || 'AM-SIKELA'}-CUSTOM`).slice(0, 60);
    const reorderMin = Math.max(1, Number(body.reorderMinLevel || catMeta?.reorder_min_default || 10));

    motorExchangeDb
      .prepare(
        `INSERT INTO amp_products (
          sku, slug, barcode, title, title_am, category_slug, make_slug, make_name,
          primary_model, compatible_models_json, year_from, year_to, quality_tier,
          oem_part_number, compatibility_source, warehouse_location,
          physical_stock, reserved_stock, planned_starter_qty, reorder_min_level,
          purchase_cost_etb, transport_cost_etb, customs_import_etb, handling_cost_etb, operating_expense_etb, landed_cost_etb,
          level1_wholesale_etb, level2_reseller_etb, level3_retail_etb, price_verified,
          description, description_am, seo_keywords, image_url, status, approval_status, fingerprint_hash
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, 0, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', 'approved', ?)`,
      )
      .run(
        sku,
        customSlug,
        barcode,
        title,
        titleAm || title,
        categorySlug,
        makeSlug,
        makeName,
        primaryModel,
        JSON.stringify([primaryModel]),
        Number(body.yearFrom || 2016),
        Number(body.yearTo || 2026),
        qualityTier,
        partNumber,
        String(body.compatibilitySource || 'Admin Verified Fitment Spec'),
        warehouseLocation,
        reorderMin,
        calc.purchaseCostEtb,
        calc.transportCostEtb,
        calc.customsImportEtb,
        calc.handlingCostEtb,
        calc.operatingExpenseEtb,
        calc.landedCostEtb,
        calc.level1WholesaleEtb,
        calc.level2ResellerEtb,
        calc.level3RetailEtb,
        calc.level3RetailEtb > 0 ? 1 : 0,
        String(body.description || `${title} stocked by FindIt Motor Parts Arba Minch.`).slice(0, 1000),
        String(body.descriptionAm || titleAm || title).slice(0, 1000),
        `${sku}, ${partNumber}, ${makeName}, ${categorySlug}, arba minch`,
        catMeta?.image_url || IMG_AMP_POWERTRAIN,
        fp,
      );

    motorExchangeDb
      .prepare(
        `INSERT INTO amp_products_fts (sku, slug, barcode, title, title_am, make_name, primary_model, oem_part_number, seo_keywords, category_slug)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(sku, customSlug, barcode, title, titleAm || title, makeName, primaryModel, partNumber, `${sku} ${makeName}`, categorySlug);

    motorExchangeDb
      .prepare(
        `INSERT OR IGNORE INTO amp_compatibility (
          product_sku, make_slug, make_name, model_code, model_name, year_from, year_to, engine_cc, fitment_note, verification_source, verified_fitment
        ) VALUES (?, ?, ?, ?, ?, ?, ?, 150, 'Admin verified compatibility entry', ?, 1)`,
      )
      .run(sku, makeSlug, makeName, modelCode, primaryModel, Number(body.yearFrom || 2016), Number(body.yearTo || 2026), String(body.compatibilitySource || 'Admin Verified Fitment Spec'));

    const product = motorExchangeDb.prepare('SELECT * FROM amp_products WHERE sku = ?').get(sku);
    res.status(201).json({ ok: true, product });
  });

  // Update SKU Landed Cost + 3-Level Pricing
  app.put('/api/arba-minch-parts/admin/products/:sku/pricing', requireAdmin, (req: Request, res: Response) => {
    ensureArbaMinchPartsSchema();
    const sku = decodeURIComponent(String(req.params.sku || '')).trim().toUpperCase();
    const body = req.body as Record<string, unknown>;
    const prod = motorExchangeDb.prepare('SELECT * FROM amp_products WHERE UPPER(sku) = ? LIMIT 1').get(sku) as Record<string, unknown> | undefined;
    if (!prod) {
      res.status(404).json({ error: `Product SKU ${sku} not found.` });
      return;
    }

    const calc = calculateThreeLevelPricing({
      purchaseCostEtb: Number(body.purchaseCostEtb ?? prod.purchase_cost_etb ?? 0),
      transportCostEtb: body.transportCostEtb !== undefined ? Number(body.transportCostEtb) : undefined,
      customsImportEtb: body.customsImportEtb !== undefined ? Number(body.customsImportEtb) : Number(prod.customs_import_etb ?? 0),
      handlingCostEtb: body.handlingCostEtb !== undefined ? Number(body.handlingCostEtb) : undefined,
      operatingExpenseEtb: body.operatingExpenseEtb !== undefined ? Number(body.operatingExpenseEtb) : undefined,
      level1WholesaleEtb: body.level1WholesaleEtb !== undefined ? Number(body.level1WholesaleEtb) : undefined,
      level2ResellerEtb: body.level2ResellerEtb !== undefined ? Number(body.level2ResellerEtb) : undefined,
      level3RetailEtb: body.level3RetailEtb !== undefined ? Number(body.level3RetailEtb) : undefined,
    });

    motorExchangeDb
      .prepare(
        `UPDATE amp_products
         SET purchase_cost_etb = ?, transport_cost_etb = ?, customs_import_etb = ?, handling_cost_etb = ?,
             operating_expense_etb = ?, landed_cost_etb = ?,
             level1_wholesale_etb = ?, level2_reseller_etb = ?, level3_retail_etb = ?,
             price_verified = ?,
             reorder_min_level = COALESCE(?, reorder_min_level),
             warehouse_location = COALESCE(?, warehouse_location),
             updated_at = datetime('now')
         WHERE sku = ?`,
      )
      .run(
        calc.purchaseCostEtb,
        calc.transportCostEtb,
        calc.customsImportEtb,
        calc.handlingCostEtb,
        calc.operatingExpenseEtb,
        calc.landedCostEtb,
        calc.level1WholesaleEtb,
        calc.level2ResellerEtb,
        calc.level3RetailEtb,
        calc.level3RetailEtb > 0 ? 1 : 0,
        body.reorderMinLevel !== undefined ? Math.max(1, Number(body.reorderMinLevel)) : null,
        body.warehouseLocation ? String(body.warehouseLocation).slice(0, 60) : null,
        String(prod.sku),
      );

    const updated = motorExchangeDb.prepare('SELECT * FROM amp_products WHERE sku = ?').get(String(prod.sku));
    res.json({ ok: true, product: updated, pricing: calc });
  });

  // Record Barcode / Warehouse Stock Movement
  app.post('/api/arba-minch-parts/admin/stock-movements', requireAdmin, (req: AuthedReq, res: Response) => {
    ensureArbaMinchPartsSchema();
    const body = req.body as {
      skuOrBarcode?: string;
      movementType?: string;
      quantity?: number;
      unitCostEtb?: number;
      warehouseLocation?: string;
      note?: string;
    };
    const key = String(body.skuOrBarcode || '').trim();
    const mType = String(body.movementType || 'stock_in').trim();
    const qty = Math.max(1, Math.floor(Number(body.quantity || 0)));
    if (!key || qty <= 0) {
      res.status(400).json({ error: 'Valid SKU or Barcode and positive quantity are required.' });
      return;
    }

    const prod = motorExchangeDb
      .prepare('SELECT * FROM amp_products WHERE UPPER(sku) = UPPER(?) OR barcode = ? LIMIT 1')
      .get(key, key) as Record<string, unknown> | undefined;
    if (!prod) {
      res.status(404).json({ error: `No part found matching SKU or barcode "${key}".` });
      return;
    }

    const isDecrease = mType === 'adjustment_subtract' || mType === 'damaged' || mType === 'sale_manual';
    const delta = isDecrease ? -qty : qty;
    const stockBefore = Number(prod.physical_stock || 0);
    const stockAfter = stockBefore + delta;
    if (stockAfter < 0) {
      res.status(409).json({ error: `Cannot subtract ${qty} units; physical stock in bin is ${stockBefore}.` });
      return;
    }

    const movementUid = makeUid('ampmv');
    const unitCost = Number(body.unitCostEtb ?? prod.landed_cost_etb ?? 0);
    const loc = String(body.warehouseLocation || prod.warehouse_location || 'AM-SIKELA').slice(0, 60);

    motorExchangeDb.transaction(() => {
      motorExchangeDb
        .prepare('UPDATE amp_products SET physical_stock = ?, warehouse_location = ?, updated_at = datetime(\'now\') WHERE sku = ?')
        .run(stockAfter, loc, String(prod.sku));
      motorExchangeDb
        .prepare(
          `INSERT INTO amp_stock_movements (
            movement_uid, product_sku, barcode, movement_type, qty_delta, stock_before, stock_after, unit_cost_etb, warehouse_location, reference_uid, actor, note
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .run(
          movementUid,
          String(prod.sku),
          String(prod.barcode || ''),
          mType,
          delta,
          stockBefore,
          stockAfter,
          unitCost,
          loc,
          movementUid,
          req.user?.name || 'Admin',
          String(body.note || `${mType} recorded in Arba Minch warehouse`).slice(0, 280),
        );
    })();

    const movement = motorExchangeDb.prepare('SELECT * FROM amp_stock_movements WHERE movement_uid = ?').get(movementUid);
    res.status(201).json({ ok: true, movement, stockBefore, stockAfter });
  });

  // Bulk CSV Export
  app.get('/api/arba-minch-parts/admin/products-export.csv', requireAdmin, (_req: Request, res: Response) => {
    ensureArbaMinchPartsSchema();
    const rows = motorExchangeDb.prepare('SELECT * FROM amp_products ORDER BY id ASC').all() as Array<Record<string, unknown>>;
    const headers = [
      'sku', 'slug', 'barcode', 'title', 'title_am', 'category_slug', 'make_slug', 'make_name',
      'primary_model', 'quality_tier', 'oem_part_number', 'warehouse_location',
      'physical_stock', 'planned_starter_qty', 'reorder_min_level',
      'landed_cost_etb', 'level1_wholesale_etb', 'level2_reseller_etb', 'level3_retail_etb',
    ];
    const lines = [headers.join(',')];
    for (const r of rows) {
      lines.push(headers.map((h) => csvEscape(r[h])).join(','));
    }
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="arba-minch-motor-parts-catalog.csv"');
    res.send(lines.join('\n'));
  });

  // Bulk CSV Import (SKU & Fingerprint Deduplicated)
  app.post('/api/arba-minch-parts/admin/products-import-csv', requireAdmin, (req: Request, res: Response) => {
    ensureArbaMinchPartsSchema();
    const csvText = String((req.body as { csv?: string })?.csv || '').trim();
    if (!csvText) {
      res.status(400).json({ error: 'CSV content is required.' });
      return;
    }
    const rawLines = csvText.split(/\r?\n/).filter((l) => l.trim().length > 0);
    if (rawLines.length < 2) {
      res.status(400).json({ error: 'CSV must include header row + at least 1 product row.' });
      return;
    }
    const header = parseCsvLine(rawLines[0]).map((h) => h.toLowerCase());
    const idx = (name: string) => header.indexOf(name);

    let imported = 0;
    let skipped = 0;

    for (let i = 1; i < rawLines.length; i++) {
      const cols = parseCsvLine(rawLines[i]);
      const sku = String(cols[idx('sku')] || '').trim().toUpperCase();
      const title = String(cols[idx('title')] || '').trim();
      if (!sku || !title) {
        skipped++;
        continue;
      }
      const existing = motorExchangeDb.prepare('SELECT id FROM amp_products WHERE UPPER(sku) = ? LIMIT 1').get(sku);
      if (existing) {
        skipped++;
        continue;
      }
      const catSlug = String(cols[idx('category_slug')] || 'spark-plugs').trim().toLowerCase();
      const makeSlug = String(cols[idx('make_slug')] || 'bajaj').trim().toLowerCase();
      const makeName = String(cols[idx('make_name')] || makeSlug).trim();
      const primaryModel = String(cols[idx('primary_model')] || 'Universal Verified Fit').trim();
      const partNumber = String(cols[idx('oem_part_number')] || sku).trim();
      const tier = cols[idx('quality_tier')] === 'aftermarket_pro' ? 'aftermarket_pro' : 'oem_genuine';
      const barcode = String(cols[idx('barcode')] || `698${Date.now().toString().slice(-6)}${String(i).padStart(4, '0')}`).trim();
      const slug = slugify(String(cols[idx('slug')] || `${sku}-${title}`));
      const fp = buildAmpFingerprint({ categorySlug: catSlug, makeSlug, modelName: primaryModel, partNumber, qualityTier: tier });

      const calc = calculateThreeLevelPricing({
        purchaseCostEtb: Number(cols[idx('purchase_cost_etb')] || cols[idx('landed_cost_etb')] || 0),
        level1WholesaleEtb: cols[idx('level1_wholesale_etb')] ? Number(cols[idx('level1_wholesale_etb')]) : undefined,
        level2ResellerEtb: cols[idx('level2_reseller_etb')] ? Number(cols[idx('level2_reseller_etb')]) : undefined,
        level3RetailEtb: cols[idx('level3_retail_etb')] ? Number(cols[idx('level3_retail_etb')]) : undefined,
      });

      try {
        motorExchangeDb
          .prepare(
            `INSERT INTO amp_products (
              sku, slug, barcode, title, title_am, category_slug, make_slug, make_name, primary_model,
              quality_tier, oem_part_number, warehouse_location, physical_stock, planned_starter_qty,
              landed_cost_etb, level1_wholesale_etb, level2_reseller_etb, level3_retail_etb, price_verified,
              status, approval_status, fingerprint_hash
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, ?, ?, ?, ?, ?, 'active', 'approved', ?)`,
          )
          .run(
            sku,
            slug,
            barcode,
            title,
            String(cols[idx('title_am')] || title),
            catSlug,
            makeSlug,
            makeName,
            primaryModel,
            tier,
            partNumber,
            String(cols[idx('warehouse_location')] || 'AM-SIKELA-CSV'),
            calc.landedCostEtb,
            calc.level1WholesaleEtb,
            calc.level2ResellerEtb,
            calc.level3RetailEtb,
            calc.level3RetailEtb > 0 ? 1 : 0,
            fp,
          );
        motorExchangeDb
          .prepare('INSERT INTO amp_products_fts (sku, slug, barcode, title, title_am, make_name, primary_model, oem_part_number, seo_keywords, category_slug) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
          .run(sku, slug, barcode, title, String(cols[idx('title_am')] || title), makeName, primaryModel, partNumber, `${sku} ${makeName}`, catSlug);
        imported++;
      } catch {
        skipped++;
      }
    }

    res.json({ ok: true, imported, skipped });
  });

  // Register or Verify Supplier Contact Info
  app.post('/api/arba-minch-parts/admin/suppliers', requireAdmin, (req: Request, res: Response) => {
    ensureArbaMinchPartsSchema();
    const b = req.body as Record<string, unknown>;
    const supplierUid = String(b.supplierUid || slugify(String(b.supplierName || 'sup'))).trim();
    const supplierName = String(b.supplierName || '').trim().slice(0, 140);
    if (!supplierName) {
      res.status(400).json({ error: 'Supplier business name is required.' });
      return;
    }

    const existing = motorExchangeDb.prepare('SELECT supplier_uid FROM amp_suppliers WHERE supplier_uid = ? OR LOWER(supplier_name) = LOWER(?)').get(supplierUid, supplierName) as
      | { supplier_uid: string }
      | undefined;

    if (existing) {
      motorExchangeDb
        .prepare(
          `UPDATE amp_suppliers
           SET city = COALESCE(NULLIF(?, ''), city),
               contact_phone = COALESCE(?, contact_phone),
               contact_email = COALESCE(?, contact_email),
               whatsapp_number = COALESCE(?, whatsapp_number),
               specialty = COALESCE(NULLIF(?, ''), specialty),
               verification_status = COALESCE(NULLIF(?, ''), verification_status),
               delivery_available = COALESCE(?, delivery_available),
               delivery_note = COALESCE(NULLIF(?, ''), delivery_note),
               warranty_policy = COALESCE(NULLIF(?, ''), warranty_policy),
               return_policy = COALESCE(NULLIF(?, ''), return_policy),
               last_checked_at = datetime('now')
           WHERE supplier_uid = ?`,
        )
        .run(
          String(b.city || ''),
          b.contactPhone !== undefined ? String(b.contactPhone) : null,
          b.contactEmail !== undefined ? String(b.contactEmail) : null,
          b.whatsappNumber !== undefined ? String(b.whatsappNumber) : null,
          String(b.specialty || ''),
          String(b.verificationStatus || ''),
          b.deliveryAvailable !== undefined ? (b.deliveryAvailable ? 1 : 0) : null,
          String(b.deliveryNote || ''),
          String(b.warrantyPolicy || ''),
          String(b.returnPolicy || ''),
          existing.supplier_uid,
        );
      const supplier = motorExchangeDb.prepare('SELECT * FROM amp_suppliers WHERE supplier_uid = ?').get(existing.supplier_uid);
      res.json({ ok: true, supplier });
      return;
    }

    const uid = makeUid('sup');
    motorExchangeDb
      .prepare(
        `INSERT INTO amp_suppliers (
          supplier_uid, supplier_name, city, contact_phone, contact_email, whatsapp_number,
          specialty, source_url, source_type, verification_status, delivery_available, delivery_note, warranty_policy, return_policy, last_checked_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'admin_verified_supplier', ?, ?, ?, ?, ?, datetime('now'))`,
      )
      .run(
        uid,
        supplierName,
        String(b.city || 'Addis Ababa'),
        String(b.contactPhone || ''),
        String(b.contactEmail || ''),
        String(b.whatsappNumber || ''),
        String(b.specialty || 'Motorcycle parts wholesale'),
        String(b.sourceUrl || 'https://ethiofindit.com/motor-exchange/parts'),
        String(b.verificationStatus || (b.contactPhone ? 'verified_contact' : 'pending_verification')),
        b.deliveryAvailable ? 1 : 0,
        String(b.deliveryNote || ''),
        String(b.warrantyPolicy || 'Standard importer defect exchange'),
        String(b.returnPolicy || '7-day unopened return'),
      );
    const supplier = motorExchangeDb.prepare('SELECT * FROM amp_suppliers WHERE supplier_uid = ?').get(uid);
    res.status(201).json({ ok: true, supplier });
  });

  // Record Genuine Supplier Quotation + Compare Quotes
  app.post('/api/arba-minch-parts/admin/supplier-quotes', requireAdmin, (req: Request, res: Response) => {
    ensureArbaMinchPartsSchema();
    const b = req.body as Record<string, unknown>;
    const supplierUid = String(b.supplierUid || '').trim();
    const sku = String(b.productSku || '').trim().toUpperCase();
    const quotedPrice = Number(b.quotedUnitPriceEtb || 0);
    if (!supplierUid || !sku || quotedPrice <= 0) {
      res.status(400).json({ error: 'Supplier, valid product SKU, and positive quoted unit price (ETB) are required.' });
      return;
    }

    const sup = motorExchangeDb.prepare('SELECT supplier_uid, supplier_name FROM amp_suppliers WHERE supplier_uid = ?').get(supplierUid) as
      | { supplier_uid: string; supplier_name: string }
      | undefined;
    const prod = motorExchangeDb.prepare('SELECT sku, title FROM amp_products WHERE UPPER(sku) = ?').get(sku) as
      | { sku: string; title: string }
      | undefined;
    if (!sup || !prod) {
      res.status(404).json({ error: 'Supplier or product SKU not found.' });
      return;
    }

    const quoteUid = makeUid('ampq');
    motorExchangeDb
      .prepare(
        `INSERT INTO amp_supplier_quotes (
          quote_uid, supplier_uid, supplier_name, product_sku, product_title, quoted_unit_price_etb,
          moq, discount_pct, delivery_cost_etb, warranty_terms, return_policy, quotation_date, status, notes
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, COALESCE(?, date('now')), 'verified_quote', ?)`,
      )
      .run(
        quoteUid,
        sup.supplier_uid,
        sup.supplier_name,
        prod.sku,
        prod.title,
        quotedPrice,
        Math.max(1, Number(b.moq || 10)),
        Math.max(0, Number(b.discountPct || 0)),
        Math.max(0, Number(b.deliveryCostEtb || 0)),
        String(b.warrantyTerms || 'Manufacturer defect exchange'),
        String(b.returnPolicy || '7-day unused return'),
        b.quotationDate ? String(b.quotationDate) : null,
        String(b.notes || ''),
      );

    const quote = motorExchangeDb.prepare('SELECT * FROM amp_supplier_quotes WHERE quote_uid = ?').get(quoteUid);
    res.status(201).json({ ok: true, quote });
  });

  // Draft Purchase Order (Pending Admin Approval)
  app.post('/api/arba-minch-parts/admin/purchase-orders', requireAdmin, (req: Request, res: Response) => {
    ensureArbaMinchPartsSchema();
    const b = req.body as {
      supplierUid?: string;
      items?: Array<{ sku: string; qty: number; unitCostEtb: number; planLineNo?: number }>;
      freightEtb?: number;
      customsEtb?: number;
      handlingEtb?: number;
      notes?: string;
    };
    const supplierUid = String(b.supplierUid || '').trim();
    const sup = motorExchangeDb.prepare('SELECT supplier_uid, supplier_name FROM amp_suppliers WHERE supplier_uid = ?').get(supplierUid) as
      | { supplier_uid: string; supplier_name: string }
      | undefined;
    if (!sup) {
      res.status(404).json({ error: 'Selected supplier not found.' });
      return;
    }

    const items = Array.isArray(b.items) ? b.items.filter((x) => x.sku && Number(x.qty) > 0 && Number(x.unitCostEtb) > 0) : [];
    if (items.length === 0) {
      res.status(400).json({ error: 'At least one PO line with SKU, positive qty, and positive quoted cost is required.' });
      return;
    }

    const totalUnits = items.reduce((s, x) => s + Math.floor(Number(x.qty)), 0);
    const subtotalEtb = Number(items.reduce((s, x) => s + Number(x.qty) * Number(x.unitCostEtb), 0).toFixed(2));
    const freightEtb = Math.max(0, Number(b.freightEtb || 0));
    const customsEtb = Math.max(0, Number(b.customsEtb || 0));
    const handlingEtb = Math.max(0, Number(b.handlingEtb || 0));
    const totalLandedEtb = Number((subtotalEtb + freightEtb + customsEtb + handlingEtb).toFixed(2));
    const poUid = makeUid('po');

    motorExchangeDb
      .prepare(
        `INSERT INTO amp_purchase_orders (
          po_uid, supplier_uid, supplier_name, items_json, total_units, subtotal_etb,
          freight_etb, customs_etb, handling_etb, total_landed_etb,
          approval_status, receipt_status, notes
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending_admin_approval', 'awaiting_approval', ?)`,
      )
      .run(
        poUid,
        sup.supplier_uid,
        sup.supplier_name,
        JSON.stringify(items),
        totalUnits,
        subtotalEtb,
        freightEtb,
        customsEtb,
        handlingEtb,
        totalLandedEtb,
        String(b.notes || ''),
      );

    const po = motorExchangeDb.prepare('SELECT * FROM amp_purchase_orders WHERE po_uid = ?').get(poUid) as Record<string, unknown>;
    res.status(201).json({ ok: true, purchaseOrder: { ...po, items } });
  });

  // Admin Approve Purchase Order (Mandatory Gate before PO Receipt)
  app.post('/api/arba-minch-parts/admin/purchase-orders/:poUid/approve', requireAdmin, (req: AuthedReq, res: Response) => {
    ensureArbaMinchPartsSchema();
    const poUid = String(req.params.poUid || '').trim();
    const po = motorExchangeDb.prepare('SELECT * FROM amp_purchase_orders WHERE po_uid = ?').get(poUid) as Record<string, unknown> | undefined;
    if (!po) {
      res.status(404).json({ error: 'Purchase Order not found.' });
      return;
    }

    const items = parseJsonSafe<Array<{ sku: string; qty: number; unitCostEtb: number; planLineNo?: number }>>(po.items_json, []);
    motorExchangeDb.transaction(() => {
      motorExchangeDb
        .prepare(
          `UPDATE amp_purchase_orders
           SET approval_status = 'approved',
               receipt_status = CASE WHEN receipt_status = 'awaiting_approval' THEN 'approved_in_transit' ELSE receipt_status END,
               approved_by = ?,
               approved_at = datetime('now')
           WHERE po_uid = ?`,
        )
        .run(req.user?.name || 'Admin', poUid);

      for (const it of items) {
        if (it.planLineNo) {
          motorExchangeDb
            .prepare(
              `UPDATE amp_starter_plan
               SET approved_qty = approved_qty + ?,
                   linked_po_uid = ?,
                   status = 'approved_po_ordered',
                   updated_at = datetime('now')
               WHERE line_no = ?`,
            )
            .run(Math.floor(Number(it.qty)), poUid, Number(it.planLineNo));
        }
      }
    })();

    const updated = motorExchangeDb.prepare('SELECT * FROM amp_purchase_orders WHERE po_uid = ?').get(poUid) as Record<string, unknown>;
    res.json({ ok: true, purchaseOrder: { ...updated, items } });
  });

  // Admin Receive Approved PO into Arba Minch Warehouse Stock
  app.post('/api/arba-minch-parts/admin/purchase-orders/:poUid/receive', requireAdmin, (req: AuthedReq, res: Response) => {
    ensureArbaMinchPartsSchema();
    const poUid = String(req.params.poUid || '').trim();
    const po = motorExchangeDb.prepare('SELECT * FROM amp_purchase_orders WHERE po_uid = ?').get(poUid) as Record<string, unknown> | undefined;
    if (!po) {
      res.status(404).json({ error: 'Purchase Order not found.' });
      return;
    }
    if (po.approval_status !== 'approved') {
      res.status(409).json({ error: 'Purchase Order must receive explicit Admin approval before receiving stock into warehouse.' });
      return;
    }
    if (po.receipt_status === 'received') {
      res.status(409).json({ error: 'Purchase Order goods have already been received.' });
      return;
    }

    const items = parseJsonSafe<Array<{ sku: string; qty: number; unitCostEtb: number; planLineNo?: number }>>(po.items_json, []);
    const totalUnits = Math.max(1, Number(po.total_units || 1));
    const sharedOverheadPerUnit = (Number(po.freight_etb || 0) + Number(po.customs_etb || 0) + Number(po.handling_etb || 0)) / totalUnits;

    motorExchangeDb.transaction(() => {
      for (const it of items) {
        const prod = motorExchangeDb.prepare('SELECT * FROM amp_products WHERE UPPER(sku) = UPPER(?) LIMIT 1').get(it.sku) as Record<string, unknown> | undefined;
        if (!prod) continue;
        const qty = Math.floor(Number(it.qty));
        const unitPurchase = Number(it.unitCostEtb || 0);
        const calc = calculateThreeLevelPricing({
          purchaseCostEtb: unitPurchase,
          transportCostEtb: Number((sharedOverheadPerUnit * 0.6).toFixed(2)),
          customsImportEtb: Number((sharedOverheadPerUnit * 0.2).toFixed(2)),
          handlingCostEtb: Number((sharedOverheadPerUnit * 0.2).toFixed(2)),
          level1WholesaleEtb: Number(prod.level1_wholesale_etb || 0) > 0 ? Number(prod.level1_wholesale_etb) : undefined,
          level2ResellerEtb: Number(prod.level2_reseller_etb || 0) > 0 ? Number(prod.level2_reseller_etb) : undefined,
          level3RetailEtb: Number(prod.level3_retail_etb || 0) > 0 ? Number(prod.level3_retail_etb) : undefined,
        });
        const stockBefore = Number(prod.physical_stock || 0);
        const stockAfter = stockBefore + qty;

        motorExchangeDb
          .prepare(
            `UPDATE amp_products
             SET physical_stock = ?,
                 purchase_cost_etb = ?, transport_cost_etb = ?, customs_import_etb = ?, handling_cost_etb = ?,
                 operating_expense_etb = ?, landed_cost_etb = ?,
                 level1_wholesale_etb = ?, level2_reseller_etb = ?, level3_retail_etb = ?,
                 price_verified = 1,
                 updated_at = datetime('now')
             WHERE sku = ?`,
          )
          .run(
            stockAfter,
            calc.purchaseCostEtb,
            calc.transportCostEtb,
            calc.customsImportEtb,
            calc.handlingCostEtb,
            calc.operatingExpenseEtb,
            calc.landedCostEtb,
            calc.level1WholesaleEtb,
            calc.level2ResellerEtb,
            calc.level3RetailEtb,
            String(prod.sku),
          );

        motorExchangeDb
          .prepare(
            `INSERT INTO amp_stock_movements (
              movement_uid, product_sku, barcode, movement_type, qty_delta, stock_before, stock_after, unit_cost_etb, warehouse_location, reference_uid, actor, note
            ) VALUES (?, ?, ?, 'po_receipt', ?, ?, ?, ?, ?, ?, ?, ?)`,
          )
          .run(
            makeUid('ampmv'),
            String(prod.sku),
            String(prod.barcode || ''),
            qty,
            stockBefore,
            stockAfter,
            calc.landedCostEtb,
            String(prod.warehouse_location || 'AM-SIKELA'),
            poUid,
            req.user?.name || 'Admin',
            `Received PO ${poUid} from ${String(po.supplier_name)}`,
          );

        if (it.planLineNo) {
          motorExchangeDb
            .prepare(
              `UPDATE amp_starter_plan
               SET received_qty = received_qty + ?,
                   status = CASE WHEN received_qty + ? >= planned_qty THEN 'received_in_stock' ELSE 'partially_received' END,
                   updated_at = datetime('now')
               WHERE line_no = ?`,
            )
            .run(qty, qty, Number(it.planLineNo));
        }
      }

      motorExchangeDb
        .prepare("UPDATE amp_purchase_orders SET receipt_status = 'received', received_at = datetime('now') WHERE po_uid = ?")
        .run(poUid);

      motorExchangeDb
        .prepare(
          `INSERT INTO amp_cash_ledger (entry_uid, entry_type, direction, amount_etb, reference_uid, description)
           VALUES (?, 'po_procurement', 'out', ?, ?, ?)`,
        )
        .run(makeUid('cash'), Number(po.total_landed_etb || 0), poUid, `Procurement & freight paid for PO ${poUid}`);
    })();

    const updated = motorExchangeDb.prepare('SELECT * FROM amp_purchase_orders WHERE po_uid = ?').get(poUid) as Record<string, unknown>;
    res.json({ ok: true, purchaseOrder: { ...updated, items } });
  });

  // Review Wholesale Account Application
  app.post('/api/arba-minch-parts/admin/wholesale-accounts/:accountUid/review', requireAdmin, (req: Request, res: Response) => {
    ensureArbaMinchPartsSchema();
    const accountUid = String(req.params.accountUid || '').trim();
    const b = req.body as { action?: 'approve' | 'reject' | 'suspend'; pricingTier?: string; creditLimitEtb?: number; notes?: string };
    const status = b.action === 'approve' ? 'approved' : b.action === 'suspend' ? 'suspended' : 'rejected';
    const chg = motorExchangeDb
      .prepare(
        `UPDATE amp_wholesale_customers
         SET approval_status = ?,
             pricing_tier = COALESCE(NULLIF(?, ''), pricing_tier),
             credit_limit_etb = COALESCE(?, credit_limit_etb),
             notes = COALESCE(NULLIF(?, ''), notes),
             updated_at = datetime('now')
         WHERE account_uid = ?`,
      )
      .run(
        status,
        String(b.pricingTier || ''),
        b.creditLimitEtb !== undefined ? Math.max(0, Number(b.creditLimitEtb)) : null,
        String(b.notes || ''),
        accountUid,
      );
    if (chg.changes === 0) {
      res.status(404).json({ error: 'Wholesale account not found.' });
      return;
    }
    const account = motorExchangeDb.prepare('SELECT * FROM amp_wholesale_customers WHERE account_uid = ?').get(accountUid);
    res.json({ ok: true, account });
  });

  // Admin Verify Order Payment (Strict Verification Gate -> Marks Paid + Credits Cash Ledger)
  app.post('/api/arba-minch-parts/admin/orders/:orderNumber/verify-payment', requireAdmin, (req: Request, res: Response) => {
    ensureArbaMinchPartsSchema();
    const orderNumber = String(req.params.orderNumber || '').trim().toUpperCase();
    const b = req.body as { approve?: boolean; paymentReference?: string };
    const ord = motorExchangeDb.prepare('SELECT * FROM amp_orders WHERE UPPER(order_number) = ?').get(orderNumber) as Record<string, unknown> | undefined;
    if (!ord) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    const ref = String(b.paymentReference || ord.payment_reference || '').trim();
    if (b.approve !== false && !ref) {
      res.status(400).json({ error: 'Verified payment reference evidence is required before marking order Paid.' });
      return;
    }

    if (b.approve === false) {
      motorExchangeDb
        .prepare("UPDATE amp_orders SET payment_status = 'rejected', updated_at = datetime('now') WHERE id = ?")
        .run(ord.id);
    } else if (ord.payment_status !== 'paid') {
      motorExchangeDb.transaction(() => {
        motorExchangeDb
          .prepare("UPDATE amp_orders SET payment_status = 'paid', payment_reference = ?, updated_at = datetime('now') WHERE id = ?")
          .run(ref, ord.id);
        motorExchangeDb
          .prepare(
            `INSERT INTO amp_cash_ledger (entry_uid, entry_type, direction, amount_etb, reference_uid, description)
             VALUES (?, 'order_sale_paid', 'in', ?, ?, ?)`,
          )
          .run(makeUid('cash'), Number(ord.total_etb || 0), String(ord.order_number), `Verified payment (${ref}) for ${String(ord.order_number)}`);
      })();
    }

    const updated = motorExchangeDb.prepare('SELECT * FROM amp_orders WHERE id = ?').get(ord.id) as Record<string, unknown>;
    res.json({ ok: true, order: { ...updated, items: parseJsonSafe(updated.items_json, []) } });
  });

  // Update Order Fulfillment Status
  app.post('/api/arba-minch-parts/admin/orders/:orderNumber/fulfillment', requireAdmin, (req: Request, res: Response) => {
    ensureArbaMinchPartsSchema();
    const orderNumber = String(req.params.orderNumber || '').trim().toUpperCase();
    const nextStatus = String((req.body as { orderStatus?: string })?.orderStatus || 'processing').trim();
    const allowed = new Set(['placed', 'processing', 'shipped', 'delivered', 'cancelled', 'quotation_pending']);
    if (!allowed.has(nextStatus)) {
      res.status(400).json({ error: 'Invalid order fulfillment status.' });
      return;
    }
    const chg = motorExchangeDb
      .prepare("UPDATE amp_orders SET order_status = ?, updated_at = datetime('now') WHERE UPPER(order_number) = ?")
      .run(nextStatus, orderNumber);
    if (chg.changes === 0) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    const updated = motorExchangeDb.prepare('SELECT * FROM amp_orders WHERE UPPER(order_number) = ?').get(orderNumber) as Record<string, unknown>;
    res.json({ ok: true, order: { ...updated, items: parseJsonSafe(updated.items_json, []) } });
  });

  // Update Delivery Zone Confirmation & Freight Fee
  app.put('/api/arba-minch-parts/admin/delivery-zones/:citySlug', requireAdmin, (req: Request, res: Response) => {
    ensureArbaMinchPartsSchema();
    const citySlug = String(req.params.citySlug || '').trim().toLowerCase();
    const b = req.body as { deliveryConfirmed?: boolean; baseFeeEtb?: number; estHours?: string; routeNote?: string };
    const chg = motorExchangeDb
      .prepare(
        `UPDATE amp_delivery_zones
         SET delivery_confirmed = COALESCE(?, delivery_confirmed),
             base_fee_etb = COALESCE(?, base_fee_etb),
             est_hours = COALESCE(NULLIF(?, ''), est_hours),
             route_note = COALESCE(NULLIF(?, ''), route_note)
         WHERE city_slug = ?`,
      )
      .run(
        b.deliveryConfirmed !== undefined ? (b.deliveryConfirmed ? 1 : 0) : null,
        b.baseFeeEtb !== undefined ? Math.max(0, Number(b.baseFeeEtb)) : null,
        String(b.estHours || ''),
        String(b.routeNote || ''),
        citySlug,
      );
    if (chg.changes === 0) {
      res.status(404).json({ error: 'Delivery city zone not found.' });
      return;
    }
    const zone = motorExchangeDb.prepare('SELECT * FROM amp_delivery_zones WHERE city_slug = ?').get(citySlug);
    res.json({ ok: true, zone });
  });

  // Cash Ledger Entry (Capital Deposit or Operating Expense)
  app.post('/api/arba-minch-parts/admin/cash-entry', requireAdmin, (req: Request, res: Response) => {
    ensureArbaMinchPartsSchema();
    const b = req.body as { entryType?: 'capital_deposit' | 'operating_expense'; amountEtb?: number; description?: string };
    const amount = Number(b.amountEtb || 0);
    if (amount <= 0) {
      res.status(400).json({ error: 'Positive ETB amount is required.' });
      return;
    }
    const entryType = b.entryType === 'capital_deposit' ? 'capital_deposit' : 'operating_expense';
    const direction = entryType === 'capital_deposit' ? 'in' : 'out';
    const uid = makeUid('cash');
    motorExchangeDb
      .prepare('INSERT INTO amp_cash_ledger (entry_uid, entry_type, direction, amount_etb, reference_uid, description) VALUES (?, ?, ?, ?, ?, ?)')
      .run(uid, entryType, direction, amount, uid, String(b.description || entryType).slice(0, 260));
    const entry = motorExchangeDb.prepare('SELECT * FROM amp_cash_ledger WHERE entry_uid = ?').get(uid);
    res.status(201).json({ ok: true, entry });
  });

  // Toggle Any of the 10 AI Agents
  app.post('/api/arba-minch-parts/admin/agents/:agentKey/toggle', requireAdmin, (req: Request, res: Response) => {
    ensureArbaMinchPartsSchema();
    const agentKey = String(req.params.agentKey || '').trim();
    const enabled = Boolean((req.body as { enabled?: boolean })?.enabled);
    const chg = motorExchangeDb
      .prepare("UPDATE amp_agents SET enabled = ?, status = CASE WHEN ? = 1 THEN 'idle' ELSE 'paused' END, updated_at = datetime('now') WHERE agent_key = ?")
      .run(enabled ? 1 : 0, enabled ? 1 : 0, agentKey);
    if (chg.changes === 0) {
      res.status(404).json({ error: 'Agent key not found.' });
      return;
    }
    const agent = motorExchangeDb.prepare('SELECT * FROM amp_agents WHERE agent_key = ?').get(agentKey);
    res.json({ ok: true, agent });
  });

  // Run Any Scheduled Agent Cadence Live (15m | 1h | 6h | 24h | 7d)
  app.post('/api/arba-minch-parts/admin/agents/run-cadence', requireAdmin, async (req: Request, res: Response) => {
    const cadence = String((req.body as { cadence?: string })?.cadence || '15m_supplier_catalog') as
      | '15m_supplier_catalog'
      | '1h_quote_stock'
      | '6h_demand_analysis'
      | '24h_purchase_financial'
      | '7d_weekly_audit';
    const allowed = new Set([
      '15m_supplier_catalog',
      '1h_quote_stock',
      '6h_demand_analysis',
      '24h_purchase_financial',
      '7d_weekly_audit',
    ]);
    if (!allowed.has(cadence)) {
      res.status(400).json({ error: 'Invalid scheduler cadence specified.' });
      return;
    }
    const result = await runArbaMinchAgentCadence(cadence);
    res.json(result);
  });
}
