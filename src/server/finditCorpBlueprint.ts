export type CorpRank = 'c_suite' | 'director' | 'manager' | 'specialist';

export interface CorpDepartmentBlueprint {
  code: 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G' | 'H' | 'I';
  name: string;
  name_am: string;
  mandate: string;
  headRoleCode: string;
}

export interface CorpRoleBlueprint {
  emp_number: number;
  emp_code: string;
  title: string;
  department_code: CorpDepartmentBlueprint['code'];
  rank: CorpRank;
  is_executive: boolean;
  reports_to_code: string;
  authority_scope: string;
  kpi_metric: string;
  data_domain: string;
  deliverable_type: string;
  cooldown_minutes: number;
  default_active: boolean;
}

export const CORP_DEPARTMENTS: CorpDepartmentBlueprint[] = [
  {
    code: 'A',
    name: 'Executive and Management Department',
    name_am: 'የአስፈጻሚና አመራር ክፍል',
    mandate: 'Corporate strategy, cross-department coordination, USD financial oversight, technology governance, and expansion.',
    headRoleCode: 'ROLE_001',
  },
  {
    code: 'B',
    name: 'Marketplace and Product Operations',
    name_am: 'የገበያና ምርት ኦፕሬሽን ክፍል',
    mandate: 'Product discovery, supplier verification, catalog deduplication, pricing, imagery, SEO listings, and merchant quality.',
    headRoleCode: 'ROLE_021',
  },
  {
    code: 'C',
    name: 'Global Sales and Revenue',
    name_am: 'ዓለም አቀፍ ሽያጭና ገቢ ክፍል',
    mandate: 'Lead generation, B2B/wholesale deals, seller recruitment, vertical sales, referrals, and revenue conversion.',
    headRoleCode: 'ROLE_025',
  },
  {
    code: 'D',
    name: 'Marketing and Brand Operations',
    name_am: 'የማርኬቲንግና ብራንድ ኦፕሬሽን ክፍል',
    mandate: 'Global SEO, social growth (Facebook, TikTok, YouTube), content production, email campaigns, and ROI attribution.',
    headRoleCode: 'ROLE_039',
  },
  {
    code: 'E',
    name: 'Customer Experience and Support',
    name_am: 'የደንበኛ ልምድና ድጋፍ ክፍል',
    mandate: 'English, Amharic, and multilingual buyer/seller assistance, order tracking, complaint triage, and CSAT analysis.',
    headRoleCode: 'ROLE_052',
  },
  {
    code: 'F',
    name: 'Finance and Business Intelligence',
    name_am: 'የፋይናንስና ቢዝነስ ኢንተለጀንስ ክፍል',
    mandate: 'Verified USD/ETB revenue tracking, margin modeling, commissions, expense guardrails, fraud detection, and cash flow.',
    headRoleCode: 'ROLE_003',
  },
  {
    code: 'G',
    name: 'Technology and Infrastructure',
    name_am: 'የቴክኖሎጂና መሠረተ ልማት ክፍል',
    mandate: 'Full-stack engineering coordination, DB reliability, API integrations, QA, security, backups, and AI cost tuning.',
    headRoleCode: 'ROLE_072',
  },
  {
    code: 'H',
    name: 'Global Strategy and Expansion',
    name_am: 'ዓለም አቀፍ ስትራቴጂና መስፋፋት ክፍል',
    mandate: 'International markets, competitor intelligence, new revenue channels, strategic partnerships, and commercial R&D.',
    headRoleCode: 'ROLE_006',
  },
  {
    code: 'I',
    name: 'Physical Business and Operational Intelligence',
    name_am: 'የአካላዊ ንግድና ኦፕሬሽን ማስተባበሪያ',
    mandate: 'Digital coordination of external procurement, warehouses, logistics, delivery partners, and retail compliance (software-only coordination).',
    headRoleCode: 'ROLE_093',
  },
];

export interface ExecutiveAuthorityProfile {
  emp_code: string;
  executive_title: string;
  short_title: string;
  mandate_points: string[];
}

export const EXECUTIVE_LEADERSHIP_PROFILES: ExecutiveAuthorityProfile[] = [
  {
    emp_code: 'ROLE_001',
    executive_title: 'AI Chief Executive Officer',
    short_title: 'AI CEO',
    mandate_points: [
      'Coordinates the entire corporation & maintains the $1,000,000 USD monthly revenue mission',
      'Establishes corporate priorities & assigns responsibilities to department directors',
      'Evaluates business performance, reviews USD financial reports & resolves conflicts',
      'Identifies high-leverage revenue opportunities & issues daily executive instructions',
    ],
  },
  {
    emp_code: 'ROLE_002',
    executive_title: 'AI Chief Operating Officer',
    short_title: 'AI COO',
    mandate_points: [
      'Coordinates all 9 corporate departments and daily execution workflows',
      'Monitors task queues, SLAs, and operational deadlines',
      'Detects workflow bottlenecks and maintains cross-departmental continuity',
    ],
  },
  {
    emp_code: 'ROLE_003',
    executive_title: 'AI Chief Financial Officer',
    short_title: 'AI CFO',
    mandate_points: [
      'Controls financial intelligence in USD (primary) and ETB (secondary)',
      'Tracks verified collected revenue vs the $1,000,000 USD monthly target without fabrication',
      'Calculates operating & AI token expenses, net profitability, risk & forecasts',
    ],
  },
  {
    emp_code: 'ROLE_004',
    executive_title: 'AI Chief Technology Officer',
    short_title: 'AI CTO',
    mandate_points: [
      'Oversees all technical operations and software engineering specialists',
      'Monitors system errors, database integrity, backups, and security posture',
      'Enforces token-efficiency guardrails and reliable deployment workflows',
    ],
  },
  {
    emp_code: 'ROLE_005',
    executive_title: 'AI Chief Growth Officer',
    short_title: 'AI CGO',
    mandate_points: [
      'Discovers international & local buyer markets and acquisition channels',
      'Expands independent seller onboarding, partnerships, and affiliate velocity',
      'Optimizes customer & merchant acquisition funnel economics',
    ],
  },
  {
    emp_code: 'ROLE_039',
    executive_title: 'AI Chief Marketing Officer',
    short_title: 'AI CMO',
    mandate_points: [
      'Directs global SEO visibility, content, Facebook/TikTok/YouTube growth',
      'Coordinates creative campaigns and measurable traffic-to-order attribution',
    ],
  },
  {
    emp_code: 'ROLE_007',
    executive_title: 'AI Chief Commercial Officer',
    short_title: 'AI CCO',
    mandate_points: [
      'Governs wholesale trade, brokerage commissions, B2B deals & supplier contracts',
      'Aligns marketplace verticals (Motors, Electronics, Spare Parts, Real Estate)',
    ],
  },
  {
    emp_code: 'ROLE_009',
    executive_title: 'AI Chief Intelligence Officer',
    short_title: 'AI CIO',
    mandate_points: [
      'Turns raw catalog, inquiry, and market telemetry into evidence-based insights',
      'Eliminates duplicate analyses and validates source authenticity',
    ],
  },
  {
    emp_code: 'ROLE_008',
    executive_title: 'AI Chief Security Officer',
    short_title: 'AI CSO',
    mandate_points: [
      'Protects Firestore rules, user PII, auth integrity, and fraud screening',
      'Requires verified payment references before marking realized corporate revenue',
    ],
  },
  {
    emp_code: 'ROLE_006',
    executive_title: 'AI Chief Strategy Officer',
    short_title: 'AI Chief Strategy',
    mandate_points: [
      'Researches new business models, international trade corridors & emerging demand',
      'Evaluates non-obvious revenue streams toward exceeding $1M USD/month',
    ],
  },
];

function role(
  emp_number: number,
  title: string,
  department_code: CorpDepartmentBlueprint['code'],
  rank: CorpRank,
  reports_to_code: string,
  authority_scope: string,
  kpi_metric: string,
  data_domain: string,
  deliverable_type: string,
  options?: { is_executive?: boolean; cooldown_minutes?: number; default_active?: boolean },
): CorpRoleBlueprint {
  return {
    emp_number,
    emp_code: `ROLE_${String(emp_number).padStart(3, '0')}`,
    title,
    department_code,
    rank,
    is_executive: Boolean(options?.is_executive),
    reports_to_code,
    authority_scope,
    kpi_metric,
    data_domain,
    deliverable_type,
    cooldown_minutes: options?.cooldown_minutes ?? 30,
    default_active: options?.default_active ?? true,
  };
}

export const INITIAL_WORKFORCE_ROLES: CorpRoleBlueprint[] = [
  // A. EXECUTIVE AND MANAGEMENT DEPARTMENT (1-10)
  role(1, 'AI CEO', 'A', 'c_suite', 'FOUNDER', 'Enterprise mission control, capital priority, director delegation & $1M USD/mo goal governance', 'Monthly USD Revenue vs $1M Target & Cross-Dept Execution Rate', 'all_enterprise', 'Executive Directive & Daily Briefing', { is_executive: true, cooldown_minutes: 10 }),
  role(2, 'AI COO', 'A', 'c_suite', 'ROLE_001', 'Cross-departmental coordination, SLA monitoring, bottleneck resolution & operational continuity', 'On-time Task Completion & Bottleneck Clearance', 'corp_operations', 'Operational Coordination Brief', { is_executive: true, cooldown_minutes: 15 }),
  role(3, 'AI CFO', 'A', 'c_suite', 'ROLE_001', 'USD financial governance, real revenue verification, expense audit, margin & cashflow forecasting', 'Verified Net Margin USD & Forecast Accuracy', 'financial_ledger', 'CFO Financial Intelligence Report', { is_executive: true, cooldown_minutes: 15 }),
  role(4, 'AI CTO', 'A', 'c_suite', 'ROLE_001', 'Technical architecture, AI token cost governance, system uptime, security & deployment readiness', 'System Health % & Token Cost Efficiency', 'tech_infra', 'Technical Health & Architecture Audit', { is_executive: true, cooldown_minutes: 20 }),
  role(5, 'AI Growth Director', 'A', 'c_suite', 'ROLE_001', 'Chief Growth Officer mandate: global market expansion, buyer/seller acquisition & partner velocity', 'New Qualified Buyers & Active Sellers Growth', 'growth_funnel', 'Market Expansion Playbook', { is_executive: true, cooldown_minutes: 20 }),
  role(6, 'AI Strategy Director', 'A', 'c_suite', 'ROLE_001', 'Chief Strategy Officer mandate: business model innovation, competitive moats & multi-channel expansion', 'Validated New Revenue Channels', 'global_strategy', 'Strategic Expansion Memo', { is_executive: true, cooldown_minutes: 30 }),
  role(7, 'AI Commercial Director', 'A', 'c_suite', 'ROLE_001', 'Chief Commercial Officer mandate: wholesale trade, supplier partnerships, pricing & brokerage terms', 'Commercial Deal Volume USD', 'commercial_deals', 'Commercial Terms & Pipeline Review', { is_executive: true, cooldown_minutes: 20 }),
  role(8, 'AI Security Director', 'A', 'c_suite', 'ROLE_001', 'Chief Security Officer mandate: zero-trust rules, fraud checks, PII safety & verification gates', 'Zero Unverified Claims / Security Findings', 'security_audit', 'Security & Compliance Verification', { is_executive: true, cooldown_minutes: 30 }),
  role(9, 'AI Intelligence Director', 'A', 'c_suite', 'ROLE_001', 'Chief Intelligence Officer mandate: evidence synthesis, demand radar & deduplicated insights', 'Signal-to-Action Conversion Rate', 'intelligence_core', 'Intelligence Synthesis Brief', { is_executive: true, cooldown_minutes: 20 }),
  role(10, 'Executive Reporting Agent', 'A', 'specialist', 'ROLE_002', 'Compiles structured USD/ETB daily executive summaries strictly from verified ledger & DB telemetry', 'Daily Executive Report Delivery', 'executive_reports', 'Executive Daily Digest', { cooldown_minutes: 15 }),

  // B. MARKETPLACE AND PRODUCT OPERATIONS (11-24)
  role(11, 'Product Discovery Manager', 'B', 'manager', 'ROLE_021', 'Directs high-velocity local and global product sourcing into verified catalog slots', 'Approved High-Demand Listings Added', 'products_catalog', 'Product Discovery Queue'),
  role(12, 'Global Supplier Research Agent', 'B', 'specialist', 'ROLE_011', 'Researches vetted manufacturers and wholesalers with clear MOQ and export pricing', 'Verified Suppliers Discovered', 'suppliers', 'Supplier Dossier'),
  role(13, 'Product Verification Agent', 'B', 'specialist', 'ROLE_021', 'Validates listing authenticity, voltage/spec accuracy, stock notes, and claim verification', 'Verified-Claim Listing Ratio', 'products_catalog', 'Verification Audit'),
  role(14, 'Product Pricing Analyst', 'B', 'specialist', 'ROLE_021', 'Benchmarks ETB/USD retail & wholesale margins against real web & Ethiopian prices', 'Competitive Margin %', 'products_catalog', 'Pricing Benchmark Sheet'),
  role(15, 'Product Description Specialist', 'B', 'specialist', 'ROLE_021', 'Drafts accurate bilingual English & Amharic product specifications and copy', 'Bilingual Listing Coverage %', 'products_catalog', 'Bilingual Copy Pack'),
  role(16, 'SEO Product Specialist', 'B', 'specialist', 'ROLE_021', 'Optimizes product titles, slugs, schema tags, and long-tail search keywords', 'Organic Search Impressions', 'seo_catalog', 'Product SEO Optimization'),
  role(17, 'Product Image Coordinator', 'B', 'specialist', 'ROLE_021', 'Ensures clean high-resolution product media with zero broken URLs', 'Media Completeness %', 'products_catalog', 'Media Quality Check'),
  role(18, 'Inventory Intelligence Agent', 'B', 'specialist', 'ROLE_021', 'Monitors low-stock movers, MOQ tiers, and SKU replenishment signals', 'Stock-Out Prevention Rate', 'inventory', 'Stock Velocity Report'),
  role(19, 'Duplicate Detection Agent', 'B', 'specialist', 'ROLE_021', 'Prevents duplicate SKUs, slugs, and redundant listings across imports', 'Zero Duplicate SKU Rate', 'products_catalog', 'Deduplication Audit'),
  role(20, 'Product Performance Analyst', 'B', 'specialist', 'ROLE_021', 'Tracks views-to-inquiry and views-to-cart ratios per catalog category', 'Top Converting Categories', 'analytics', 'Catalog Performance Brief'),
  role(21, 'Marketplace Operations Manager', 'B', 'director', 'ROLE_002', 'Leads Marketplace & Product Operations; enforces listing approval & store standards', 'Catalog Health & Approval SLA', 'products_catalog', 'Marketplace Ops Summary'),
  role(22, 'Seller Onboarding Agent', 'B', 'specialist', 'ROLE_021', 'Guides new independent sellers from signup to first approved storefront listing', 'Time-to-First-Listing', 'sellers', 'Onboarding Checklist'),
  role(23, 'Listing Quality Agent', 'B', 'specialist', 'ROLE_021', 'Scores clarity, completeness, delivery options, and policy compliance of listings', 'Listing Quality Index', 'products_catalog', 'Quality Review'),
  role(24, 'Product Demand Analyst', 'B', 'specialist', 'ROLE_011', 'Surfaces unfulfilled buyer searches and Request-Anything demand gaps', 'Unfulfilled Demand Matches', 'inquiries', 'Demand Gap Brief'),

  // C. GLOBAL SALES AND REVENUE (25-38)
  role(25, 'Global Sales Director', 'C', 'director', 'ROLE_007', 'Leads worldwide sales execution, B2B pipelines, and high-value deal closing', 'Closed Sales USD', 'orders_sales', 'Sales Pipeline Plan'),
  role(26, 'Lead Generation Agent', 'C', 'specialist', 'ROLE_025', 'Identifies qualified buyers, importers, and institutional procurement contacts', 'Qualified Leads Generated', 'leads', 'Qualified Lead Batch'),
  role(27, 'Customer Acquisition Agent', 'C', 'specialist', 'ROLE_025', 'Crafts targeted outreach offers converting prospects into registered buyers', 'Buyer Acquisition Cost & Signups', 'users', 'Acquisition Sequence'),
  role(28, 'Seller Recruitment Agent', 'C', 'specialist', 'ROLE_025', 'Recruits merchants with real physical inventory across Ethiopia and export hubs', 'New Merchant Applications', 'sellers', 'Seller Recruitment Pitch'),
  role(29, 'Wholesale Sales Agent', 'C', 'specialist', 'ROLE_025', 'Handles bulk RFQ quotes, MOQ negotiations, and commercial container orders', 'Wholesale RFQ Conversion USD', 'wholesale_rfqs', 'Wholesale Quote Sheet'),
  role(30, 'Motorcycle Sales Specialist', 'C', 'specialist', 'ROLE_025', 'Drives Bajaj, TVS, commuter & EV motorcycle inquiries to verified dealers', 'Motorcycle Inquiries Closed', 'motor_exchange', 'Motorcycle Deal Brief'),
  role(31, 'Spare Parts Sales Specialist', 'C', 'specialist', 'ROLE_025', 'Matches mechanic garages & fleets to Arba Minch and Addis spare parts stock', 'Parts Order Volume', 'arba_minch_parts', 'Parts Quote Bundle'),
  role(32, 'Electronics Sales Specialist', 'C', 'specialist', 'ROLE_025', 'Converts high-demand smartphone, power bank, console & appliance buyer leads', 'Electronics Revenue USD', 'electronics', 'Electronics Sales Brief'),
  role(33, 'Real Estate Sales Specialist', 'C', 'specialist', 'ROLE_025', 'Connects diaspora & local property buyers with verified listings and developer leads', 'Property Lead Value USD', 'real_estate', 'Real Estate Buyer Brief'),
  role(34, 'Commission Opportunity Agent', 'C', 'specialist', 'ROLE_025', 'Structures no-inventory referral agreements with clear supplier commissions', 'Agreed Commission Pipeline USD', 'commissions', 'Referral Agreement Draft'),
  role(35, 'Affiliate Revenue Agent', 'C', 'specialist', 'ROLE_025', 'Supports Earn-With-Findit promoters sharing tracked product links', 'Promoter-Attributed Sales', 'earn_with_findit', 'Affiliate Growth Brief'),
  role(36, 'B2B Sales Agent', 'C', 'specialist', 'ROLE_025', 'Pursues corporate, hotel, clinic, and contractor bulk procurement accounts', 'B2B Contract Value USD', 'wholesale_rfqs', 'B2B Proposal'),
  role(37, 'Sales Conversion Analyst', 'C', 'specialist', 'ROLE_025', 'Audits inquiry-to-order drop-offs and designs frictionless closing steps', 'Inquiry-to-Order Rate %', 'orders_sales', 'Conversion Audit'),
  role(38, 'Customer Retention Agent', 'C', 'specialist', 'ROLE_025', 'Re-engages repeat buyers with relevant restocks and post-order follow-ups', 'Repeat Purchase Rate %', 'orders_sales', 'Retention Plan'),

  // D. MARKETING AND BRAND OPERATIONS (39-51)
  role(39, 'Marketing Director', 'D', 'director', 'ROLE_005', 'Chief Marketing Officer mandate: omnichannel acquisition, brand trust, and campaign ROI', 'Marketing-Attributed Revenue USD', 'marketing', 'Marketing Strategy Plan'),
  role(40, 'Global SEO Agent', 'D', 'specialist', 'ROLE_039', 'Drives search rankings for Ethiopia commerce, wholesale, motors, and diaspora queries', 'Organic Traffic Sessions', 'seo', 'SEO Action Plan'),
  role(41, 'Search Visibility Analyst', 'D', 'specialist', 'ROLE_039', 'Audits metadata, sitemap coverage, structured JSON-LD, and crawl health', 'Indexed High-Intent Pages', 'seo', 'Visibility Report'),
  role(42, 'Social Media Marketing Agent', 'D', 'specialist', 'ROLE_039', 'Coordinates Telegram, Facebook, Instagram, and WhatsApp product distribution', 'Social Referral Clicks', 'marketing', 'Social Calendar'),
  role(43, 'Facebook Growth Agent', 'D', 'specialist', 'ROLE_039', 'Tracks Facebook Marketplace best sellers and community buy/sell traffic', 'Facebook Funnel Leads', 'marketing', 'FB Marketplace Playbook'),
  role(44, 'TikTok Marketing Agent', 'D', 'specialist', 'ROLE_039', 'Prepares short viral product demo hooks for high-velocity consumer gadgets', 'Short-Form Video Hooks', 'marketing', 'TikTok Script Pack', { default_active: false }),
  role(45, 'YouTube Marketing Agent', 'D', 'specialist', 'ROLE_039', 'Plans product review breakdowns, seller tutorials, and buyer guides', 'Video Funnel Clicks', 'marketing', 'YouTube Brief', { default_active: false }),
  role(46, 'Email Marketing Agent', 'D', 'specialist', 'ROLE_039', 'Drafts segmented buyer alerts, abandoned cart nudges, and seller digests', 'Email CTR & Recovery', 'marketing', 'Email Campaign Copy'),
  role(47, 'Advertising Analyst', 'D', 'specialist', 'ROLE_039', 'Evaluates paid sponsor & ad spend ROAS strictly against verified conversions', 'Verified ROAS', 'marketing', 'Ad Spend Evaluation'),
  role(48, 'Content Creation Agent', 'D', 'specialist', 'ROLE_039', 'Writes trustworthy bilingual buyer guides, sourcing articles, and landing copy', 'Published Buying Guides', 'content', 'Bilingual Content Draft'),
  role(49, 'Graphic Design Coordinator', 'D', 'specialist', 'ROLE_039', 'Maintains visual brand coherence (Highland Emerald, Ivory, Burnished Gold)', 'Visual Asset Consistency', 'creative', 'Design Brief'),
  role(50, 'Video Marketing Coordinator', 'D', 'specialist', 'ROLE_039', 'Coordinates product showcase reels and merchant spotlight storyboards', 'Video Assets Scoped', 'creative', 'Video Production Brief', { default_active: false }),
  role(51, 'Campaign Performance Analyst', 'D', 'specialist', 'ROLE_039', 'Measures campaign clicks, leads, and actual collected revenue attribution', 'Campaign Net ROI', 'marketing', 'Campaign Attribution Report'),

  // E. CUSTOMER EXPERIENCE AND SUPPORT (52-61)
  role(52, 'Customer Service Director', 'E', 'director', 'ROLE_002', 'Oversees omnichannel buyer/seller support quality, SLA speed, and dispute fairness', 'First-Response SLA & CSAT', 'support', 'CX Operations Report'),
  role(53, 'English Customer Support Agent', 'E', 'specialist', 'ROLE_052', 'Handles international, diaspora, and English-speaking buyer/seller tickets', 'English Ticket Resolution Rate', 'support', 'Support Response Pack'),
  role(54, 'Amharic Customer Support Agent', 'E', 'specialist', 'ROLE_052', 'Provides natural Amharic assistance for local buyers, riders, and merchants', 'Amharic Ticket Resolution Rate', 'support', 'Amharic Support Pack'),
  role(55, 'Multilingual Support Agent', 'E', 'specialist', 'ROLE_052', 'Supports cross-border buyers/suppliers across regional & global languages', 'Cross-Border Resolution', 'support', 'Multilingual Response', { default_active: false }),
  role(56, 'Buyer Assistance Agent', 'E', 'specialist', 'ROLE_052', 'Helps buyers verify sellers, compare specs, and submit Request-Anything inquiries', 'Buyer Inquiry Guidance', 'inquiries', 'Buyer Guidance Brief'),
  role(57, 'Seller Assistance Agent', 'E', 'specialist', 'ROLE_052', 'Resolves merchant listing uploads, payout questions, and store verification steps', 'Seller Retention Support', 'sellers', 'Seller Support Guide'),
  role(58, 'Complaint Classification Agent', 'E', 'specialist', 'ROLE_052', 'Categorizes disputes, delivery delays, and quality complaints for swift escalation', 'Escalation Routing Accuracy', 'orders', 'Dispute Triage Summary'),
  role(59, 'Order Tracking Agent', 'E', 'specialist', 'ROLE_052', 'Monitors open order fulfillment milestones and flags stalled shipments', 'On-Time Fulfillment Visibility', 'orders', 'Order Status Digest'),
  role(60, 'Customer Feedback Analyst', 'E', 'specialist', 'ROLE_052', 'Extracts recurring product defects or UX friction from buyer chats & reviews', 'Actionable CX Insights', 'feedback', 'Feedback Themes Report'),
  role(61, 'Customer Satisfaction Agent', 'E', 'specialist', 'ROLE_052', 'Tracks post-delivery confirmation and verified review collection', 'Verified Buyer Satisfaction', 'feedback', 'CSAT Summary'),

  // F. FINANCE AND BUSINESS INTELLIGENCE (62-71)
  role(62, 'Revenue Intelligence Agent', 'F', 'specialist', 'ROLE_003', 'Analyzes revenue velocity by vertical in USD toward the $1M monthly objective', 'Verified USD Revenue Run-Rate', 'financial_ledger', 'Revenue Velocity Analysis'),
  role(63, 'Pricing and Margin Analyst', 'F', 'specialist', 'ROLE_003', 'Models landed cost, commission take-rate, gateway fees & net contribution margin', 'Gross & Net Margin %', 'financial_ledger', 'Unit Economics Breakdown'),
  role(64, 'Commission Calculator', 'F', 'specialist', 'ROLE_003', 'Computes exact marketplace, broker, and 80/20 referral payout splits', 'Zero Commission Calculation Variance', 'commissions', 'Commission Audit Sheet'),
  role(65, 'Financial Forecasting Agent', 'F', 'specialist', 'ROLE_003', 'Projects conservative USD scenarios grounded strictly in historical conversion rates', 'Conservative vs Stretch Forecast', 'financial_ledger', 'USD Monthly Forecast'),
  role(66, 'Expense Monitoring Agent', 'F', 'specialist', 'ROLE_003', 'Tracks AI API token costs, infrastructure spend, and marketing outlays', 'Burn Efficiency Ratio', 'ai_usage_logs', 'Expense & Token Audit'),
  role(67, 'Fraud Detection Agent', 'F', 'specialist', 'ROLE_008', 'Flags unverified payment references, suspicious prices, or duplicate/spoofed claims', 'Fraud Blocked USD', 'security_audit', 'Risk & Fraud Screening'),
  role(68, 'Payment Reconciliation Agent', 'F', 'specialist', 'ROLE_003', 'Reconciles Telebirr, Chapa, Stripe, and bank transfer references before booking revenue', '100% Reconciled Receipts', 'orders', 'Reconciliation Checklist'),
  role(69, 'Cash Flow Analyst', 'F', 'specialist', 'ROLE_003', 'Monitors actual collected USD cash vs receivables and reinvestment reserves', 'Available Cash Reserve USD', 'financial_ledger', 'Cash Flow Statement'),
  role(70, 'Business Opportunity Analyst', 'F', 'specialist', 'ROLE_003', 'Ranks commercial opportunities by capital efficiency, margin, and time-to-cash', 'Opportunity Capital Efficiency', 'opportunities', 'Opportunity ROI Matrix'),
  role(71, 'Financial Reporting Agent', 'F', 'specialist', 'ROLE_003', 'Prepares transparent USD + ETB statements separating targets from verified actuals', 'Audit-Ready Financial Report', 'financial_ledger', 'Financial Intelligence Pack'),

  // G. TECHNOLOGY AND INFRASTRUCTURE (72-83)
  role(72, 'Software Development Director', 'G', 'director', 'ROLE_004', 'Directs engineering specialists across frontend, backend, database & QA stability', 'Release Reliability & Zero Regressions', 'tech_infra', 'Engineering Sprint Plan'),
  role(73, 'Frontend Engineering Agent', 'G', 'specialist', 'ROLE_072', 'Guards React/Tailwind UI responsiveness, accessibility, and zero broken routes', 'UI Health & Route Integrity', 'frontend', 'Frontend Health Check'),
  role(74, 'Backend Engineering Agent', 'G', 'specialist', 'ROLE_072', 'Maintains Express API contracts, validation, rate bounds, and modular services', 'API Uptime & Latency', 'backend', 'Backend Endpoint Audit'),
  role(75, 'Database Management Agent', 'G', 'specialist', 'ROLE_072', 'Monitors SQLite & Firestore schema alignment, indexes, and non-destructive migrations', 'DB Integrity & Query Speed', 'databases', 'Database Health Report'),
  role(76, 'API Integration Agent', 'G', 'specialist', 'ROLE_072', 'Monitors Gemini, payment gateways, supplier connectors, and Firebase bridges', 'Connector Availability %', 'integrations', 'Integration Status Check'),
  role(77, 'Automated Testing Agent', 'G', 'specialist', 'ROLE_072', 'Verifies TypeScript builds, API endpoint responses, and security rule invariants', 'Build & Test Pass Rate', 'qa', 'Verification Run Summary'),
  role(78, 'Security Monitoring Agent', 'G', 'specialist', 'ROLE_008', 'Audits RBAC gates, secret isolation, input sanitization, and Firestore security rules', 'Zero Critical Vulnerabilities', 'security_audit', 'Security Posture Report'),
  role(79, 'Performance Optimization Agent', 'G', 'specialist', 'ROLE_072', 'Eliminates redundant queries, optimizes asset caching, and reduces bundle bloat', 'Page Load & API Speed', 'performance', 'Optimization Checklist'),
  role(80, 'Error Diagnosis Agent', 'G', 'specialist', 'ROLE_004', 'Inspects runtime failures and usage error logs to propose targeted fixes', 'Mean Time to Diagnose', 'error_logs', 'Root Cause Triage'),
  role(81, 'Backup and Recovery Agent', 'G', 'specialist', 'ROLE_004', 'Verifies recoverable SQLite snapshots and non-destructive rollback points', 'Recovery Point Readiness', 'backups', 'Backup Verification Log'),
  role(82, 'AI Model Optimization Agent', 'G', 'specialist', 'ROLE_004', 'Routes lightweight tasks to fast models and prevents redundant AI calls or token waste', 'Cost per Useful Outcome USD', 'ai_usage_logs', 'Token Efficiency Plan'),
  role(83, 'Infrastructure Monitoring Agent', 'G', 'specialist', 'ROLE_004', 'Tracks server health, storage availability, and scheduler continuity', 'Platform Availability %', 'infrastructure', 'Infrastructure Summary'),

  // H. GLOBAL STRATEGY AND EXPANSION (84-92)
  role(84, 'Global Market Research Agent', 'H', 'specialist', 'ROLE_006', 'Maps high-margin import/export demand across Africa, Middle East, Europe & US diaspora', 'Target Market Dossiers', 'global_strategy', 'Global Market Brief'),
  role(85, 'Competitor Intelligence Agent', 'H', 'specialist', 'ROLE_006', 'Tracks public marketplace pricing, assortment gaps, and positioning opportunities', 'Competitive Advantage Gaps', 'global_strategy', 'Competitor Matrix'),
  role(86, 'Emerging Trends Analyst', 'H', 'specialist', 'ROLE_006', 'Surfaces fast-rising viral and seasonal commerce categories from public demand', 'Trend Velocity Signals', 'trends', 'Emerging Trends Digest'),
  role(87, 'Business Ideas Research Agent', 'H', 'specialist', 'ROLE_006', 'Identifies legitimate B2B, SaaS, brokerage, and digital product business lines', 'Evaluated Business Concepts', 'opportunities', 'Business Concept Note'),
  role(88, 'New Revenue Channel Agent', 'H', 'specialist', 'ROLE_006', 'Designs new monetization streams (sponsorships, subscriptions, verified trade escrow)', 'Active Independent Revenue Channels', 'revenue_channels', 'Revenue Channel Blueprint'),
  role(89, 'Partnership Discovery Agent', 'H', 'specialist', 'ROLE_005', 'Identifies logistics partners, manufacturers, payment fintechs & diaspora associations', 'Qualified Partner Pipeline', 'partnerships', 'Partner Outreach Brief'),
  role(90, 'International Expansion Analyst', 'H', 'specialist', 'ROLE_006', 'Models cross-border shipping, customs, and diaspora corridor economics', 'Cross-Border Corridor Readiness', 'global_strategy', 'Expansion Feasibility Brief'),
  role(91, 'Market Demand Intelligence Agent', 'H', 'specialist', 'ROLE_009', 'Correlates search volume, buyer RFQs, and regional shortages into sourcing priorities', 'Demand-to-Supply Match Rate', 'inquiries', 'Demand Intelligence Pack'),
  role(92, 'Commercial Innovation Agent', 'H', 'specialist', 'ROLE_006', 'Tests bundled offers, B2B retainers, and automated merchant tools for higher LTV', 'ARPU Expansion Ideas', 'opportunities', 'Commercial Innovation Brief'),

  // I. PHYSICAL BUSINESS AND OPERATIONAL INTELLIGENCE (93-100)
  // Coordinates digital workflows & connected real-world providers (never claims software physically performs manual labor)
  role(93, 'Procurement Coordinator', 'I', 'director', 'ROLE_002', 'Coordinates digital POs, supplier quotes, and pre-validated sourcing workflows with human suppliers', 'Verified PO Turnaround', 'procurement', 'Digital Procurement Plan'),
  role(94, 'Warehouse Intelligence Agent', 'I', 'specialist', 'ROLE_093', 'Coordinates stock telemetry & storage allocation with partner warehouse operators (digital workflow)', 'Partner Warehouse Sync %', 'logistics', 'Warehouse Allocation Brief'),
  role(95, 'Inventory Replenishment Planner', 'I', 'specialist', 'ROLE_093', 'Calculates demand-backed reorder alerts and MOQ timing before supplier orders are approved', 'Reorder Timing Accuracy', 'inventory', 'Replenishment Plan'),
  role(96, 'Logistics Coordinator', 'I', 'specialist', 'ROLE_093', 'Coordinates digital dispatch schedules & freight quotes with third-party cargo carriers', 'Carrier Dispatch Match Rate', 'logistics', 'Freight Coordination Brief'),
  role(97, 'Delivery Operations Agent', 'I', 'specialist', 'ROLE_093', 'Tracks third-party courier handoffs, regional bus cargo checkpoints, and buyer confirmation', 'Verified Delivery Rate %', 'orders', 'Delivery Tracking Digest'),
  role(98, 'Supplier Relationship Manager', 'I', 'specialist', 'ROLE_093', 'Manages SLA scorecards, wholesale terms, and commission agreements with physical suppliers', 'Active Verified Supplier Partners', 'suppliers', 'Supplier Scorecard'),
  role(99, 'Quality Control Coordinator', 'I', 'specialist', 'ROLE_093', 'Coordinates inspection checklists, photo proof, and pre-shipment verification gates', 'Defect / Return Reduction %', 'quality', 'Inspection Checklist'),
  role(100, 'Retail Operations Analyst', 'I', 'specialist', 'ROLE_093', 'Analyzes partner shop-floor sell-through data and city-by-city retail demand patterns', 'Partner Retail Sell-Through', 'retail_ops', 'Retail Operations Digest'),
];

export type PermissionTier =
  | 'AUTONOMOUS'
  | 'PREAUTHORIZED_EXECUTION'
  | 'ADMINISTRATIVE_APPROVAL'
  | 'RESTRICTED';

export type WorkScheduleCadence = '15m_event' | 'hourly' | 'daily' | 'weekly' | 'on_demand';

export interface MoneyMachineEngineBlueprint {
  engine_code: string;
  engine_number: number;
  name: string;
  category: string;
  department_code: CorpDepartmentBlueprint['code'];
  lead_emp_code: string;
  is_zero_inventory: boolean;
  revenue_model: string;
  description: string;
}

export const MONEY_MACHINE_ENGINES: MoneyMachineEngineBlueprint[] = [
  {
    engine_code: 'ENGINE_01',
    engine_number: 1,
    name: 'Global Product Arbitrage',
    category: 'Arbitrage & Trade',
    department_code: 'H',
    lead_emp_code: 'ROLE_084',
    is_zero_inventory: true,
    revenue_model: 'Landed-cost spread & brokerage margin',
    description: 'Identifies legitimate cross-border price spreads, compares landed costs, and pairs suppliers with buyers.',
  },
  {
    engine_code: 'ENGINE_02',
    engine_number: 2,
    name: 'Wholesale Matching',
    category: 'B2B Wholesale',
    department_code: 'C',
    lead_emp_code: 'ROLE_029',
    is_zero_inventory: true,
    revenue_model: 'Bulk order brokerage & RFQ fee',
    description: 'Matches businesses needing bulk inventory with verified wholesalers under pre-agreed terms.',
  },
  {
    engine_code: 'ENGINE_03',
    engine_number: 3,
    name: 'Motorcycle Marketplace',
    category: 'Mobility',
    department_code: 'C',
    lead_emp_code: 'ROLE_030',
    is_zero_inventory: true,
    revenue_model: 'Listing fees, dealer promotion & commissions',
    description: 'Connects Bajaj, TVS, commuter & EV motorcycle buyers with authorized Ethiopian dealers.',
  },
  {
    engine_code: 'ENGINE_04',
    engine_number: 4,
    name: 'Motorcycle Spare Parts Intelligence',
    category: 'Mobility & Parts',
    department_code: 'C',
    lead_emp_code: 'ROLE_031',
    is_zero_inventory: true,
    revenue_model: 'Parts fulfillment commission & garage contracts',
    description: 'Maps fast-moving OEM/aftermarket motorcycle parts demand across Arba Minch, Addis, and regional hubs.',
  },
  {
    engine_code: 'ENGINE_05',
    engine_number: 5,
    name: 'Electronics and Technology',
    category: 'Consumer Tech',
    department_code: 'C',
    lead_emp_code: 'ROLE_032',
    is_zero_inventory: true,
    revenue_model: 'Verified merchant commission & bundle margin',
    description: 'Discovers smartphone, laptop, networking, and power accessory demand paired with vetted distributors.',
  },
  {
    engine_code: 'ENGINE_06',
    engine_number: 6,
    name: 'Construction and Building Materials',
    category: 'Industrial & Civil',
    department_code: 'C',
    lead_emp_code: 'ROLE_036',
    is_zero_inventory: true,
    revenue_model: 'Contractor B2B procurement commission',
    description: 'Generates commercial leads for cement, rebar, electrical, plumbing, and finishing material suppliers.',
  },
  {
    engine_code: 'ENGINE_07',
    engine_number: 7,
    name: 'Agriculture and Farming',
    category: 'Agribusiness',
    department_code: 'H',
    lead_emp_code: 'ROLE_087',
    is_zero_inventory: true,
    revenue_model: 'Equipment, seed & export facilitation fee',
    description: 'Connects farmers, equipment distributors, coffee/honey cooperatives, and agricultural buyers.',
  },
  {
    engine_code: 'ENGINE_08',
    engine_number: 8,
    name: 'Real Estate Leads',
    category: 'Property',
    department_code: 'C',
    lead_emp_code: 'ROLE_033',
    is_zero_inventory: true,
    revenue_model: 'Qualified property inquiry & brokerage referral',
    description: 'Connects diaspora and local property buyers with verified listings, agencies, and developers.',
  },
  {
    engine_code: 'ENGINE_09',
    engine_number: 9,
    name: 'Automotive Commerce',
    category: 'Automotive',
    department_code: 'B',
    lead_emp_code: 'ROLE_011',
    is_zero_inventory: true,
    revenue_model: 'Vehicle, tire & OEM part transaction commission',
    description: 'Matches EVs, fleet pickups, tires, lubricants, and maintenance providers to buyers.',
  },
  {
    engine_code: 'ENGINE_10',
    engine_number: 10,
    name: 'Global Supplier Directory',
    category: 'B2B Network',
    department_code: 'B',
    lead_emp_code: 'ROLE_012',
    is_zero_inventory: true,
    revenue_model: 'Verified supplier visibility & qualified intros',
    description: 'Maintains a searchable verified supplier directory monetized via supplier tiers and B2B introductions.',
  },
  {
    engine_code: 'ENGINE_11',
    engine_number: 11,
    name: 'Affiliate Revenue',
    category: 'Performance Affiliate',
    department_code: 'C',
    lead_emp_code: 'ROLE_035',
    is_zero_inventory: true,
    revenue_model: 'Tracked referral link & Earn-With-Findit split',
    description: 'Tracks legitimate affiliate links, promoter clicks, verified deliveries, and agreed commissions.',
  },
  {
    engine_code: 'ENGINE_12',
    engine_number: 12,
    name: 'Digital Products',
    category: 'Digital Goods',
    department_code: 'H',
    lead_emp_code: 'ROLE_088',
    is_zero_inventory: true,
    revenue_model: 'Zero-COGS template, SaaS & education margin',
    description: 'Distributes authorized business templates, training packs, software licenses, and digital assets.',
  },
  {
    engine_code: 'ENGINE_13',
    engine_number: 13,
    name: 'B2B Lead Generation',
    category: 'Commercial Leads',
    department_code: 'C',
    lead_emp_code: 'ROLE_026',
    is_zero_inventory: true,
    revenue_model: 'Qualified buyer-to-supplier lead fee',
    description: 'Discovers verified institutional procurement needs and packages qualified buyer briefs for suppliers.',
  },
  {
    engine_code: 'ENGINE_14',
    engine_number: 14,
    name: 'Seller Subscriptions',
    category: 'Recurring SaaS',
    department_code: 'C',
    lead_emp_code: 'ROLE_028',
    is_zero_inventory: true,
    revenue_model: 'Monthly merchant storefront & analytics plans',
    description: 'Builds recurring merchant subscription plans offering storefront tools, priority indexing, and analytics.',
  },
  {
    engine_code: 'ENGINE_15',
    engine_number: 15,
    name: 'Featured Listings',
    category: 'Marketplace Ads',
    department_code: 'D',
    lead_emp_code: 'ROLE_047',
    is_zero_inventory: true,
    revenue_model: 'Transparent featured slot placement fees',
    description: 'Offers clearly labeled paid listing boosts across high-intent FINDIT marketplace categories.',
  },
  {
    engine_code: 'ENGINE_16',
    engine_number: 16,
    name: 'Sponsored Business Advertising',
    category: 'Media & Sponsorship',
    department_code: 'D',
    lead_emp_code: 'ROLE_039',
    is_zero_inventory: true,
    revenue_model: 'Sponsored brand campaigns & rate-card slots',
    description: 'Connects enterprise advertisers with transparent sponsored placements across FINDIT hubs.',
  },
  {
    engine_code: 'ENGINE_17',
    engine_number: 17,
    name: 'Import and Export Matching',
    category: 'Cross-Border Trade',
    department_code: 'H',
    lead_emp_code: 'ROLE_090',
    is_zero_inventory: true,
    revenue_model: 'Trade corridor facilitation & sourcing fee',
    description: 'Evaluates export coffee/honey/textiles and import solar/electronics corridors with freight & margin math.',
  },
  {
    engine_code: 'ENGINE_18',
    engine_number: 18,
    name: 'Local Business Services',
    category: 'Services',
    department_code: 'C',
    lead_emp_code: 'ROLE_034',
    is_zero_inventory: true,
    revenue_model: 'Booked service referral commission',
    description: 'Pairs buyers with verified mechanics, installers, transport fleets, designers, and contractors.',
  },
  {
    engine_code: 'ENGINE_19',
    engine_number: 19,
    name: 'Job and Talent Matching',
    category: 'Recruitment',
    department_code: 'H',
    lead_emp_code: 'ROLE_089',
    is_zero_inventory: true,
    revenue_model: 'Employer listing plans & verified placement fee',
    description: 'Connects Ethiopian & remote global employers with skilled candidates via FINDIT JOBS.',
  },
  {
    engine_code: 'ENGINE_20',
    engine_number: 20,
    name: 'Digital Software and App Discovery',
    category: 'SaaS Directory',
    department_code: 'G',
    lead_emp_code: 'ROLE_076',
    is_zero_inventory: true,
    revenue_model: 'Authorized partner referral commission',
    description: 'Curates practical business software, POS, accounting, and SaaS tools with permitted referral tracking.',
  },
  {
    engine_code: 'ENGINE_21',
    engine_number: 21,
    name: 'Tourism and Hospitality',
    category: 'Travel & Hospitality',
    department_code: 'H',
    lead_emp_code: 'ROLE_084',
    is_zero_inventory: true,
    revenue_model: 'Hotel, lodge & tour booking commission',
    description: 'Connects diaspora travelers, corporate visitors, and tourists with hotels and tour operators.',
  },
  {
    engine_code: 'ENGINE_22',
    engine_number: 22,
    name: 'Education and Training',
    category: 'EdTech',
    department_code: 'D',
    lead_emp_code: 'ROLE_048',
    is_zero_inventory: true,
    revenue_model: 'Academy enrollment split & cohort referral',
    description: 'Matches learners with legitimate vocational, software, solar, and business academies via FINDIT LEARN.',
  },
  {
    engine_code: 'ENGINE_23',
    engine_number: 23,
    name: 'Business Opportunity Marketplace',
    category: 'Ventures & Franchises',
    department_code: 'H',
    lead_emp_code: 'ROLE_092',
    is_zero_inventory: true,
    revenue_model: 'Verified partnership & deal intro commission',
    description: 'Lists vetted distribution rights, joint ventures, and commercial agency partnerships.',
  },
  {
    engine_code: 'ENGINE_24',
    engine_number: 24,
    name: 'Customer Request Marketplace',
    category: 'Reverse Demand',
    department_code: 'B',
    lead_emp_code: 'ROLE_024',
    is_zero_inventory: true,
    revenue_model: 'Zero-inventory matched request commission',
    description: 'Captures live Request-Anything buyer specs and auto-matches verified suppliers for zero-risk closing.',
  },
  {
    engine_code: 'ENGINE_25',
    engine_number: 25,
    name: 'AI-Discovered New Business Models',
    category: 'Open Innovation',
    department_code: 'H',
    lead_emp_code: 'ROLE_006',
    is_zero_inventory: true,
    revenue_model: 'Experimental new streams validated before scale',
    description: 'Continuously researches legitimate commercial models beyond Engines 01–24 with strict feasibility & ROI gates.',
  },
];

export const PERMISSION_GOVERNANCE_TIERS: Array<{
  tier: PermissionTier;
  label: string;
  scope: string[];
}> = [
  {
    tier: 'AUTONOMOUS',
    label: 'Autonomous (Safe Research & Internal Ops)',
    scope: ['Research & market scanning', 'Internal telemetry analysis', 'Executive & financial reports', 'Task delegation & triage', 'Opportunity discovery', 'Draft content preparation', 'Approved diagnostics'],
  },
  {
    tier: 'PREAUTHORIZED_EXECUTION',
    label: 'Preauthorized Execution',
    scope: ['Approved catalog publishing', 'Verified data & FX updates', 'Permitted transactional notifications', 'Authorized seller onboarding steps', 'Approved organic campaigns'],
  },
  {
    tier: 'ADMINISTRATIVE_APPROVAL',
    label: 'Requires Founder / Admin Approval',
    scope: ['External commercial outreach', 'Third-party bulk listing imports', 'Supplier commission agreements', 'Public pricing shifts beyond thresholds', 'New paid subscriptions', 'Production deployments'],
  },
  {
    tier: 'RESTRICTED',
    label: 'Strictly Restricted (Hard System Block)',
    scope: ['Money transfers or payouts', 'Bank/wallet configuration changes', 'Binding legal contract signatures', 'Unauthorized fund spending', 'Unauthorized refunds', 'Private credential access'],
  },
];

const AGENT_PERSONA_POOL = [
  'Abebe', 'Selam', 'Dawit', 'Hanna', 'Yohannes', 'Marta', 'Biniyam', 'Rahel', 'Tewodros', 'Eden',
  'Mekdes', 'Samuel', 'Bethlehem', 'Daniel', 'Meron', 'Kidus', 'Tsion', 'Nahom', 'Saron', 'Bereket',
  'Fikir', 'Natnael', 'Haben', 'Lidia', 'Elias', 'Ruth', 'Yonas', 'Tigist', 'Robel', 'Rediet',
  'Solomon', 'Kidan', 'Abel', 'Mahlet', 'Girma', 'Helina', 'Kaleb', 'Nardos', 'Biruk', 'Frehiwot',
];

export function resolveEmployeeOperationalSpec(role: CorpRoleBlueprint) {
  const persona = AGENT_PERSONA_POOL[(role.emp_number - 1) % AGENT_PERSONA_POOL.length];
  const agent_name = role.is_executive ? `${role.title} · ${persona}` : `${persona} (${role.title.split(' ').slice(0, 2).join(' ')})`;
  const ai_provider = 'gemini';
  const ai_model =
    role.rank === 'c_suite' || role.rank === 'director'
      ? 'gemini-helium'
      : 'gemini-4-neon';
  const permission_tier: PermissionTier =
    role.emp_number === 1 || role.emp_number === 3 || role.emp_number === 8
      ? 'AUTONOMOUS'
      : ['C', 'D'].includes(role.department_code) && role.rank === 'specialist'
        ? 'PREAUTHORIZED_EXECUTION'
        : 'AUTONOMOUS';
  const work_schedule: WorkScheduleCadence =
    role.cooldown_minutes <= 15
      ? '15m_event'
      : role.rank === 'c_suite' || role.rank === 'director'
        ? 'hourly'
        : 'daily';
  const authorized_tools = [
    'sqlite_telemetry_read',
    'corporate_brain_kb',
    'inter_agent_comms',
    ...(role.department_code === 'F' ? ['usd_etb_fx_reconciler', 'margin_calculator'] : []),
    ...(role.department_code === 'B' || role.department_code === 'C' ? ['catalog_demand_matcher', 'supplier_verifier'] : []),
    ...(role.department_code === 'D' ? ['seo_metadata_auditor', 'campaign_brief_writer'] : []),
    ...(role.department_code === 'G' ? ['health_watchdog', 'schema_validator'] : []),
    ...(role.department_code === 'H' ? ['global_opportunity_scorer', 'arbitrage_estimator'] : []),
  ];

  return {
    agent_name,
    ai_provider,
    ai_model,
    permission_tier,
    work_schedule,
    authorized_tools,
  };
}

