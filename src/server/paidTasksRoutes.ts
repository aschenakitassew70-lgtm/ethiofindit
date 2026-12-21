import type { Express, Request, RequestHandler, Response } from 'express';
import { db } from './db.ts';
import {
  ensurePaidTasksSchema,
  getPaidTaskSetting,
  getPaidTasksPublicOverview,
  makeTaskUid,
  setPaidTaskSetting,
} from './paidTasksEngine.ts';

function sanitizeUrl(raw: unknown): string {
  const s = String(raw || '').trim();
  if (!s) return '';
  if (s.startsWith('https://') || s.startsWith('http://')) {
    return s.slice(0, 320);
  }
  return '';
}

export function registerPaidTasksRoutes(
  app: Express,
  deps: {
    attachUser: RequestHandler;
    requireRole: (roles: Array<'buyer' | 'seller' | 'admin'>) => RequestHandler;
  },
): void {
  ensurePaidTasksSchema();
  const requireAdmin = deps.requireRole(['admin']);

  // 1. Public Overview (Zero PII)
  app.get('/api/paid-tasks/overview', (_req: Request, res: Response) => {
    res.json(getPaidTasksPublicOverview());
  });

  // 2. Real Traffic Click Counters
  app.post('/api/paid-tasks/platforms/:slug/click', (req: Request, res: Response) => {
    const slug = String(req.params.slug || '').trim();
    const chg = db
      .prepare('UPDATE paid_task_platforms SET clicks = clicks + 1 WHERE slug = ?')
      .run(slug);
    if (chg.changes === 0) {
      res.status(404).json({ error: 'Platform not found.' });
      return;
    }
    const row = db.prepare('SELECT clicks FROM paid_task_platforms WHERE slug = ?').get(slug) as { clicks: number };
    res.json({ ok: true, clicks: row.clicks });
  });

  app.post('/api/paid-tasks/tasks/:uid/click', (req: Request, res: Response) => {
    const uid = String(req.params.uid || '').trim();
    const chg = db.prepare('UPDATE paid_tasks SET clicks = clicks + 1 WHERE task_uid = ?').run(uid);
    if (chg.changes === 0) {
      res.status(404).json({ error: 'Task not found.' });
      return;
    }
    const row = db.prepare('SELECT clicks FROM paid_tasks WHERE task_uid = ?').get(uid) as { clicks: number };
    res.json({ ok: true, clicks: row.clicks });
  });

  // 3. Public: Upload a Paid Task (Starts pending owner approval; transparent small commission)
  app.post('/api/paid-tasks/tasks', (req: Request, res: Response) => {
    ensurePaidTasksSchema();
    const b = req.body as Record<string, unknown>;
    const title = String(b.title || '').trim().slice(0, 140);
    const description = String(b.description || '').trim().slice(0, 900);
    const posterName = String(b.posterName || '').trim().slice(0, 100);
    const posterContact = String(b.posterContact || '').trim().slice(0, 120);
    const workerBudget = Number(b.workerBudgetEtb || 0);

    if (title.length < 4 || description.length < 10 || posterName.length < 2 || posterContact.length < 5) {
      res.status(400).json({ error: 'Title, description, your name, and valid contact (phone/email) are required.' });
      return;
    }
    if (!Number.isFinite(workerBudget) || workerBudget < 50) {
      res.status(400).json({ error: 'Task pay budget must be at least 50 ETB.' });
      return;
    }

    const allowedCats = ['design', 'translation', 'delivery', 'data-entry', 'marketing', 'tech', 'micro-tasks', 'other'];
    const category = allowedCats.includes(String(b.category)) ? String(b.category) : 'micro-tasks';
    const location = String(b.location || 'Remote / Ethiopia').trim().slice(0, 80);
    const externalUrl = sanitizeUrl(b.externalUrl);

    const commPct = Math.max(1, Math.min(15, Number(getPaidTaskSetting('default_commission_pct', '5'))));
    const commEtb = Number(((workerBudget * commPct) / 100).toFixed(2));
    const totalEtb = Number((workerBudget + commEtb).toFixed(2));
    const uid = makeTaskUid('ptask');

    db.prepare(
      `INSERT INTO paid_tasks (
        task_uid, title, category, location, description, poster_name, poster_contact,
        worker_budget_etb, commission_pct, commission_etb, total_etb, external_url,
        approval_status, commission_status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', 'pending')`,
    ).run(
      uid,
      title,
      category,
      location,
      description,
      posterName,
      posterContact,
      workerBudget,
      commPct,
      commEtb,
      totalEtb,
      externalUrl,
    );

    res.status(201).json({
      ok: true,
      taskUid: uid,
      workerBudgetEtb: workerBudget,
      commissionPct: commPct,
      commissionEtb: commEtb,
      totalEtb,
      status: 'pending_review',
    });
  });

  // 4. Public: Apply for an Approved Task
  app.post('/api/paid-tasks/tasks/:uid/apply', (req: Request, res: Response) => {
    const uid = String(req.params.uid || '').trim();
    const task = db
      .prepare("SELECT task_uid FROM paid_tasks WHERE task_uid = ? AND approval_status = 'approved'")
      .get(uid) as { task_uid: string } | undefined;
    if (!task) {
      res.status(404).json({ error: 'Approved task not found.' });
      return;
    }
    const b = req.body as Record<string, unknown>;
    const name = String(b.applicantName || '').trim().slice(0, 100);
    const contact = String(b.applicantContact || '').trim().slice(0, 120);
    const pitch = String(b.pitch || '').trim().slice(0, 500);
    if (name.length < 2 || contact.length < 5) {
      res.status(400).json({ error: 'Your name and contact (phone/Telegram/email) are required.' });
      return;
    }
    const appUid = makeTaskUid('ptapp');
    db.transaction(() => {
      db.prepare(
        `INSERT INTO paid_task_applications (app_uid, task_uid, applicant_name, applicant_contact, pitch, consent_granted)
         VALUES (?, ?, ?, ?, ?, 1)`,
      ).run(appUid, uid, name, contact, pitch);
      db.prepare('UPDATE paid_tasks SET applications_count = applications_count + 1 WHERE task_uid = ?').run(uid);
    })();
    res.status(201).json({ ok: true, appUid });
  });

  // 5. Admin Dashboard (Approvals, Commissions, Applications & Settings)
  app.get('/api/paid-tasks/admin/dashboard', requireAdmin, (_req: Request, res: Response) => {
    const ov = getPaidTasksPublicOverview();
    const allTasks = db.prepare('SELECT * FROM paid_tasks ORDER BY created_at DESC LIMIT 100').all();
    const applications = db
      .prepare(
        `SELECT a.*, t.title as task_title
         FROM paid_task_applications a
         LEFT JOIN paid_tasks t ON t.task_uid = a.task_uid
         ORDER BY a.created_at DESC LIMIT 80`,
      )
      .all();
    res.json({
      ...ov,
      allTasks,
      applications,
    });
  });

  app.post('/api/paid-tasks/admin/tasks/:uid/approve', requireAdmin, (req: Request, res: Response) => {
    const uid = String(req.params.uid || '').trim();
    const action = String((req.body as { action?: string })?.action || 'approve') === 'reject' ? 'rejected' : 'approved';
    const chg = db
      .prepare("UPDATE paid_tasks SET approval_status = ?, approved_at = datetime('now') WHERE task_uid = ?")
      .run(action, uid);
    if (chg.changes === 0) {
      res.status(404).json({ error: 'Task not found.' });
      return;
    }
    res.json({ ok: true, taskUid: uid, approvalStatus: action });
  });

  app.post('/api/paid-tasks/admin/tasks/:uid/verify-commission', requireAdmin, (req: Request, res: Response) => {
    const uid = String(req.params.uid || '').trim();
    const ref = String((req.body as { paymentReference?: string })?.paymentReference || '').trim();
    if (ref.length < 4) {
      res.status(400).json({ error: 'Verified Telebirr/CBE reference (>= 4 chars) is required before confirming commission.' });
      return;
    }
    const chg = db
      .prepare("UPDATE paid_tasks SET commission_status = 'verified', payment_reference = ?, verified_at = datetime('now') WHERE task_uid = ?")
      .run(ref, uid);
    if (chg.changes === 0) {
      res.status(404).json({ error: 'Task not found.' });
      return;
    }
    res.json({ ok: true, taskUid: uid, commissionStatus: 'verified', paymentReference: ref });
  });

  app.put('/api/paid-tasks/admin/settings', requireAdmin, (req: Request, res: Response) => {
    const b = req.body as Record<string, unknown>;
    if (b.defaultCommissionPct !== undefined) {
      const pct = Math.max(1, Math.min(15, Number(b.defaultCommissionPct)));
      setPaidTaskSetting('default_commission_pct', String(pct));
    }
    if (b.featuredPostFeeEtb !== undefined) {
      const fee = Math.max(0, Number(b.featuredPostFeeEtb));
      setPaidTaskSetting('featured_post_fee_etb', String(fee));
    }
    res.json({ ok: true, settings: getPaidTasksPublicOverview().settings });
  });
}
