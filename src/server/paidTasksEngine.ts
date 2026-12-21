import crypto from 'node:crypto';
import { db } from './db.ts';

export interface PaidTaskPlatformSeed {
  slug: string;
  name: string;
  url: string;
  region: 'ethiopia' | 'global';
  category: 'micro-tasks' | 'freelance' | 'remote-jobs' | 'local-gigs';
  taskTypes: string;
  payoutMethods: string;
  typicalPayNote: string;
  ethiopiaFriendly: string;
  commissionNote: string;
}

export const REAL_PAID_TASK_PLATFORMS: PaidTaskPlatformSeed[] = [
  {
    slug: 'afriwork',
    name: 'Afriwork',
    url: 'https://afriworket.com',
    region: 'ethiopia',
    category: 'local-gigs',
    taskTypes: 'Video editing, graphic design, marketing, writing, part-time & local gigs',
    payoutMethods: 'ETB · Telebirr / CBE / Bank Transfer (agreed with employer)',
    typicalPayNote: 'Varies per gig — set directly by Ethiopian employers',
    ethiopiaFriendly: 'Built for Ethiopia (web + Telegram)',
    commissionNote: 'Traffic hub link — optional small finder fee when posted via FINDIT',
  },
  {
    slug: 'bountycore',
    name: 'BountyCore',
    url: 'https://bountycore.com',
    region: 'ethiopia',
    category: 'micro-tasks',
    taskTypes: 'Daily digital micro-tasks, mobile app testing, short surveys',
    payoutMethods: 'Telebirr · M-Pesa Ethiopia · CBE Birr',
    typicalPayNote: 'Modest per-task rewards; varies by daily task availability',
    ethiopiaFriendly: 'Ethiopia-first mobile payouts',
    commissionNote: 'Direct external link — confirm referral terms before claiming affiliate cut',
  },
  {
    slug: 'metbaber',
    name: 'Metbaber',
    url: 'https://metbaber.com.et',
    region: 'ethiopia',
    category: 'micro-tasks',
    taskTypes: 'Local digital tasks, brand reviews, social micro-work',
    payoutMethods: 'Telebirr',
    typicalPayNote: 'Small ETB rewards per completed campaign task',
    ethiopiaFriendly: 'Built for Ethiopia',
    commissionNote: 'Direct external link — never pay an upfront deposit to join',
  },
  {
    slug: 'ethiojobs',
    name: 'Ethiojobs',
    url: 'https://www.ethiojobs.net',
    region: 'ethiopia',
    category: 'remote-jobs',
    taskTypes: 'Contract assignments, NGO projects, corporate & remote roles',
    payoutMethods: 'ETB bank payroll / contract invoice',
    typicalPayNote: 'Standard Ethiopian salaried & contract rates',
    ethiopiaFriendly: 'Leading Ethiopian job portal',
    commissionNote: 'Traffic & discovery link (0% external cut unless partnered)',
  },
  {
    slug: 'hahujobs',
    name: 'HaHuJobs',
    url: 'https://hahu.jobs',
    region: 'ethiopia',
    category: 'remote-jobs',
    taskTypes: 'Aggregated Ethiopian vacancies, short-term & remote work',
    payoutMethods: 'ETB (employer-defined)',
    typicalPayNote: 'Varies by listed vacancy',
    ethiopiaFriendly: 'Ethiopia-focused aggregator',
    commissionNote: 'Traffic & discovery link',
  },
  {
    slug: 'palmjobs',
    name: 'Palm Jobs',
    url: 'https://palmjobs.et',
    region: 'ethiopia',
    category: 'remote-jobs',
    taskTypes: 'Remote support, hybrid office roles, entry-level digital jobs',
    payoutMethods: 'ETB or remote employer payout',
    typicalPayNote: 'Listed individually per vacancy',
    ethiopiaFriendly: 'Tracks Ethiopia-open remote roles',
    commissionNote: 'Traffic & discovery link',
  },
  {
    slug: 'jobbers-io',
    name: 'Jobbers.io',
    url: 'https://www.jobbers.io',
    region: 'ethiopia',
    category: 'freelance',
    taskTypes: 'Web dev, graphic design, translation, copywriting',
    payoutMethods: 'Direct client-to-freelancer agreement',
    typicalPayNote: 'Set your own rates with clients',
    ethiopiaFriendly: 'Supports direct local freelancers',
    commissionNote: 'External marketplace — always confirm payment milestones in writing',
  },
  {
    slug: 'gebeya',
    name: 'Gebeya',
    url: 'https://gebeya.com',
    region: 'ethiopia',
    category: 'freelance',
    taskTypes: 'Software engineering, cloud, product design, digital talent gigs',
    payoutMethods: 'Contract / international & regional payout rails',
    typicalPayNote: 'Project & contract rates based on skill vetting',
    ethiopiaFriendly: 'Pan-African network with strong Ethiopia hub',
    commissionNote: 'Traffic & discovery link',
  },
  {
    slug: 'upwork',
    name: 'Upwork',
    url: 'https://www.upwork.com',
    region: 'global',
    category: 'freelance',
    taskTypes: 'Programming, virtual assistance, Amharic translation, design, writing',
    payoutMethods: 'USD via Payoneer → Ethiopian bank account',
    typicalPayNote: 'Global client budgets (hourly or fixed-price)',
    ethiopiaFriendly: 'Requires verified ID & Payoneer setup',
    commissionNote: 'External global platform (zero FINDIT cut on external Upwork jobs)',
  },
  {
    slug: 'fiverr',
    name: 'Fiverr',
    url: 'https://www.fiverr.com',
    region: 'global',
    category: 'freelance',
    taskTypes: 'Logo design, video editing, voiceover, Amharic/English gigs, SEO',
    payoutMethods: 'USD via Payoneer → Ethiopian bank account',
    typicalPayNote: 'Self-priced micro-services starting from $5+',
    ethiopiaFriendly: 'Requires verified ID & Payoneer setup',
    commissionNote: 'External global platform',
  },
  {
    slug: 'clickworker',
    name: 'Clickworker',
    url: 'https://www.clickworker.com',
    region: 'global',
    category: 'micro-tasks',
    taskTypes: 'Text categorization, web research, AI data annotation & surveys',
    payoutMethods: 'Payoneer / eligible digital wallet (check country terms)',
    typicalPayNote: 'Small per-task pay; fluctuates by active global batches',
    ethiopiaFriendly: 'Check live regional task eligibility on signup',
    commissionNote: 'External platform — never pay fees to unlock tasks',
  },
  {
    slug: 'toloka-ai',
    name: 'Toloka AI',
    url: 'https://toloka.ai',
    region: 'global',
    category: 'micro-tasks',
    taskTypes: 'Image labeling, audio checks, search relevance & AI training tasks',
    payoutMethods: 'Payoneer / supported e-wallets (verify on signup)',
    typicalPayNote: 'Variable small per-task rewards on phone or PC',
    ethiopiaFriendly: 'Check live availability for your account region',
    commissionNote: 'External platform',
  },
];

export function makeTaskUid(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${crypto.randomBytes(3).toString('hex')}`;
}

export function ensurePaidTasksSchema(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS paid_task_platforms (
      slug TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      url TEXT NOT NULL,
      region TEXT NOT NULL,
      category TEXT NOT NULL,
      task_types TEXT NOT NULL,
      payout_methods TEXT NOT NULL,
      typical_pay_note TEXT NOT NULL,
      ethiopia_friendly TEXT NOT NULL,
      commission_note TEXT NOT NULL,
      clicks INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS paid_tasks (
      task_uid TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      category TEXT NOT NULL,
      location TEXT NOT NULL DEFAULT 'Remote / Ethiopia',
      description TEXT NOT NULL,
      poster_name TEXT NOT NULL,
      poster_contact TEXT NOT NULL DEFAULT '',
      worker_budget_etb REAL NOT NULL,
      commission_pct REAL NOT NULL DEFAULT 5,
      commission_etb REAL NOT NULL DEFAULT 0,
      total_etb REAL NOT NULL DEFAULT 0,
      external_url TEXT NOT NULL DEFAULT '',
      approval_status TEXT NOT NULL DEFAULT 'pending',
      commission_status TEXT NOT NULL DEFAULT 'pending',
      payment_reference TEXT NOT NULL DEFAULT '',
      clicks INTEGER NOT NULL DEFAULT 0,
      applications_count INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      approved_at TEXT,
      verified_at TEXT
    );

    CREATE TABLE IF NOT EXISTS paid_task_applications (
      app_uid TEXT PRIMARY KEY,
      task_uid TEXT NOT NULL,
      applicant_name TEXT NOT NULL,
      applicant_contact TEXT NOT NULL,
      pitch TEXT NOT NULL DEFAULT '',
      consent_granted INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS paid_task_settings (
      setting_key TEXT PRIMARY KEY,
      setting_value TEXT NOT NULL,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  const insPlat = db.prepare(`
    INSERT OR IGNORE INTO paid_task_platforms (
      slug, name, url, region, category, task_types, payout_methods,
      typical_pay_note, ethiopia_friendly, commission_note
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const p of REAL_PAID_TASK_PLATFORMS) {
    insPlat.run(
      p.slug,
      p.name,
      p.url,
      p.region,
      p.category,
      p.taskTypes,
      p.payoutMethods,
      p.typicalPayNote,
      p.ethiopiaFriendly,
      p.commissionNote,
    );
  }

  const insSetting = db.prepare(
    'INSERT OR IGNORE INTO paid_task_settings (setting_key, setting_value) VALUES (?, ?)',
  );
  insSetting.run('default_commission_pct', '5');
  insSetting.run('featured_post_fee_etb', '100');
  insSetting.run('payment_phone', '0900094852');
}

export function getPaidTaskSetting(key: string, fallback: string): string {
  ensurePaidTasksSchema();
  const row = db
    .prepare('SELECT setting_value FROM paid_task_settings WHERE setting_key = ?')
    .get(key) as { setting_value: string } | undefined;
  return row ? row.setting_value : fallback;
}

export function setPaidTaskSetting(key: string, value: string): void {
  ensurePaidTasksSchema();
  db.prepare(
    `INSERT INTO paid_task_settings (setting_key, setting_value, updated_at)
     VALUES (?, ?, datetime('now'))
     ON CONFLICT(setting_key) DO UPDATE SET setting_value = excluded.setting_value, updated_at = datetime('now')`,
  ).run(key, value);
}

export function getPaidTasksPublicOverview() {
  ensurePaidTasksSchema();
  const platforms = db
    .prepare('SELECT * FROM paid_task_platforms WHERE is_active = 1 ORDER BY region ASC, clicks DESC, name ASC')
    .all();

  // Zero PII: omit poster_contact from public task list
  const tasks = db
    .prepare(
      `SELECT task_uid, title, category, location, description, poster_name,
              worker_budget_etb, commission_pct, commission_etb, total_etb,
              external_url, clicks, applications_count, created_at
       FROM paid_tasks
       WHERE approval_status = 'approved'
       ORDER BY created_at DESC
       LIMIT 60`,
    )
    .all();

  const platformClicks = (
    db.prepare('SELECT COALESCE(SUM(clicks), 0) as c FROM paid_task_platforms').get() as { c: number }
  ).c;
  const taskClicks = (
    db.prepare("SELECT COALESCE(SUM(clicks), 0) as c FROM paid_tasks WHERE approval_status = 'approved'").get() as { c: number }
  ).c;
  const openTasks = (
    db.prepare("SELECT COUNT(*) as c FROM paid_tasks WHERE approval_status = 'approved'").get() as { c: number }
  ).c;
  const estCommission = (
    db.prepare("SELECT COALESCE(SUM(commission_etb), 0) as s FROM paid_tasks WHERE approval_status = 'approved'").get() as { s: number }
  ).s;
  const verifiedCommission = (
    db.prepare("SELECT COALESCE(SUM(commission_etb), 0) as s FROM paid_tasks WHERE commission_status = 'verified'").get() as { s: number }
  ).s;

  return {
    platforms,
    tasks,
    stats: {
      totalPlatforms: platforms.length,
      ethiopiaPlatforms: (platforms as Array<{ region: string }>).filter((p) => p.region === 'ethiopia').length,
      globalPlatforms: (platforms as Array<{ region: string }>).filter((p) => p.region === 'global').length,
      openUploadedTasks: openTasks,
      totalTrafficClicks: Number(platformClicks || 0) + Number(taskClicks || 0),
      estimatedCommissionEtb: Number(Number(estCommission || 0).toFixed(2)),
      verifiedCommissionEtb: Number(Number(verifiedCommission || 0).toFixed(2)),
    },
    settings: {
      defaultCommissionPct: Math.max(1, Math.min(15, Number(getPaidTaskSetting('default_commission_pct', '5')))),
      featuredPostFeeEtb: Math.max(0, Number(getPaidTaskSetting('featured_post_fee_etb', '100'))),
      paymentPhone: getPaidTaskSetting('payment_phone', '0900094852'),
    },
  };
}
