import type { SupabasePortalSnapshot } from './safeFetch';

export interface CloudPaidTaskPlatform {
  slug: string;
  name: string;
  url: string;
  region: 'ethiopia' | 'global';
  category: 'micro-tasks' | 'freelance' | 'remote-jobs' | 'local-gigs';
  task_types: string;
  payout_methods: string;
  typical_pay_note: string;
  ethiopia_friendly: string;
  commission_note: string;
  clicks: number;
}

export const CLOUD_PAID_TASK_PLATFORMS: CloudPaidTaskPlatform[] = [
  {
    slug: 'afriwork',
    name: 'Afriwork',
    url: 'https://afriworket.com',
    region: 'ethiopia',
    category: 'local-gigs',
    task_types: 'Video editing, graphic design, marketing, writing, part-time & local gigs',
    payout_methods: 'ETB · Telebirr / CBE / Bank Transfer (agreed with employer)',
    typical_pay_note: 'Varies per gig — set directly by Ethiopian employers',
    ethiopia_friendly: 'Built for Ethiopia (web + Telegram)',
    commission_note: 'Traffic hub link — optional small finder fee when posted via FINDIT',
    clicks: 0,
  },
  {
    slug: 'bountycore',
    name: 'BountyCore',
    url: 'https://bountycore.com',
    region: 'ethiopia',
    category: 'micro-tasks',
    task_types: 'Daily digital micro-tasks, mobile app testing, short surveys',
    payout_methods: 'Telebirr · M-Pesa Ethiopia · CBE Birr',
    typical_pay_note: 'Modest per-task rewards; varies by daily task availability',
    ethiopia_friendly: 'Ethiopia-first mobile payouts',
    commission_note: 'Direct external link — confirm referral terms before claiming affiliate cut',
    clicks: 0,
  },
  {
    slug: 'metbaber',
    name: 'Metbaber',
    url: 'https://metbaber.com.et',
    region: 'ethiopia',
    category: 'micro-tasks',
    task_types: 'Local digital tasks, brand reviews, social micro-work',
    payout_methods: 'Telebirr',
    typical_pay_note: 'Small ETB rewards per completed campaign task',
    ethiopia_friendly: 'Built for Ethiopia',
    commission_note: 'Direct external link — never pay an upfront deposit to join',
    clicks: 0,
  },
  {
    slug: 'ethiojobs',
    name: 'Ethiojobs',
    url: 'https://www.ethiojobs.net',
    region: 'ethiopia',
    category: 'remote-jobs',
    task_types: 'Contract assignments, NGO projects, corporate & remote roles',
    payout_methods: 'ETB bank payroll / contract invoice',
    typical_pay_note: 'Standard Ethiopian salaried & contract rates',
    ethiopia_friendly: 'Leading Ethiopian job portal',
    commission_note: 'Traffic & discovery link (0% external cut unless partnered)',
    clicks: 0,
  },
  {
    slug: 'hahujobs',
    name: 'HaHuJobs',
    url: 'https://hahu.jobs',
    region: 'ethiopia',
    category: 'remote-jobs',
    task_types: 'Aggregated Ethiopian vacancies, short-term & remote work',
    payout_methods: 'ETB (employer-defined)',
    typical_pay_note: 'Varies by listed vacancy',
    ethiopia_friendly: 'Ethiopia-focused aggregator',
    commission_note: 'Traffic & discovery link',
    clicks: 0,
  },
  {
    slug: 'palmjobs',
    name: 'Palm Jobs',
    url: 'https://palmjobs.et',
    region: 'ethiopia',
    category: 'remote-jobs',
    task_types: 'Remote support, hybrid office roles, entry-level digital jobs',
    payout_methods: 'ETB or remote employer payout',
    typical_pay_note: 'Listed individually per vacancy',
    ethiopia_friendly: 'Tracks Ethiopia-open remote roles',
    commission_note: 'Traffic & discovery link',
    clicks: 0,
  },
  {
    slug: 'jobbers-io',
    name: 'Jobbers.io',
    url: 'https://www.jobbers.io',
    region: 'ethiopia',
    category: 'freelance',
    task_types: 'Web dev, graphic design, translation, copywriting',
    payout_methods: 'Direct client-to-freelancer agreement',
    typical_pay_note: 'Set your own rates with clients',
    ethiopia_friendly: 'Supports direct local freelancers',
    commission_note: 'External marketplace — always confirm payment milestones in writing',
    clicks: 0,
  },
  {
    slug: 'gebeya',
    name: 'Gebeya',
    url: 'https://gebeya.com',
    region: 'ethiopia',
    category: 'freelance',
    task_types: 'Software engineering, cloud, product design, digital talent gigs',
    payout_methods: 'Contract / international & regional payout rails',
    typical_pay_note: 'Project & contract rates based on skill vetting',
    ethiopia_friendly: 'Pan-African network with strong Ethiopia hub',
    commission_note: 'Traffic & discovery link',
    clicks: 0,
  },
  {
    slug: 'upwork',
    name: 'Upwork',
    url: 'https://www.upwork.com',
    region: 'global',
    category: 'freelance',
    task_types: 'Programming, virtual assistance, Amharic translation, design, writing',
    payout_methods: 'USD via Payoneer → Ethiopian bank account',
    typical_pay_note: 'Global client budgets (hourly or fixed-price)',
    ethiopia_friendly: 'Requires verified ID & Payoneer setup',
    commission_note: 'External global platform (zero FINDIT cut on external Upwork jobs)',
    clicks: 0,
  },
  {
    slug: 'fiverr',
    name: 'Fiverr',
    url: 'https://www.fiverr.com',
    region: 'global',
    category: 'freelance',
    task_types: 'Logo design, video editing, voiceover, Amharic/English gigs, SEO',
    payout_methods: 'USD via Payoneer → Ethiopian bank account',
    typical_pay_note: 'Self-priced micro-services starting from $5+',
    ethiopia_friendly: 'Requires verified ID & Payoneer setup',
    commission_note: 'External global platform',
    clicks: 0,
  },
  {
    slug: 'clickworker',
    name: 'Clickworker',
    url: 'https://www.clickworker.com',
    region: 'global',
    category: 'micro-tasks',
    task_types: 'Text categorization, web research, AI data annotation & surveys',
    payout_methods: 'Payoneer / eligible digital wallet (check country terms)',
    typical_pay_note: 'Small per-task pay; fluctuates by active global batches',
    ethiopia_friendly: 'Check live regional task eligibility on signup',
    commission_note: 'External platform — never pay fees to unlock tasks',
    clicks: 0,
  },
  {
    slug: 'toloka-ai',
    name: 'Toloka AI',
    url: 'https://toloka.ai',
    region: 'global',
    category: 'micro-tasks',
    task_types: 'Image labeling, audio checks, search relevance & AI training tasks',
    payout_methods: 'Payoneer / supported e-wallets (verify on signup)',
    typical_pay_note: 'Variable small per-task rewards on phone or PC',
    ethiopia_friendly: 'Check live availability for your account region',
    commission_note: 'External platform',
    clicks: 0,
  },
];

export function buildPaidTasksCloudFallback() {
  const ethiopiaPlatforms = CLOUD_PAID_TASK_PLATFORMS.filter((p) => p.region === 'ethiopia').length;
  const globalPlatforms = CLOUD_PAID_TASK_PLATFORMS.filter((p) => p.region === 'global').length;
  return {
    platforms: CLOUD_PAID_TASK_PLATFORMS,
    tasks: [],
    stats: {
      totalPlatforms: CLOUD_PAID_TASK_PLATFORMS.length,
      ethiopiaPlatforms,
      globalPlatforms,
      openUploadedTasks: 0,
      totalTrafficClicks: 0,
      estimatedCommissionEtb: 0,
      verifiedCommissionEtb: 0,
    },
    settings: {
      defaultCommissionPct: 5,
      featuredPostFeeEtb: 100,
      paymentPhone: '0900094852',
    },
  };
}

export function buildCorpCloudFallback(snapshot: SupabasePortalSnapshot) {
  const departments = [
    { code: 'A', name: 'Executive and Management Department', name_am: 'የአስፈጻሚና አመራር ክፍል', mandate: 'Corporate strategy, cross-department coordination, USD financial oversight, technology governance, and expansion.', head_role_code: 'ROLE_001', total_employees: 1, active_employees: 1, queued_tasks: 0, completed_tasks: 0 },
    { code: 'B', name: 'Marketplace and Product Operations', name_am: 'የገበያና ምርት ኦፕሬሽን ክፍል', mandate: 'Product discovery, supplier verification, catalog deduplication, pricing, imagery, SEO listings, and merchant quality.', head_role_code: 'ROLE_021', total_employees: 1, active_employees: 1, queued_tasks: 0, completed_tasks: 0 },
    { code: 'C', name: 'Global Sales and Revenue', name_am: 'ዓለም አቀፍ ሽያጭና ገቢ ክፍል', mandate: 'Lead generation, B2B/wholesale deals, seller recruitment, vertical sales, referrals, and revenue conversion.', head_role_code: 'ROLE_025', total_employees: 1, active_employees: 1, queued_tasks: 0, completed_tasks: 0 },
    { code: 'D', name: 'Marketing and Brand Operations', name_am: 'የማርኬቲንግና ብራንድ ኦፕሬሽን ክፍል', mandate: 'Global SEO, social growth (Facebook, TikTok, YouTube), content production, email campaigns, and ROI attribution.', head_role_code: 'ROLE_039', total_employees: 1, active_employees: 1, queued_tasks: 0, completed_tasks: 0 },
    { code: 'E', name: 'Customer Experience and Support', name_am: 'የደንበኛ ልምድና ድጋፍ ክፍል', mandate: 'English, Amharic, and multilingual buyer/seller assistance, order tracking, complaint triage, and CSAT analysis.', head_role_code: 'ROLE_052', total_employees: 1, active_employees: 1, queued_tasks: 0, completed_tasks: 0 },
    { code: 'F', name: 'Finance and Business Intelligence', name_am: 'የፋይናንስና ቢዝነስ ኢንተለጀንስ ክፍል', mandate: 'Verified USD/ETB revenue tracking, margin modeling, commissions, expense guardrails, fraud detection, and cash flow.', head_role_code: 'ROLE_003', total_employees: 1, active_employees: 1, queued_tasks: 0, completed_tasks: 0 },
    { code: 'G', name: 'Technology and Infrastructure', name_am: 'የቴክኖሎጂና መሠረተ ልማት ክፍል', mandate: 'Full-stack engineering coordination, DB reliability, API integrations, QA, security, backups, and AI cost tuning.', head_role_code: 'ROLE_072', total_employees: 1, active_employees: 1, queued_tasks: 0, completed_tasks: 0 },
    { code: 'H', name: 'Global Strategy and Expansion', name_am: 'ዓለም አቀፍ ስትራቴጂና መስፋፋት ክፍል', mandate: 'International markets, competitor intelligence, new revenue channels, strategic partnerships, and commercial R&D.', head_role_code: 'ROLE_006', total_employees: 1, active_employees: 1, queued_tasks: 0, completed_tasks: 0 },
    { code: 'I', name: 'Physical Business and Operational Intelligence', name_am: 'የአካላዊ ንግድና ኦፕሬሽን ማስተባበሪያ', mandate: 'Digital coordination of external procurement, warehouses, logistics, delivery partners, and retail compliance (software-only coordination).', head_role_code: 'ROLE_093', total_employees: 1, active_employees: 1, queued_tasks: 0, completed_tasks: 0 },
  ];

  const executiveCouncil = [
    { emp_code: 'ROLE_001', executive_title: 'AI Chief Executive Officer', short_title: 'AI CEO', mandate_points: ['Maintains corporate mission & cross-department governance', 'Prioritizes verified marketplace liquidity & buyer-seller matches'] },
    { emp_code: 'ROLE_002', executive_title: 'AI Chief Operating Officer', short_title: 'AI COO', mandate_points: ['Coordinates all 9 corporate departments and SLA execution workflows'] },
    { emp_code: 'ROLE_003', executive_title: 'AI Chief Financial Officer', short_title: 'AI CFO', mandate_points: ['Tracks verified collected USD/ETB revenue strictly without fabrication'] },
    { emp_code: 'ROLE_004', executive_title: 'AI Chief Technology Officer', short_title: 'AI CTO', mandate_points: ['Oversees Supabase catalog sync, static edge resilience & security'] },
  ];

  const employees = [
    { emp_code: 'ROLE_001', emp_number: 1, title: 'AI Chief Executive Officer', agent_name: 'Commander Findit Global', ai_provider: 'cloud-sync', ai_model: 'Read-Only', permission_tier: 'EXECUTIVE', work_schedule: 'on-demand', department_code: 'A', rank: 'c_suite' as const, is_executive: 1, reports_to_code: 'OWNER', authority_scope: 'Corporate executive direction', kpi_metric: 'Verified USD Revenue', data_domain: 'corp_strategy', deliverable_type: 'Executive Briefing', cooldown_minutes: 15, operational_status: 'standby' as const, is_custom: 0, tasks_completed: 0, deliverables_generated: 0, tokens_spent_usd: 0, last_run_at: null, last_output_summary: 'Cloud Read-Only Mode — live server worker runtime coming soon.' },
    { emp_code: 'ROLE_021', emp_number: 21, title: 'VP Product Operations', agent_name: 'Catalog Integrity Scout', ai_provider: 'supabase', ai_model: 'Live DB', permission_tier: 'READ', work_schedule: 'live', department_code: 'B', rank: 'director' as const, is_executive: 0, reports_to_code: 'ROLE_001', authority_scope: 'Marketplace listings & imagery', kpi_metric: `${snapshot.totalActiveListings} Active Listings`, data_domain: 'catalog', deliverable_type: 'Catalog Health Report', cooldown_minutes: 15, operational_status: 'active' as const, is_custom: 0, tasks_completed: 0, deliverables_generated: 0, tokens_spent_usd: 0, last_run_at: new Date().toISOString(), last_output_summary: `Synced ${snapshot.totalActiveListings} active listings directly from Supabase.` },
    { emp_code: 'ROLE_025', emp_number: 25, title: 'VP Global Sales & RFQs', agent_name: 'Merchant Growth Lead', ai_provider: 'supabase', ai_model: 'Live DB', permission_tier: 'READ', work_schedule: 'live', department_code: 'C', rank: 'director' as const, is_executive: 0, reports_to_code: 'ROLE_001', authority_scope: 'Verified seller & wholesale network', kpi_metric: `${snapshot.verifiedSellersCount} Verified Sellers`, data_domain: 'sellers', deliverable_type: 'Pipeline Report', cooldown_minutes: 20, operational_status: 'active' as const, is_custom: 0, tasks_completed: 0, deliverables_generated: 0, tokens_spent_usd: 0, last_run_at: new Date().toISOString(), last_output_summary: `Monitoring ${snapshot.verifiedSellersCount} verified seller accounts across Ethiopia.` },
  ];

  const categoryCount = Object.keys(snapshot.categories).length;

  return {
    overview: {
      ok: true,
      corporationName: 'FINDIT GLOBAL AI CORPORATION',
      executiveCouncil,
      workforceSummary: {
        total_employees: employees.length,
        initial_blueprint_count: employees.length,
        custom_provisioned_count: 0,
        active_employees: employees.filter((e) => e.operational_status === 'active').length,
        standby_or_paused: employees.filter((e) => e.operational_status !== 'active').length,
        department_count: departments.length,
      },
      telemetry: {
        exchange_rate_etb_per_usd: 135,
        approved_products: snapshot.totalActiveListings,
        active_categories: categoryCount,
        total_users: snapshot.totalProfilesCount,
        verified_sellers: snapshot.verifiedSellersCount,
        pending_seller_apps: 0,
        total_orders: snapshot.totalOrdersCount,
        paid_orders_count: 0,
        verified_marketplace_revenue_etb: 0,
        verified_marketplace_revenue_usd: 0,
        total_order_gmv_usd: 0,
        open_inquiries: 0,
        open_wholesale_rfqs: 0,
        active_chat_threads: 0,
        ai_month_spend_usd: 0,
      },
      finance: {
        primary_currency: 'USD',
        secondary_currency: 'ETB',
        exchange_rate_etb_per_usd: 135,
        monthly_revenue_target_usd: 1000000,
        monthly_revenue_target_etb: 135000000,
        observed_verified_revenue_usd: 0,
        observed_verified_revenue_etb: 0,
        marketplace_paid_usd: 0,
        cashflow_verified_usd: 0,
        corp_ledger_verified_usd: 0,
        operating_expenses_usd: 0,
        net_profit_usd: 0,
        pipeline_potential_usd: 0,
        gap_to_target_usd: 1000000,
        target_progress_pct: 0,
      },
      departments,
      employees,
      directives: [],
      tasks: [],
      comms: [],
      ledger: [],
      opportunities: [],
      executiveReports: [],
    },
    empire: null,
  };
}

export function buildEmpireCloudFallback(snapshot: SupabasePortalSnapshot) {
  const departments = [
    { dept_code: 'DEPT_01', dept_number: 1, name: 'Venture Studio', short_name: 'Venture Studio', mandate: 'Create new business ventures, brand identities, ownership structures, and commercial business models.', governance_focus: 'Requires admin approval before incorporating or launching a venture.' },
    { dept_code: 'DEPT_02', dept_number: 2, name: 'Business Builder', short_name: 'Business Builder', mandate: 'Build websites, software modules, digital storefronts, products, and commercial service workflows.', governance_focus: 'Production launches and paid infrastructure require admin sign-off.' },
    { dept_code: 'DEPT_03', dept_number: 3, name: 'Global Commerce', short_name: 'Global Commerce', mandate: 'Coordinate cross-border B2B trade, export/import corridors, customs compliance, and commercial terms.', governance_focus: 'External trade agreements require approval.' },
    { dept_code: 'DEPT_04', dept_number: 4, name: 'Sales Corporation', short_name: 'Sales Corp', mandate: 'Manage qualified buyer/partner CRM leads, closing pipelines, quotes, and B2B partnerships.', governance_focus: 'Binding contracts & external price overrides require approval.' },
    { dept_code: 'DEPT_05', dept_number: 5, name: 'Marketing Corporation', short_name: 'Marketing Corp', mandate: 'Build venture brands, organic SEO funnels, bilingual campaigns, and verified customer acquisition.', governance_focus: 'Paid ad budgets default to $0 unless explicitly approved.' },
    { dept_code: 'DEPT_06', dept_number: 6, name: 'Product Factory', short_name: 'Product Factory', mandate: 'Develop digital and physical product proposals, SKU specifications, pricing tiers, and packaging briefs.', governance_focus: 'Publishing to Parent Marketplace requires approval.' },
    { dept_code: 'DEPT_07', dept_number: 7, name: 'Investment Intelligence', short_name: 'Investment Intel', mandate: 'Evaluate capital requirements, unit economics, downside risk, payback periods, and expected ROI.', governance_focus: 'Capital deployment & financial transfers strictly require approval.' },
    { dept_code: 'DEPT_08', dept_number: 8, name: 'Operations Management', short_name: 'Operations Mgmt', mandate: 'Run approved business workflows, SLAs, order quality gates, and persistent operational task queues.', governance_focus: 'Monitors compliance with human approval boundaries.' },
    { dept_code: 'DEPT_09', dept_number: 9, name: 'Global Logistics', short_name: 'Global Logistics', mandate: 'Coordinate verified supplier procurement, delivery carriers, freight lanes, and regional distribution.', governance_focus: 'Purchase orders & carrier contracts require human approval.' },
    { dept_code: 'DEPT_10', dept_number: 10, name: 'Human Workforce', short_name: 'Human Workforce', mandate: 'Coordinate human operators, domain professionals, and AI workers assigned to active ventures.', governance_focus: 'Never fabricates staff or assigns unauthorized payouts.' },
    { dept_code: 'DEPT_11', dept_number: 11, name: 'Business Performance', short_name: 'Performance & P&L', mandate: 'Monitor real verified revenue, expenses, gross/net margins, profitability comparisons, and return lessons to FINDIT 2070.', governance_focus: 'Requires verified payment reference before booking revenue.' },
    { dept_code: 'DEPT_12', dept_number: 12, name: 'Expansion Department', short_name: 'Global Expansion', mandate: 'Replicate and scale proven, profitable ventures into additional Ethiopian cities and international countries.', governance_focus: 'Only expands ventures backed by verified positive unit economics.' },
  ];

  const categories = Object.entries(snapshot.categories).map(([slug, product_count]) => ({
    slug,
    name_en: slug.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
    product_count,
  }));

  const topApprovedProducts = snapshot.recentListings.slice(0, 12).map((row, idx) => ({
    id: idx + 1,
    title: row.title,
    category_slug: row.category_slug,
    price_etb: Number(row.price_etb || 0),
    price_usd: Number(((Number(row.price_etb || 0)) / 135).toFixed(2)),
  }));

  return {
    ok: true,
    platformName: 'FINDIT EMPIRE',
    subtitle: 'Global Business Creation, Ownership & Operations Network',
    globalAutomationsStopped: false,
    architectureHierarchy: {
      parent: 'FINDIT ETHIO Parent Marketplace',
      child1: 'FINDIT 2070 Autonomous Intelligence',
      child2: 'FINDIT EMPIRE Venture Network',
    },
    exchangeRateEtbPerUsd: 135,
    kpis: {
      departments_count: departments.length,
      active_ventures: 0,
      pending_2070_intakes: 0,
      pending_approvals: 0,
      queued_tasks: 0,
      verified_revenue_usd: 0,
      verified_expenses_usd: 0,
      net_profit_usd: 0,
    },
    departments,
    intake2070: [],
    ventures: [],
    brands: [],
    offerings: [],
    crmSales: [],
    suppliers: [],
    campaigns: [],
    tasks: [],
    financials: [],
    expansionPlans: [],
    workforce: [],
    approvals: [],
    history: [],
    scheduler: null,
    feed2070: {
      available: snapshot.configured,
      opportunities: [],
      feedbackSent: [],
    },
    parentAuthorizedFeed: {
      exchange_rate_etb_per_usd: 135,
      verified_parent_sellers: snapshot.verifiedSellersCount,
      categories,
      top_approved_products: topApprovedProducts,
      open_wholesale_rfqs: [],
    },
  };
}

export function buildMoneyEngineCloudFallback(snapshot: SupabasePortalSnapshot) {
  const sectors = [
    { slug: 'motorcycles-spare-parts', name: 'Motorcycles & Spare Parts', nameAm: 'ሞተር ሳይክል እና መለዋወጫ', defaultCommissionPct: 8 },
    { slug: 'cars-vehicle-accessories', name: 'Cars & Vehicle Accessories', nameAm: 'መኪና እና መለዋወጫ', defaultCommissionPct: 5 },
    { slug: 'real-estate-sales', name: 'Houses, Apartments & Land', nameAm: 'ቤት፣ አፓርትመንት እና መሬት', defaultCommissionPct: 2 },
    { slug: 'property-rentals', name: 'House & Commercial Rentals', nameAm: 'የቤት እና የንግድ ኪራይ', defaultCommissionPct: 10 },
    { slug: 'construction-machinery', name: 'Construction Materials & Machinery', nameAm: 'የግንባታ እቃዎች እና ማሽነሪ', defaultCommissionPct: 6 },
    { slug: 'electronics-computers', name: 'Electronics, Phones & Computers', nameAm: 'ኤሌክትሮኒክስ፣ ስልክ እና ኮምፒውተር', defaultCommissionPct: 7 },
    { slug: 'agriculture-coffee-honey', name: 'Agriculture, Coffee, Honey & Livestock', nameAm: 'ግብርና፣ ቡና፣ ማር እና እንስሳት', defaultCommissionPct: 6 },
    { slug: 'furniture-appliances', name: 'Furniture & Home Appliances', nameAm: 'የቤት እቃዎች እና መገልገያዎች', defaultCommissionPct: 8 },
    { slug: 'jobs-services-contractors', name: 'Jobs, Services & Contractors', nameAm: 'ስራ፣ አገልግሎት እና ተቋራጮች', defaultCommissionPct: 12 },
    { slug: 'wholesale-retail', name: 'Wholesale & Retail Products', nameAm: 'ጅምላ እና ችርቻሮ ምርቶች', defaultCommissionPct: 5 },
    { slug: 'digital-software', name: 'Digital Products & Software', nameAm: 'ዲጂታል ምርቶች እና ሶፍትዌር', defaultCommissionPct: 15 },
    { slug: 'export-import', name: 'Export & Import Opportunities', nameAm: 'ኤክስፖርት እና ኢምፖርት', defaultCommissionPct: 4 },
    { slug: 'transport-logistics', name: 'Transport & Logistics', nameAm: 'ትራንስፖርት እና ሎጅስቲክስ', defaultCommissionPct: 8 },
    { slug: 'tourism-accommodation', name: 'Tourism & Accommodation', nameAm: 'ቱሪዝም እና ማረፊያ', defaultCommissionPct: 10 },
    { slug: 'partnerships-investment', name: 'Business Partnerships & Investment', nameAm: 'የንግድ አጋርነት እና ኢንቨስትመንት', defaultCommissionPct: 3 },
  ];

  const workers = [
    { key: 'opportunity_scout', name: 'Opportunity Scout', responsibility: 'Discovers real demand from marketplace inquiries, RFQs, and catalog gaps.', aiRole: 'All 15 sectors' },
    { key: 'supplier_scout', name: 'Supplier Scout', responsibility: 'Identifies existing verified sellers and parts suppliers without fabricating contacts.', aiRole: 'All 15 sectors' },
    { key: 'buyer_finder', name: 'Buyer Finder', responsibility: 'Indexes genuine buyer requests and high-intent inquiries for follow-up.', aiRole: 'All 15 sectors' },
    { key: 'price_intelligence', name: 'Price Intelligence Agent', responsibility: 'Compares available seller prices, costs, and realistic gross margins.', aiRole: 'All 15 sectors' },
    { key: 'motor_parts_agent', name: 'Motor Parts Agent', responsibility: 'Monitors Arba Minch motorcycle spare parts margin and demand opportunities.', aiRole: 'Motorcycles & Spare Parts' },
    { key: 'property_agent', name: 'Property Agent', responsibility: 'Tracks verified house/land sales and commercial rental commission leads.', aiRole: 'Real Estate & Rentals' },
    { key: 'wholesale_agent', name: 'Wholesale Agent', responsibility: 'Spots multi-unit bulk purchasing and B2B sourcing opportunities.', aiRole: 'Wholesale & Import' },
    { key: 'marketing_agent', name: 'Marketing Agent', responsibility: 'Prepares grounded bilingual EN/AM promotional copy pending owner approval.', aiRole: 'All 15 sectors' },
    { key: 'sales_assistant', name: 'Sales Assistant', responsibility: 'Drafts quotations and buyer-supplier intro messages for human approval.', aiRole: 'All 15 sectors' },
    { key: 'revenue_auditor', name: 'Revenue Auditor', responsibility: 'Verifies commissions, payment references, expenses, and net profit ledger.', aiRole: 'Finance & Audit' },
  ];

  const revenueModels = [
    { key: 'referral_commission', name: 'Referral Commission', feeLabel: '5% – 10% of closed deal', whoPays: 'Seller / Service Provider', conditions: 'Payable only after buyer payment clears and delivery is confirmed.', confirmed: false },
    { key: 'supplier_subscription', name: 'Supplier Subscription', feeLabel: '500 – 2,500 ETB / month', whoPays: 'Verified Supplier', conditions: 'Optional monthly catalog hosting and RFQ alert tier.', confirmed: false },
    { key: 'featured_placement', name: 'Featured Supplier Placement', feeLabel: '1,000 – 3,500 ETB / month', whoPays: 'Supplier / Dealer', conditions: 'Highlighted category placement after seller verification.', confirmed: false },
    { key: 'verified_advertising', name: 'Verified Business Advertising', feeLabel: '2,500 – 15,000 ETB / campaign', whoPays: 'Business Advertiser', conditions: 'Sponsored slot approved by owner before publishing.', confirmed: false },
    { key: 'qualified_lead_fee', name: 'Qualified Lead Generation Fee', feeLabel: '150 – 1,000 ETB / verified lead', whoPays: 'B2B Supplier / Broker', conditions: 'Charged only for consented, phone-verified buyer inquiries.', confirmed: false },
    { key: 'wholesale_sourcing', name: 'Wholesale Sourcing Commission', feeLabel: '3% – 6% of invoice value', whoPays: 'Buyer or Importer (agreed upfront)', conditions: 'Requires written quotation acceptance prior to procurement.', confirmed: false },
    { key: 'motor_parts_margin', name: 'Motorcycle Parts Distribution Margin', feeLabel: '12% – 35% markup over landed cost', whoPays: 'Retail / Reseller Buyer', conditions: 'Applies only to physically received Arba Minch stock or quoted POs.', confirmed: false },
    { key: 'authorized_sales_commission', name: 'Authorized Product Sales Commission', feeLabel: '5% – 12% per confirmed order', whoPays: 'Authorized Seller', conditions: 'Settled after verified Telebirr/CBE/Bank payment evidence.', confirmed: false },
    { key: 'premium_promotion', name: 'Premium Business Promotion', feeLabel: '3,000 – 20,000 ETB / package', whoPays: 'Brand / Enterprise', conditions: 'Custom multi-channel EN/AM launch package with owner sign-off.', confirmed: false },
  ];

  const missionSteps = [
    { step: 1, title: 'Live Supabase Listings Synced', done: snapshot.totalActiveListings > 0, metric: `${snapshot.totalActiveListings} listings` },
    { step: 2, title: 'Verified Sellers Indexed', done: snapshot.verifiedSellersCount > 0, metric: `${snapshot.verifiedSellersCount} sellers` },
    { step: 3, title: 'Motorcycle Exchange Inventory', done: snapshot.motorcycleCount > 0, metric: `${snapshot.motorcycleCount} listings` },
    { step: 4, title: 'First Closed Deal & Verified Payout', done: false, metric: '0 ETB' },
  ];

  return {
    metrics: {
      opportunitiesDiscovered: snapshot.totalActiveListings,
      opportunitiesVerified: snapshot.motorcycleCount,
      activeBuyerLeads: 0,
      activeSupplierLeads: snapshot.verifiedSellersCount,
      successfulMatches: 0,
      quotationsSent: 0,
      pendingTransactions: 0,
      confirmedSales: 0,
      estimatedPotentialEtb: 0,
      confirmedCommissionsEtb: 0,
      moneyReceivedEtb: 0,
      operatingExpensesEtb: 0,
      netProfitEtb: 0,
    },
    health: {
      schedulerEnabled: false,
      intervalMinutes: 15,
      lastSuccessfulRun: 'Cloud Read-Only Mode',
      nextScheduledRun: 'Server Worker Coming Soon',
      tasksCompleted: 0,
      tasksFailed: 0,
      pendingApprovals: 0,
      aiConfigured: false,
      aiTodaySpentUsd: 0,
      aiDailyBudgetUsd: 0,
      statusLabel: snapshot.configured ? 'Supabase Live Sync' : 'Static Preview',
    },
    sectors,
    workers,
    revenueModels,
    mission001: {
      title: 'Mission 001: First Verified Revenue Transaction',
      completedCount: missionSteps.filter((s) => s.done).length,
      totalSteps: missionSteps.length,
      progressPct: Math.round((missionSteps.filter((s) => s.done).length / missionSteps.length) * 100),
      achieved: false,
      steps: missionSteps,
    },
  };
}
