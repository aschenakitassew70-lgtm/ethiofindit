import crypto from 'node:crypto';
import type { Express, NextFunction, Request, RequestHandler, Response } from 'express';
import { db } from './db.ts';

export interface EarnReferralParams {
  refCode: string;
  orderId: number;
  orderNumber: string;
  buyerId?: number | null;
  buyerPhone?: string;
  buyerEmail?: string;
  items: Array<{
    productId: number;
    quantity: number;
    unitPriceEtb: number;
    sellerId?: number;
  }>;
}

interface AuthUserLike {
  id: number;
  name: string;
  email: string;
  role: 'buyer' | 'seller' | 'admin';
  phone?: string;
  seller_verified?: boolean | number;
  [key: string]: unknown;
}

interface AuthedReq extends Request {
  user?: AuthUserLike;
}

interface EarnEngineOptions {
  requireAuth?: RequestHandler;
  requireRole?: (roles: Array<'buyer' | 'seller' | 'admin'>) => RequestHandler;
  attachUser?: RequestHandler;
  getPublicBaseUrl?: (req: Request) => string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  logAudit?: (admin: any, action: string, targetType: string, targetId: string | number, details: string) => void;
  notifyUser?: (userId: number | null, title: string, message: string, type?: string) => void;
}

let earnTablesInitialized = false;

function ensureColumn(table: string, column: string, definition: string): void {
  try {
    const cols = db.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>;
    if (!cols.some((c) => c.name === column)) {
      db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition};`);
    }
  } catch {
    // ignore if table not ready yet
  }
}

export function initEarnWithFinditTables(): void {
  if (earnTablesInitialized) return;

  db.exec(`
    CREATE TABLE IF NOT EXISTS earn_promoters (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      promoter_uid TEXT NOT NULL UNIQUE,
      user_id INTEGER,
      name TEXT NOT NULL DEFAULT '',
      phone TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'active',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS earn_referral_links (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      ref_code TEXT NOT NULL UNIQUE,
      promoter_id INTEGER NOT NULL,
      product_id INTEGER NOT NULL,
      active INTEGER NOT NULL DEFAULT 1,
      clicks INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS earn_conversions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      conversion_uid TEXT NOT NULL UNIQUE,
      promoter_id INTEGER NOT NULL,
      product_id INTEGER NOT NULL,
      order_id INTEGER NOT NULL,
      order_number TEXT NOT NULL,
      sale_amount_etb REAL NOT NULL DEFAULT 0,
      agreed_commission_etb REAL NOT NULL DEFAULT 0,
      promoter_share_etb REAL NOT NULL DEFAULT 0,
      findit_share_etb REAL NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'pending_delivery',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS earn_referral_commissions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      commission_uid TEXT NOT NULL UNIQUE,
      promoter_id INTEGER,
      order_id INTEGER,
      findit_share_etb REAL NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'pending_seller_confirmation',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS earn_seller_agreements (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      agreement_uid TEXT NOT NULL UNIQUE,
      seller_id INTEGER NOT NULL,
      seller_name TEXT NOT NULL DEFAULT '',
      product_id INTEGER,
      product_title TEXT NOT NULL DEFAULT '',
      agreed_reward_etb REAL NOT NULL DEFAULT 0,
      funding_pool_etb REAL NOT NULL DEFAULT 0,
      funding_reference TEXT NOT NULL DEFAULT '',
      admin_verified INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'active',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS earn_payouts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      payout_uid TEXT NOT NULL UNIQUE,
      promoter_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      promoter_name TEXT NOT NULL DEFAULT '',
      amount_etb REAL NOT NULL DEFAULT 0,
      method TEXT NOT NULL DEFAULT 'telebirr',
      account_number TEXT NOT NULL DEFAULT '',
      account_name TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'pending_admin_approval',
      payout_reference TEXT NOT NULL DEFAULT '',
      processed_at TEXT DEFAULT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS earn_advertising_packages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      price_etb REAL NOT NULL DEFAULT 0,
      price_usd REAL NOT NULL DEFAULT 0,
      duration_days INTEGER NOT NULL DEFAULT 30,
      inventory_slots INTEGER NOT NULL DEFAULT 5,
      placement_scope TEXT NOT NULL DEFAULT '',
      active INTEGER NOT NULL DEFAULT 1,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS earn_advertising_applications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      application_uid TEXT NOT NULL UNIQUE,
      company_name TEXT NOT NULL,
      contact_name TEXT NOT NULL,
      contact_email TEXT NOT NULL,
      phone TEXT NOT NULL DEFAULT '',
      website TEXT NOT NULL DEFAULT '',
      package_slug TEXT NOT NULL DEFAULT 'growth',
      country TEXT NOT NULL DEFAULT 'Ethiopia',
      budget_note TEXT NOT NULL DEFAULT '',
      campaign_goal TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'submitted',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS earn_daily_tasks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      task_uid TEXT NOT NULL UNIQUE,
      task_date TEXT NOT NULL,
      task_type TEXT NOT NULL,
      target_type TEXT NOT NULL,
      target_id INTEGER NOT NULL DEFAULT 0,
      title TEXT NOT NULL,
      reason TEXT NOT NULL DEFAULT '',
      priority INTEGER NOT NULL DEFAULT 5,
      status TEXT NOT NULL DEFAULT 'pending',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS earn_outreach_queue (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      draft_uid TEXT NOT NULL UNIQUE,
      task_id INTEGER DEFAULT NULL,
      target_type TEXT NOT NULL,
      target_id INTEGER DEFAULT NULL,
      target_name TEXT NOT NULL,
      target_contact TEXT NOT NULL DEFAULT '',
      channel TEXT NOT NULL DEFAULT 'whatsapp',
      subject TEXT NOT NULL DEFAULT '',
      message_body TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'pending_admin_approval',
      approved_by_uid INTEGER DEFAULT NULL,
      sent_at TEXT DEFAULT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS earn_click_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT NOT NULL,
      ip_hash TEXT NOT NULL DEFAULT '',
      is_unique INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  ensureColumn('products', 'referral_reward_etb', 'REAL NOT NULL DEFAULT 0');
  ensureColumn('products', 'referral_funded_etb', 'REAL NOT NULL DEFAULT 0');
  ensureColumn('products', 'referral_enabled', 'INTEGER NOT NULL DEFAULT 0');
  ensureColumn('products', 'referral_funding_ref', "TEXT NOT NULL DEFAULT ''");

  ensureColumn('earn_referral_links', 'link_role', "TEXT NOT NULL DEFAULT 'promoter'");
  ensureColumn('earn_referral_links', 'unique_clicks', 'INTEGER NOT NULL DEFAULT 0');
  ensureColumn('earn_referral_links', 'inquiries_count', 'INTEGER NOT NULL DEFAULT 0');
  ensureColumn('earn_referral_links', 'orders_count', 'INTEGER NOT NULL DEFAULT 0');
  ensureColumn('earn_referral_links', 'verified_sales_count', 'INTEGER NOT NULL DEFAULT 0');
  ensureColumn('earn_referral_links', 'agreed_reward_etb', 'REAL NOT NULL DEFAULT 0');

  ensureColumn('earn_referral_commissions', 'link_id', 'INTEGER DEFAULT NULL');
  ensureColumn('earn_referral_commissions', 'code', "TEXT NOT NULL DEFAULT ''");
  ensureColumn('earn_referral_commissions', 'order_number', "TEXT NOT NULL DEFAULT ''");
  ensureColumn('earn_referral_commissions', 'product_id', 'INTEGER DEFAULT NULL');
  ensureColumn('earn_referral_commissions', 'product_title', "TEXT NOT NULL DEFAULT ''");
  ensureColumn('earn_referral_commissions', 'seller_id', 'INTEGER DEFAULT NULL');
  ensureColumn('earn_referral_commissions', 'promoter_name', "TEXT NOT NULL DEFAULT ''");
  ensureColumn('earn_referral_commissions', 'agreed_reward_etb', 'REAL NOT NULL DEFAULT 0');
  ensureColumn('earn_referral_commissions', 'promoter_share_etb', 'REAL NOT NULL DEFAULT 0');
  ensureColumn('earn_referral_commissions', 'seller_confirmed', 'INTEGER NOT NULL DEFAULT 0');
  ensureColumn('earn_referral_commissions', 'fraud_flagged', 'INTEGER NOT NULL DEFAULT 0');
  ensureColumn('earn_referral_commissions', 'fraud_reason', "TEXT NOT NULL DEFAULT ''");
  ensureColumn('earn_referral_commissions', 'decided_at', 'TEXT DEFAULT NULL');

  const pkgCount = (db.prepare('SELECT COUNT(*) as c FROM earn_advertising_packages').get() as { c: number }).c;
  if (pkgCount === 0) {
    const insPkg = db.prepare(
      `INSERT INTO earn_advertising_packages (slug, name, price_etb, price_usd, duration_days, inventory_slots, placement_scope, active)
       VALUES (?, ?, ?, ?, ?, ?, ?, 1)`
    );
    insPkg.run('starter', 'Category Spotlight Package', 4500, 35, 14, 10, 'Category Banner & Search Priority across Addis Ababa & Regional Cities');
    insPkg.run('growth', 'National Marketplace Growth', 12000, 95, 30, 5, 'Homepage Hero Rotation + Featured Department Card + Promoter Digest');
    insPkg.run('enterprise', 'Enterprise Sponsor Showcase', 28000, 220, 60, 2, 'Exclusive Homepage Takeover + Bilingual Campaign + Verified Partner Badge');
  }

  earnTablesInitialized = true;
}

function getOrCreatePromoter(user: AuthUserLike): { id: number; promoter_uid: string; name: string } {
  initEarnWithFinditTables();
  const existing = db
    .prepare('SELECT id, promoter_uid, name FROM earn_promoters WHERE user_id = ? LIMIT 1')
    .get(user.id) as { id: number; promoter_uid: string; name: string } | undefined;
  if (existing) return existing;

  const uid = `PRM-${user.id}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
  const info = db
    .prepare('INSERT INTO earn_promoters (promoter_uid, user_id, name, phone) VALUES (?, ?, ?, ?)')
    .run(uid, user.id, user.name || 'FINDIT Member', user.phone || '');
  return { id: Number(info.lastInsertRowid), promoter_uid: uid, name: user.name || 'FINDIT Member' };
}

function buildShareUrls(baseUrl: string, code: string, productTitle: string, rewardEtb: number) {
  const cleanBase = baseUrl.replace(/\/+$/, '');
  const shareUrl = `${cleanBase}/?ewf=${encodeURIComponent(code)}`;
  const promoterShare = Math.round(rewardEtb * 0.8);
  const text =
    promoterShare > 0
      ? `Check out "${productTitle}" on FINDIT ETHIO! ${shareUrl}`
      : `Explore "${productTitle}" on FINDIT ETHIO: ${shareUrl}`;
  const encodedText = encodeURIComponent(text);
  const encodedUrl = encodeURIComponent(shareUrl);
  return {
    shareUrl,
    whatsapp: `https://api.whatsapp.com/send?text=${encodedText}`,
    facebook: `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`,
    telegram: `https://t.me/share/url?url=${encodedUrl}&text=${encodedText}`,
  };
}

export function attributeOrderToEarnReferral(params: EarnReferralParams): void {
  try {
    initEarnWithFinditTables();
    const cleanCode = (params.refCode || '').trim().toUpperCase();
    if (!cleanCode) return;
    const link = db
      .prepare('SELECT * FROM earn_referral_links WHERE UPPER(ref_code) = ? AND active = 1 LIMIT 1')
      .get(cleanCode) as Record<string, unknown> | undefined;
    if (!link) return;

    const promoterId = Number(link.promoter_id);
    const productId = Number(link.product_id);
    const promoterRow = db.prepare('SELECT user_id, name FROM earn_promoters WHERE id = ?').get(promoterId) as
      | { user_id: number | null; name: string }
      | undefined;

    const matchedItem = params.items.find((i) => i.productId === productId);
    const saleAmount = matchedItem
      ? matchedItem.quantity * matchedItem.unitPriceEtb
      : params.items.reduce((s, i) => s + i.quantity * i.unitPriceEtb, 0);

    const product = db
      .prepare('SELECT id, title, seller_id, referral_reward_etb, referral_enabled FROM products WHERE id = ?')
      .get(productId) as
      | { id: number; title: string; seller_id: number | null; referral_reward_etb: number; referral_enabled: number }
      | undefined;

    const agreedReward = Number(product?.referral_reward_etb || link.agreed_reward_etb || 0);
    const commissionEtb = agreedReward > 0 ? agreedReward : Number((saleAmount * 0.05).toFixed(2));
    const promoterShare = Number((commissionEtb * 0.8).toFixed(2));
    const finditShare = Number((commissionEtb - promoterShare).toFixed(2));

    const isSelfRef =
      String(link.link_role || 'promoter') === 'seller' ||
      (params.buyerId && promoterRow?.user_id && Number(params.buyerId) === Number(promoterRow.user_id)) ||
      (product?.seller_id && promoterRow?.user_id && Number(product.seller_id) === Number(promoterRow.user_id));

    db.prepare(
      `INSERT INTO earn_conversions (conversion_uid, promoter_id, product_id, order_id, order_number, sale_amount_etb, agreed_commission_etb, promoter_share_etb, findit_share_etb, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending_delivery')`
    ).run(
      `ECV-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
      promoterId,
      productId,
      params.orderId,
      params.orderNumber,
      saleAmount,
      commissionEtb,
      promoterShare,
      finditShare
    );

    db.prepare(
      `INSERT INTO earn_referral_commissions
        (commission_uid, promoter_id, order_id, findit_share_etb, status, link_id, code, order_number, product_id, product_title, seller_id, promoter_name, agreed_reward_etb, promoter_share_etb, seller_confirmed, fraud_flagged, fraud_reason)
       VALUES (?, ?, ?, ?, 'pending_seller_confirmation', ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`
    ).run(
      `ECM-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
      promoterId,
      params.orderId,
      finditShare,
      Number(link.id),
      String(link.ref_code),
      params.orderNumber,
      productId,
      product?.title || `Product #${productId}`,
      product?.seller_id ?? null,
      promoterRow?.name || 'FINDIT Promoter',
      commissionEtb,
      promoterShare,
      isSelfRef ? 1 : 0,
      isSelfRef ? 'Self-referral or seller-owned tracking code detected' : ''
    );

    db.prepare('UPDATE earn_referral_links SET orders_count = COALESCE(orders_count, 0) + 1 WHERE id = ?').run(Number(link.id));
  } catch (err) {
    console.warn('attributeOrderToEarnReferral error:', err);
  }
}

export function registerEarnWithFinditRoutes(app: Express, opts?: EarnEngineOptions): void {
  initEarnWithFinditTables();

  const attachUser = opts?.attachUser || ((_req: AuthedReq, _res: Response, next: NextFunction) => next());
  const requireAuth =
    opts?.requireAuth ||
    ((req: AuthedReq, res: Response, next: NextFunction) => {
      if (!req.user) {
        res.status(401).json({ error: 'Authentication required.' });
        return;
      }
      next();
    });
  const requireRole =
    opts?.requireRole ||
    ((roles: Array<'buyer' | 'seller' | 'admin'>) => (req: AuthedReq, res: Response, next: NextFunction) => {
      if (!req.user) {
        res.status(401).json({ error: 'Authentication required.' });
        return;
      }
      if (!roles.includes(req.user.role)) {
        res.status(403).json({ error: 'Insufficient permissions.' });
        return;
      }
      next();
    });
  const getBaseUrl = opts?.getPublicBaseUrl || ((req: Request) => `${req.protocol}://${req.get('host') || 'ethiofindit.com'}`);

  // Preserved legacy overview endpoint
  app.get('/api/earn/overview', (_req, res) => {
    initEarnWithFinditTables();
    const promoters = db.prepare('SELECT * FROM earn_promoters ORDER BY id DESC LIMIT 50').all();
    const links = db.prepare('SELECT * FROM earn_referral_links ORDER BY id DESC LIMIT 50').all();
    const conversions = db.prepare('SELECT * FROM earn_conversions ORDER BY id DESC LIMIT 50').all();
    res.json({ promoters, links, conversions });
  });

  // Track referral link click (public)
  app.get('/api/earn-with-findit/track-click', (req, res) => {
    initEarnWithFinditTables();
    const code = String(req.query.code || '').trim().toUpperCase().slice(0, 32);
    if (!code) {
      res.json({ ok: true, tracked: false });
      return;
    }
    const link = db
      .prepare('SELECT id, ref_code FROM earn_referral_links WHERE UPPER(ref_code) = ? AND active = 1 LIMIT 1')
      .get(code) as { id: number; ref_code: string } | undefined;
    if (!link) {
      res.json({ ok: true, code, tracked: false });
      return;
    }

    const rawIp = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || 'unknown').split(',')[0].trim();
    const ipHash = crypto.createHash('sha256').update(`${rawIp}:${code}`).digest('hex').slice(0, 24);
    const seen = db
      .prepare("SELECT id FROM earn_click_events WHERE code = ? AND ip_hash = ? AND created_at > datetime('now', '-24 hours') LIMIT 1")
      .get(link.ref_code, ipHash);
    const isUnique = seen ? 0 : 1;

    db.prepare('INSERT INTO earn_click_events (code, ip_hash, is_unique) VALUES (?, ?, ?)').run(link.ref_code, ipHash, isUnique);
    db.prepare('UPDATE earn_referral_links SET clicks = COALESCE(clicks, 0) + 1, unique_clicks = COALESCE(unique_clicks, 0) + ? WHERE id = ?').run(
      isUnique,
      link.id
    );

    res.json({ ok: true, code: link.ref_code, tracked: true, unique: Boolean(isUnique) });
  });

  // Public Earn Catalog
  app.get('/api/earn-with-findit/catalog', attachUser, (req: AuthedReq, res: Response) => {
    initEarnWithFinditTables();
    const baseUrl = getBaseUrl(req);
    const rewardedOnly = String(req.query.rewarded || '') === '1';
    const q = String(req.query.q || '').trim().toLowerCase();

    let promoterLinkMap = new Map<number, string>();
    if (req.user) {
      const promoter = db.prepare('SELECT id FROM earn_promoters WHERE user_id = ?').get(req.user.id) as { id: number } | undefined;
      if (promoter) {
        const myLinks = db
          .prepare("SELECT product_id, ref_code FROM earn_referral_links WHERE promoter_id = ? AND COALESCE(link_role, 'promoter') = 'promoter'")
          .all(promoter.id) as Array<{ product_id: number; ref_code: string }>;
        promoterLinkMap = new Map(myLinks.map((l) => [Number(l.product_id), l.ref_code]));
      }
    }

    const where: string[] = ["p.approval_status = 'approved'"];
    const args: Array<string | number> = [];
    if (rewardedOnly) {
      where.push('COALESCE(p.referral_enabled, 0) = 1 AND COALESCE(p.referral_reward_etb, 0) > 0');
    }
    if (q) {
      where.push('(LOWER(p.title) LIKE ? OR LOWER(p.city) LIKE ? OR LOWER(p.brand) LIKE ?)');
      args.push(`%${q}%`, `%${q}%`, `%${q}%`);
    }

    const rows = db
      .prepare(
        `SELECT p.id, p.slug, p.sku, p.title, p.title_am, p.brand, p.category_slug,
                COALESCE(c.name_en, p.category_slug) AS category_name,
                p.price_etb, p.stock, p.condition, p.city, p.image_url,
                p.seller_id, p.seller_name, p.seller_verified,
                COALESCE(p.referral_reward_etb, 0) AS referral_reward_etb,
                COALESCE(p.referral_funded_etb, 0) AS referral_funded_etb,
                COALESCE(p.referral_enabled, 0) AS referral_enabled
         FROM products p
         LEFT JOIN categories c ON c.slug = p.category_slug
         WHERE ${where.join(' AND ')}
         ORDER BY COALESCE(p.referral_enabled, 0) DESC, COALESCE(p.referral_reward_etb, 0) DESC, p.id DESC
         LIMIT 60`
      )
      .all(...args) as Array<Record<string, unknown>>;

    const products = rows.map((r) => {
      const rewardEtb = Number(r.referral_reward_etb || 0);
      const promoterShareEtb = Math.round(rewardEtb * 0.8);
      const finditShareEtb = Math.max(0, Math.round(rewardEtb - promoterShareEtb));
      const userCode = promoterLinkMap.get(Number(r.id)) || null;
      const directUrl = `${baseUrl}/product/${encodeURIComponent(String(r.slug || r.id))}`;
      const shares = userCode
        ? buildShareUrls(baseUrl, userCode, String(r.title || ''), rewardEtb)
        : {
            shareUrl: directUrl,
            whatsapp: `https://api.whatsapp.com/send?text=${encodeURIComponent(`${String(r.title)} on FINDIT ETHIO: ${directUrl}`)}`,
            facebook: `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(directUrl)}`,
            telegram: `https://t.me/share/url?url=${encodeURIComponent(directUrl)}&text=${encodeURIComponent(String(r.title || ''))}`,
          };

      return {
        id: Number(r.id),
        slug: String(r.slug || ''),
        sku: String(r.sku || ''),
        title: String(r.title || ''),
        title_am: String(r.title_am || ''),
        brand: String(r.brand || ''),
        category_slug: String(r.category_slug || ''),
        category_name: String(r.category_name || ''),
        price_etb: Number(r.price_etb || 0),
        stock: Number(r.stock || 0),
        condition: String(r.condition || 'Brand New'),
        city: String(r.city || 'Addis Ababa'),
        image_url: String(r.image_url || ''),
        seller_id: r.seller_id ? Number(r.seller_id) : null,
        seller_name: String(r.seller_name || 'FINDIT Seller'),
        seller_verified: Boolean(r.seller_verified),
        claims_verified: Boolean(r.seller_verified),
        referral_reward_etb: rewardEtb,
        referral_funded_etb: Number(r.referral_funded_etb || 0),
        referral_enabled: Boolean(r.referral_enabled),
        promoter_share_etb: promoterShareEtb,
        findit_share_etb: finditShareEtb,
        user_referral_code: userCode,
        direct_share_url: shares.shareUrl,
        whatsapp_share_url: shares.whatsapp,
        facebook_share_url: shares.facebook,
        telegram_share_url: shares.telegram,
      };
    });

    const activeRewardProducts = (
      db
        .prepare("SELECT COUNT(*) as c FROM products WHERE approval_status = 'approved' AND COALESCE(referral_enabled, 0) = 1 AND COALESCE(referral_reward_etb, 0) > 0")
        .get() as { c: number }
    ).c;
    const totalPromoterLinks = (db.prepare('SELECT COUNT(*) as c FROM earn_referral_links WHERE active = 1').get() as { c: number }).c;
    const totalVerifiedSales = (
      db.prepare("SELECT COUNT(*) as c FROM earn_referral_commissions WHERE status IN ('approved_earned', 'paid')").get() as { c: number }
    ).c;

    res.json({
      products,
      stats: {
        activeRewardProducts: Number(activeRewardProducts || 0),
        totalPromoterLinks: Number(totalPromoterLinks || 0),
        totalVerifiedSales: Number(totalVerifiedSales || 0),
      },
    });
  });

  // Promoter Dashboard
  app.get('/api/earn-with-findit/my-dashboard', requireAuth, (req: AuthedReq, res: Response) => {
    initEarnWithFinditTables();
    const baseUrl = getBaseUrl(req);
    const promoter = getOrCreatePromoter(req.user!);

    const rawLinks = db
      .prepare(
        `SELECT l.*, p.title AS product_title, p.price_etb, p.city, COALESCE(p.referral_reward_etb, 0) AS product_reward_etb
         FROM earn_referral_links l
         LEFT JOIN products p ON p.id = l.product_id
         WHERE l.promoter_id = ?
         ORDER BY l.id DESC`
      )
      .all(promoter.id) as Array<Record<string, unknown>>;

    const links = rawLinks.map((l) => {
      const code = String(l.ref_code);
      const rewardEtb = Number(l.product_reward_etb || l.agreed_reward_etb || 0);
      const share = buildShareUrls(baseUrl, code, String(l.product_title || 'FINDIT Product'), rewardEtb);
      return {
        id: Number(l.id),
        code,
        product_id: Number(l.product_id),
        product_title: String(l.product_title || `Product #${l.product_id}`),
        price_etb: Number(l.price_etb || 0),
        city: String(l.city || 'Addis Ababa'),
        reward_etb: rewardEtb,
        active_reward_etb: rewardEtb,
        promoter_share_etb: Math.round(rewardEtb * 0.8),
        findit_share_etb: Math.max(0, Math.round(rewardEtb - Math.round(rewardEtb * 0.8))),
        clicks_count: Number(l.clicks || 0),
        unique_clicks_count: Number(l.unique_clicks || 0),
        inquiries_count: Number(l.inquiries_count || 0),
        orders_count: Number(l.orders_count || 0),
        verified_sales_count: Number(l.verified_sales_count || 0),
        shareUrl: share.shareUrl,
        whatsapp: share.whatsapp,
        facebook: share.facebook,
        telegram: share.telegram,
      };
    });

    const commissions = db
      .prepare('SELECT * FROM earn_referral_commissions WHERE promoter_id = ? ORDER BY id DESC LIMIT 100')
      .all(promoter.id) as Array<Record<string, unknown>>;

    const payouts = db
      .prepare('SELECT * FROM earn_payouts WHERE promoter_id = ? ORDER BY id DESC LIMIT 50')
      .all(promoter.id) as Array<Record<string, unknown>>;

    const pendingEtb = commissions
      .filter((c) => ['pending_seller_confirmation', 'pending_admin_approval'].includes(String(c.status)))
      .reduce((s, c) => s + Number(c.promoter_share_etb || 0), 0);
    const confirmedEtb = commissions
      .filter((c) => ['approved_earned', 'paid'].includes(String(c.status)))
      .reduce((s, c) => s + Number(c.promoter_share_etb || 0), 0);
    const reservedOrPaidPayoutsEtb = payouts
      .filter((p) => String(p.status) !== 'rejected')
      .reduce((s, p) => s + Number(p.amount_etb || 0), 0);

    res.json({
      summary: {
        totalClicks: links.reduce((s, l) => s + l.clicks_count, 0),
        totalInquiries: links.reduce((s, l) => s + l.inquiries_count, 0),
        pendingEtb: Math.round(pendingEtb),
        confirmedEtb: Math.round(confirmedEtb),
        reservedOrPaidPayoutsEtb: Math.round(reservedOrPaidPayoutsEtb),
        availableToWithdrawEtb: Math.max(0, Math.round(confirmedEtb - reservedOrPaidPayoutsEtb)),
      },
      links,
      inquiries: [],
      commissions,
      payouts,
    });
  });

  // Create referral or seller tracking link
  app.post('/api/earn-with-findit/links', requireAuth, (req: AuthedReq, res: Response) => {
    initEarnWithFinditTables();
    const { productId, mode } = req.body as { productId?: number; mode?: 'promoter' | 'seller' };
    const cleanProdId = Number(productId);
    if (!cleanProdId || !Number.isFinite(cleanProdId)) {
      res.status(400).json({ error: 'Valid productId is required.' });
      return;
    }

    const product = db
      .prepare('SELECT id, title, price_etb, city, seller_id, COALESCE(referral_reward_etb, 0) AS referral_reward_etb FROM products WHERE id = ?')
      .get(cleanProdId) as
      | { id: number; title: string; price_etb: number; city: string; seller_id: number | null; referral_reward_etb: number }
      | undefined;
    if (!product) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }

    const linkRole = mode === 'seller' ? 'seller' : 'promoter';
    if (linkRole === 'seller' && req.user!.role !== 'admin' && Number(product.seller_id) !== req.user!.id) {
      res.status(403).json({ error: 'You can only create seller tracking links for your own listings.' });
      return;
    }

    const promoter = getOrCreatePromoter(req.user!);
    let existing = db
      .prepare('SELECT * FROM earn_referral_links WHERE promoter_id = ? AND product_id = ? AND COALESCE(link_role, ?) = ? LIMIT 1')
      .get(promoter.id, cleanProdId, 'promoter', linkRole) as Record<string, unknown> | undefined;

    if (!existing) {
      const prefix = linkRole === 'seller' ? 'SLR' : 'EWF';
      const code = `${prefix}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
      const info = db
        .prepare(
          `INSERT INTO earn_referral_links (ref_code, promoter_id, product_id, active, clicks, link_role, agreed_reward_etb)
           VALUES (?, ?, ?, 1, 0, ?, ?)`
        )
        .run(code, promoter.id, cleanProdId, linkRole, Number(product.referral_reward_etb || 0));
      existing = db.prepare('SELECT * FROM earn_referral_links WHERE id = ?').get(info.lastInsertRowid) as Record<string, unknown>;
    }

    const code = String(existing.ref_code);
    const rewardEtb = Number(product.referral_reward_etb || existing.agreed_reward_etb || 0);
    const share = buildShareUrls(getBaseUrl(req), code, product.title, rewardEtb);

    res.status(201).json({
      link: {
        id: Number(existing.id),
        code,
        product_id: product.id,
        product_title: product.title,
        price_etb: Number(product.price_etb || 0),
        city: product.city,
        reward_etb: rewardEtb,
        active_reward_etb: rewardEtb,
        promoter_share_etb: Math.round(rewardEtb * 0.8),
        findit_share_etb: Math.max(0, Math.round(rewardEtb - Math.round(rewardEtb * 0.8))),
        clicks_count: Number(existing.clicks || 0),
        unique_clicks_count: Number(existing.unique_clicks || 0),
        inquiries_count: Number(existing.inquiries_count || 0),
        orders_count: Number(existing.orders_count || 0),
        verified_sales_count: Number(existing.verified_sales_count || 0),
      },
      shareUrl: share.shareUrl,
      whatsapp: share.whatsapp,
      facebook: share.facebook,
      telegram: share.telegram,
    });
  });

  // Promoter withdrawal request
  app.post('/api/earn-with-findit/withdraw', requireAuth, (req: AuthedReq, res: Response) => {
    initEarnWithFinditTables();
    const { amountEtb, method, accountNumber, accountName } = req.body as {
      amountEtb?: number;
      method?: string;
      accountNumber?: string;
      accountName?: string;
    };
    const amt = Math.round(Number(amountEtb || 0));
    const cleanMethod = method === 'cbe' ? 'cbe' : 'telebirr';
    const cleanAcc = String(accountNumber || '').trim();
    const cleanName = String(accountName || '').trim();

    if (!Number.isFinite(amt) || amt < 50) {
      res.status(400).json({ error: 'Minimum withdrawal amount is 50 ETB.' });
      return;
    }
    if (!cleanAcc || !cleanName) {
      res.status(400).json({ error: 'Account number and registered account holder name are required.' });
      return;
    }

    const promoter = getOrCreatePromoter(req.user!);
    const confirmedRow = db
      .prepare("SELECT COALESCE(SUM(promoter_share_etb), 0) as s FROM earn_referral_commissions WHERE promoter_id = ? AND status IN ('approved_earned', 'paid')")
      .get(promoter.id) as { s: number };
    const reservedRow = db
      .prepare("SELECT COALESCE(SUM(amount_etb), 0) as s FROM earn_payouts WHERE promoter_id = ? AND status != 'rejected'")
      .get(promoter.id) as { s: number };
    const available = Math.max(0, Math.round(Number(confirmedRow.s || 0) - Number(reservedRow.s || 0)));

    if (amt > available) {
      res.status(400).json({ error: `Requested amount exceeds withdrawable balance (${available.toLocaleString()} ETB).` });
      return;
    }

    const payoutUid = `PAY-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const info = db
      .prepare(
        `INSERT INTO earn_payouts (payout_uid, promoter_id, user_id, promoter_name, amount_etb, method, account_number, account_name, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending_admin_approval')`
      )
      .run(payoutUid, promoter.id, req.user!.id, req.user!.name, amt, cleanMethod, cleanAcc, cleanName);

    const payout = db.prepare('SELECT * FROM earn_payouts WHERE id = ?').get(info.lastInsertRowid);
    res.status(201).json({ ok: true, payout });
  });

  // Seller referred orders
  app.get('/api/earn-with-findit/seller/orders', requireRole(['seller', 'admin']), (req: AuthedReq, res: Response) => {
    initEarnWithFinditTables();
    const commissions =
      req.user!.role === 'admin'
        ? db.prepare('SELECT * FROM earn_referral_commissions ORDER BY id DESC LIMIT 100').all()
        : db.prepare('SELECT * FROM earn_referral_commissions WHERE seller_id = ? ORDER BY id DESC LIMIT 100').all(req.user!.id);
    res.json({ commissions });
  });

  // Seller commission agreements
  app.get('/api/earn-with-findit/seller/agreements', requireRole(['seller', 'admin']), (req: AuthedReq, res: Response) => {
    initEarnWithFinditTables();
    const agreements =
      req.user!.role === 'admin'
        ? db.prepare('SELECT * FROM earn_seller_agreements ORDER BY id DESC LIMIT 100').all()
        : db.prepare('SELECT * FROM earn_seller_agreements WHERE seller_id = ? ORDER BY id DESC LIMIT 100').all(req.user!.id);
    res.json({ agreements });
  });

  // Seller set referral reward & commission agreement
  app.post('/api/earn-with-findit/seller/set-reward', requireRole(['seller', 'admin']), (req: AuthedReq, res: Response) => {
    initEarnWithFinditTables();
    const { productId, rewardEtb, fundedEtb, fundingRef, enabled } = req.body as {
      productId?: number;
      rewardEtb?: number;
      fundedEtb?: number;
      fundingRef?: string;
      enabled?: boolean;
    };
    const pid = Number(productId);
    const reward = Math.round(Number(rewardEtb || 0));
    const funded = Math.round(Number(fundedEtb || 0));
    const ref = String(fundingRef || '').trim();

    if (!pid || reward < 50 || funded < reward || !ref) {
      res.status(400).json({ error: 'Valid productId, reward (>= 50 ETB), funded pool (>= reward), and payment reference are required.' });
      return;
    }

    const product = db.prepare('SELECT id, title, seller_id FROM products WHERE id = ?').get(pid) as
      | { id: number; title: string; seller_id: number | null }
      | undefined;
    if (!product) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }
    if (req.user!.role !== 'admin' && Number(product.seller_id) !== req.user!.id) {
      res.status(403).json({ error: 'You can only configure rewards on your own listings.' });
      return;
    }

    const adminVerified = req.user!.role === 'admin' ? 1 : 0;
    db.prepare(
      `UPDATE products
       SET referral_reward_etb = ?, referral_funded_etb = ?, referral_enabled = ?, referral_funding_ref = ?
       WHERE id = ?`
    ).run(reward, funded, enabled === false ? 0 : 1, ref, pid);

    const agreementUid = `AGR-${pid}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
    const info = db
      .prepare(
        `INSERT INTO earn_seller_agreements
          (agreement_uid, seller_id, seller_name, product_id, product_title, agreed_reward_etb, funding_pool_etb, funding_reference, admin_verified, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'active')`
      )
      .run(agreementUid, req.user!.id, req.user!.name, pid, product.title, reward, funded, ref, adminVerified);

    const agreement = db.prepare('SELECT * FROM earn_seller_agreements WHERE id = ?').get(info.lastInsertRowid);
    const promoterShare = Math.round(reward * 0.8);
    res.status(201).json({
      ok: true,
      agreement,
      promoter_share_etb: promoterShare,
      findit_share_etb: Math.max(0, reward - promoterShare),
    });
  });

  // Seller confirm delivery on referred sale
  app.post('/api/earn-with-findit/seller/confirm-sale/:id', requireRole(['seller', 'admin']), (req: AuthedReq, res: Response) => {
    initEarnWithFinditTables();
    const id = Number(req.params.id);
    const row = db.prepare('SELECT * FROM earn_referral_commissions WHERE id = ?').get(id) as Record<string, unknown> | undefined;
    if (!row) {
      res.status(404).json({ error: 'Commission record not found.' });
      return;
    }
    if (req.user!.role !== 'admin' && Number(row.seller_id) !== req.user!.id) {
      res.status(403).json({ error: 'Not authorized to confirm this referred sale.' });
      return;
    }
    db.prepare("UPDATE earn_referral_commissions SET seller_confirmed = 1, status = 'pending_admin_approval' WHERE id = ?").run(id);
    const updated = db.prepare('SELECT * FROM earn_referral_commissions WHERE id = ?').get(id);
    res.json({ ok: true, commission: updated });
  });

  // Public advertising packages
  app.get('/api/earn-with-findit/advertising/packages', (_req, res) => {
    initEarnWithFinditTables();
    const packages = db.prepare('SELECT * FROM earn_advertising_packages ORDER BY price_etb ASC').all();
    res.json({ packages });
  });

  // Submit business advertising application (public)
  app.post('/api/earn-with-findit/advertising/apply', (req, res) => {
    initEarnWithFinditTables();
    const { companyName, contactName, contactEmail, phone, website, packageSlug, country, budgetNote, campaignGoal } = req.body as Record<
      string,
      string | undefined
    >;
    if (!companyName?.trim() || !contactName?.trim() || !contactEmail?.trim()) {
      res.status(400).json({ error: 'Company name, contact name, and email are required.' });
      return;
    }
    const uid = `ADV-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const info = db
      .prepare(
        `INSERT INTO earn_advertising_applications
          (application_uid, company_name, contact_name, contact_email, phone, website, package_slug, country, budget_note, campaign_goal, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'submitted')`
      )
      .run(
        uid,
        companyName.trim().slice(0, 140),
        contactName.trim().slice(0, 120),
        contactEmail.trim().slice(0, 160),
        String(phone || '').trim().slice(0, 64),
        String(website || '').trim().slice(0, 200),
        String(packageSlug || 'growth').trim().slice(0, 64),
        String(country || 'Ethiopia').trim().slice(0, 80),
        String(budgetNote || '').trim().slice(0, 200),
        String(campaignGoal || '').trim().slice(0, 1000)
      );
    res.status(201).json({ ok: true, applicationId: Number(info.lastInsertRowid), applicationUid: uid });
  });

  // Admin advertising management
  app.get('/api/earn-with-findit/admin/advertising', requireRole(['admin']), (_req, res) => {
    initEarnWithFinditTables();
    const packages = db.prepare('SELECT * FROM earn_advertising_packages ORDER BY price_etb ASC').all();
    const applications = db.prepare('SELECT * FROM earn_advertising_applications ORDER BY id DESC LIMIT 100').all();
    res.json({ packages, applications });
  });

  app.patch('/api/earn-with-findit/admin/advertising/packages/:slug', requireRole(['admin']), (req: AuthedReq, res: Response) => {
    initEarnWithFinditTables();
    const slug = String(req.params.slug || '').trim();
    const existing = db.prepare('SELECT * FROM earn_advertising_packages WHERE slug = ?').get(slug);
    if (!existing) {
      res.status(404).json({ error: 'Package not found.' });
      return;
    }
    const { name, price_etb, price_usd, duration_days, inventory_slots, placement_scope, active } = req.body as Record<string, unknown>;
    db.prepare(
      `UPDATE earn_advertising_packages
       SET name = ?, price_etb = ?, price_usd = ?, duration_days = ?, inventory_slots = ?, placement_scope = ?, active = ?, updated_at = datetime('now')
       WHERE slug = ?`
    ).run(
      String(name || '').trim() || slug,
      Math.max(0, Number(price_etb || 0)),
      Math.max(0, Number(price_usd || 0)),
      Math.max(1, Number(duration_days || 30)),
      Math.max(1, Number(inventory_slots || 1)),
      String(placement_scope || ''),
      active === false ? 0 : 1,
      slug
    );
    const updated = db.prepare('SELECT * FROM earn_advertising_packages WHERE slug = ?').get(slug);
    res.json({ ok: true, package: updated });
  });

  // Admin Earn Dashboard
  app.get('/api/earn-with-findit/admin/dashboard', requireRole(['admin']), (_req, res) => {
    initEarnWithFinditTables();
    const commissions = db.prepare('SELECT * FROM earn_referral_commissions ORDER BY id DESC LIMIT 100').all() as Array<Record<string, unknown>>;
    const payoutRequests = db.prepare('SELECT * FROM earn_payouts ORDER BY id DESC LIMIT 100').all() as Array<Record<string, unknown>>;
    const agreements = db.prepare('SELECT * FROM earn_seller_agreements ORDER BY id DESC LIMIT 100').all() as Array<Record<string, unknown>>;

    const linkAgg = db
      .prepare(
        `SELECT COALESCE(SUM(clicks), 0) AS clicks,
                COALESCE(SUM(unique_clicks), 0) AS unique_clicks,
                COALESCE(SUM(inquiries_count), 0) AS inquiries,
                COALESCE(SUM(orders_count), 0) AS orders
         FROM earn_referral_links`
      )
      .get() as { clicks: number; unique_clicks: number; inquiries: number; orders: number };

    const pendingCommissionsEtb = commissions
      .filter((c) => ['pending_seller_confirmation', 'pending_admin_approval'].includes(String(c.status)))
      .reduce((s, c) => s + Number(c.agreed_reward_etb || 0), 0);
    const paidCommissionsEtb = payoutRequests
      .filter((p) => String(p.status) === 'paid')
      .reduce((s, p) => s + Number(p.amount_etb || 0), 0);
    const approvedRows = commissions.filter((c) => ['approved_earned', 'paid'].includes(String(c.status)));
    const promoterCommissionsPayableEtb = approvedRows.reduce((s, c) => s + Number(c.promoter_share_etb || 0), 0);
    const finditCommissionEarnedEtb = approvedRows.reduce((s, c) => s + Number(c.findit_share_etb || 0), 0);

    const fraudEvents = commissions
      .filter((c) => Boolean(c.fraud_flagged))
      .map((c) => ({
        id: Number(c.id),
        alert_type: 'self_or_fraud_flag',
        code: String(c.code || ''),
        ref_uid: String(c.commission_uid || ''),
        reason: String(c.fraud_reason || 'Flagged for manual review'),
      }));

    const totalClicks = Number(linkAgg.clicks || 0);
    const uniqueClicks = Number(linkAgg.unique_clicks || 0);
    const inquiries = Number(linkAgg.inquiries || 0);
    const approvedCount = approvedRows.length;

    res.json({
      kpis: {
        actualTotalRevenueEtb: Math.round(finditCommissionEarnedEtb),
        pendingCommissionsEtb: Math.round(pendingCommissionsEtb),
        paidCommissionsEtb: Math.round(paidCommissionsEtb),
        telebirrCbePaidOutEtb: Math.round(paidCommissionsEtb),
        promoterCommissionsPayableEtb: Math.round(promoterCommissionsPayableEtb),
        finditCommissionEarnedEtb: Math.round(finditCommissionEarnedEtb),
        totalReferralClicks: totalClicks,
        uniqueReferralClicks: uniqueClicks,
        clickToInquiryRatePct: totalClicks > 0 ? Number(((inquiries / totalClicks) * 100).toFixed(1)) : 0,
        clickToSaleConversionRatePct: totalClicks > 0 ? Number(((approvedCount / totalClicks) * 100).toFixed(1)) : 0,
        inquiryToSaleConversionRatePct: inquiries > 0 ? Number(((approvedCount / inquiries) * 100).toFixed(1)) : 0,
        fraudAlertsCount: fraudEvents.length,
      },
      commissions,
      payoutRequests,
      agreements,
      fraudEvents,
    });
  });

  // Verify or pause seller commission agreement
  app.post('/api/earn-with-findit/admin/agreements/:id/verify', requireRole(['admin']), (req: AuthedReq, res: Response) => {
    initEarnWithFinditTables();
    const id = Number(req.params.id);
    const agr = db.prepare('SELECT * FROM earn_seller_agreements WHERE id = ?').get(id) as Record<string, unknown> | undefined;
    if (!agr) {
      res.status(404).json({ error: 'Agreement not found.' });
      return;
    }
    const status = req.body?.status === 'paused' ? 'paused' : 'active';
    const verified = status === 'active' ? 1 : 0;
    db.prepare('UPDATE earn_seller_agreements SET admin_verified = ?, status = ? WHERE id = ?').run(verified, status, id);
    if (agr.product_id) {
      db.prepare('UPDATE products SET referral_enabled = ? WHERE id = ?').run(verified, Number(agr.product_id));
    }
    opts?.logAudit?.(req.user!, 'earn_agreement_verify', 'earn_seller_agreements', id, `Status=${status}`);
    res.json({ ok: true });
  });

  // Admin Daily Tasks
  app.get('/api/earn-with-findit/admin/daily-tasks', requireRole(['admin']), (_req, res) => {
    initEarnWithFinditTables();
    const tasks = db.prepare('SELECT * FROM earn_daily_tasks ORDER BY priority DESC, id DESC LIMIT 60').all();
    res.json({ tasks });
  });

  app.post('/api/earn-with-findit/admin/daily-tasks/generate', requireRole(['admin']), (_req, res) => {
    initEarnWithFinditTables();
    const today = new Date().toISOString().slice(0, 10);
    let newlyAdded = 0;

    const topProducts = db
      .prepare(
        `SELECT id, title, seller_name, price_etb, COALESCE(referral_enabled, 0) AS referral_enabled
         FROM products
         WHERE approval_status = 'approved'
         ORDER BY COALESCE(referral_enabled, 0) ASC, views DESC, id DESC
         LIMIT 6`
      )
      .all() as Array<{ id: number; title: string; seller_name: string; price_etb: number; referral_enabled: number }>;

    const ins = db.prepare(
      `INSERT INTO earn_daily_tasks (task_uid, task_date, task_type, target_type, target_id, title, reason, priority, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending')`
    );

    for (const p of topProducts) {
      const exists = db
        .prepare("SELECT id FROM earn_daily_tasks WHERE task_date = ? AND target_type = 'product' AND target_id = ? LIMIT 1")
        .get(today, p.id);
      if (exists) continue;
      const tUid = `DTK-${today.replace(/-/g, '')}-${p.id}`;
      const taskType = p.referral_enabled ? 'promote_product' : 'seller_outreach';
      const title = p.referral_enabled ? `Boost Referral Product: ${p.title}` : `Invite ${p.seller_name || 'Seller'} to Fund Referral Reward on ${p.title}`;
      const reason = p.referral_enabled
        ? `Active 80/20 reward listing (${Math.round(p.price_etb).toLocaleString()} ETB) ready for promoter campaigns.`
        : `High-visibility catalog listing (${Math.round(p.price_etb).toLocaleString()} ETB) has no ETB referral reward pool yet.`;
      ins.run(tUid, today, taskType, 'product', p.id, title.slice(0, 200), reason, p.referral_enabled ? 8 : 7);
      newlyAdded += 1;
    }

    const tasks = db.prepare('SELECT * FROM earn_daily_tasks ORDER BY priority DESC, id DESC LIMIT 60').all();
    res.json({ ok: true, newlyAdded, tasks });
  });

  app.patch('/api/earn-with-findit/admin/daily-tasks/:id', requireRole(['admin']), (req, res) => {
    initEarnWithFinditTables();
    const id = Number(req.params.id);
    const status = String(req.body?.status || '').trim();
    if (!['pending', 'in_progress', 'completed', 'skipped'].includes(status)) {
      res.status(400).json({ error: 'Invalid status value.' });
      return;
    }
    db.prepare('UPDATE earn_daily_tasks SET status = ? WHERE id = ?').run(status, id);
    const task = db.prepare('SELECT * FROM earn_daily_tasks WHERE id = ?').get(id);
    if (!task) {
      res.status(404).json({ error: 'Task not found.' });
      return;
    }
    res.json({ ok: true, task });
  });

  // Admin Outreach Queue
  app.get('/api/earn-with-findit/admin/outreach-queue', requireRole(['admin']), (_req, res) => {
    initEarnWithFinditTables();
    const drafts = db.prepare('SELECT * FROM earn_outreach_queue ORDER BY id DESC LIMIT 60').all();
    res.json({ drafts });
  });

  app.post('/api/earn-with-findit/admin/outreach-queue/draft', requireRole(['admin']), (req, res) => {
    initEarnWithFinditTables();
    const { taskId, targetType, targetId, targetName, targetContact, channel, customNote } = req.body as Record<string, unknown>;
    const cleanName = String(targetName || '').trim();
    if (!cleanName || cleanName.length < 2) {
      res.status(400).json({ error: 'Target name is required.' });
      return;
    }
    const cleanType = ['seller', 'business_advertiser', 'promoter'].includes(String(targetType)) ? String(targetType) : 'seller';
    const cleanChannel = ['whatsapp', 'email', 'telegram'].includes(String(channel)) ? String(channel) : 'whatsapp';
    const uid = `OUT-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const subject =
      cleanType === 'business_advertiser'
        ? `FINDIT ETHIO Sponsorship & Campaign Proposal — ${cleanName}`
        : cleanType === 'promoter'
          ? `Earn 80% Commissions Sharing Verified Ethiopian Products`
          : `Activate Verified Sales & Referral Promotion on FINDIT ETHIO — ${cleanName}`;
    const body =
      cleanType === 'business_advertiser'
        ? `Selam ${cleanName}, thank you for applying to advertise on FINDIT ETHIO.${customNote ? ` (${String(customNote)})` : ''} Reply to finalize your invoice and launch your placement.`
        : cleanType === 'promoter'
          ? `Selam ${cleanName}, join FINDIT ETHIO's Share & Earn program and earn 80% of every funded ETB referral reward on verified deliveries.`
          : `Selam ${cleanName}, your listing is live on FINDIT ETHIO. Fund a verified ETB referral reward so active Ethiopian promoters can bring buyers directly to you.${customNote ? ` Note: ${String(customNote)}` : ''}`;

    const info = db
      .prepare(
        `INSERT INTO earn_outreach_queue
          (draft_uid, task_id, target_type, target_id, target_name, target_contact, channel, subject, message_body, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending_admin_approval')`
      )
      .run(
        uid,
        taskId ? Number(taskId) : null,
        cleanType,
        targetId ? Number(targetId) : null,
        cleanName.slice(0, 160),
        String(targetContact || '').trim().slice(0, 160),
        cleanChannel,
        subject.slice(0, 200),
        body.slice(0, 4000)
      );

    const draft = db.prepare('SELECT * FROM earn_outreach_queue WHERE id = ?').get(info.lastInsertRowid);
    res.status(201).json({ ok: true, draft });
  });

  app.post('/api/earn-with-findit/admin/outreach-queue/:id/approve', requireRole(['admin']), (req: AuthedReq, res: Response) => {
    initEarnWithFinditTables();
    const id = Number(req.params.id);
    const existing = db.prepare('SELECT * FROM earn_outreach_queue WHERE id = ?').get(id) as Record<string, unknown> | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Outreach draft not found.' });
      return;
    }
    const decision = req.body?.decision === 'reject' ? 'reject' : 'approve';
    const nextStatus = decision === 'approve' ? 'approved_ready' : 'rejected';
    const subject = req.body?.subject ? String(req.body.subject).slice(0, 200) : String(existing.subject);
    const body = req.body?.messageBody ? String(req.body.messageBody).slice(0, 4000) : String(existing.message_body);
    const contact = req.body?.targetContact !== undefined ? String(req.body.targetContact).slice(0, 160) : String(existing.target_contact || '');

    db.prepare(
      `UPDATE earn_outreach_queue
       SET subject = ?, message_body = ?, target_contact = ?, status = ?, approved_by_uid = ?
       WHERE id = ?`
    ).run(subject, body, contact, nextStatus, req.user!.id, id);

    const draft = db.prepare('SELECT * FROM earn_outreach_queue WHERE id = ?').get(id);
    res.json({ ok: true, draft });
  });

  app.post('/api/earn-with-findit/admin/outreach-queue/:id/mark-sent', requireRole(['admin']), (req, res) => {
    initEarnWithFinditTables();
    const id = Number(req.params.id);
    const existing = db.prepare('SELECT * FROM earn_outreach_queue WHERE id = ?').get(id) as Record<string, unknown> | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Outreach draft not found.' });
      return;
    }
    if (String(existing.status) !== 'approved_ready') {
      res.status(400).json({ error: 'Outreach must be approved by an Administrator before marking sent.' });
      return;
    }
    db.prepare("UPDATE earn_outreach_queue SET status = 'sent_logged', sent_at = datetime('now') WHERE id = ?").run(id);
    const draft = db.prepare('SELECT * FROM earn_outreach_queue WHERE id = ?').get(id);
    res.json({ ok: true, draft });
  });

  // Admin Commission Decision (80/20 split)
  app.post('/api/earn-with-findit/admin/commissions/:id/decide', requireRole(['admin']), (req: AuthedReq, res: Response) => {
    initEarnWithFinditTables();
    const id = Number(req.params.id);
    const row = db.prepare('SELECT * FROM earn_referral_commissions WHERE id = ?').get(id) as Record<string, unknown> | undefined;
    if (!row) {
      res.status(404).json({ error: 'Commission record not found.' });
      return;
    }
    const decision = req.body?.decision === 'reject' ? 'reject' : 'approve';
    const overrideFraud = Boolean(req.body?.overrideFraud);
    if (decision === 'approve' && Boolean(row.fraud_flagged) && !overrideFraud) {
      res.status(400).json({ error: 'Fraud alert active; set overrideFraud=true to approve.' });
      return;
    }
    const nextStatus = decision === 'approve' ? 'approved_earned' : 'rejected';
    db.prepare("UPDATE earn_referral_commissions SET status = ?, decided_at = datetime('now') WHERE id = ?").run(nextStatus, id);
    if (decision === 'approve' && row.link_id) {
      db.prepare('UPDATE earn_referral_links SET verified_sales_count = COALESCE(verified_sales_count, 0) + 1 WHERE id = ?').run(Number(row.link_id));
    }
    opts?.logAudit?.(req.user!, 'earn_commission_decision', 'earn_referral_commissions', id, `Decision=${decision}`);
    res.json({
      ok: true,
      promoterShareEtb: Number(row.promoter_share_etb || 0),
      finditShareEtb: Number(row.findit_share_etb || 0),
    });
  });

  // Admin Payout Decision
  app.post('/api/earn-with-findit/admin/payouts/:id/decide', requireRole(['admin']), (req: AuthedReq, res: Response) => {
    initEarnWithFinditTables();
    const id = Number(req.params.id);
    const row = db.prepare('SELECT * FROM earn_payouts WHERE id = ?').get(id) as Record<string, unknown> | undefined;
    if (!row) {
      res.status(404).json({ error: 'Payout request not found.' });
      return;
    }
    const decision = req.body?.decision === 'rejected' ? 'rejected' : 'paid';
    const ref = String(req.body?.payoutReference || '').trim().slice(0, 120);
    db.prepare("UPDATE earn_payouts SET status = ?, payout_reference = ?, processed_at = datetime('now') WHERE id = ?").run(decision, ref, id);
    opts?.notifyUser?.(
      Number(row.user_id),
      decision === 'paid' ? 'Telebirr / CBE Payout Sent' : 'Payout Request Declined',
      decision === 'paid'
        ? `Your payout ${String(row.payout_uid)} (${Number(row.amount_etb).toLocaleString()} ETB) has been marked Paid${ref ? ` (Ref: ${ref})` : ''}.`
        : `Your payout request ${String(row.payout_uid)} was declined.`,
      'earn_payout'
    );
    const payout = db.prepare('SELECT * FROM earn_payouts WHERE id = ?').get(id);
    res.json({ ok: true, payout });
  });
}
