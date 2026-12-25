import {
  Activity,
  Bot,
  Briefcase,
  Building2,
  Coins,
  Cpu,
  FileCheck2,
  FolderOpen,
  Globe,
  History,
  Home,
  Landmark,
  Layers,
  Map,
  Scale,
  Shield,
  Store,
  Tractor,
  Truck,
  Wallet,
} from 'lucide-react';
import type { ComponentType } from 'react';
import type { WealthAssetCategory, WealthWorkflowStage } from '../../services/firestorePropertyEmpire';

export type WealthSectionId =
  | 'my_properties'
  | 'property_acquisition'
  | 'global_scout'
  | 'land_development'
  | 'buildings_apartments'
  | 'commercial_properties'
  | 'agricultural_assets'
  | 'businesses_ownership'
  | 'vehicles_equipment'
  | 'financial_investments'
  | 'digital_ip'
  | 'rental_income'
  | 'asset_valuation'
  | 'ownership_docs'
  | 'legal_compliance'
  | 'asset_protection'
  | 'wealth_analytics'
  | 'acquisition_history'
  | 'ai_asset_guardian'
  | 'zero_cap_phase1'
  | 'acquisition_fund'
  | 'global_property_map'
  | 'activation_ops';

export interface WealthSectionMeta {
  id: WealthSectionId;
  num: string;
  label: string;
  shortLabel: string;
  group: 'portfolio' | 'asset_classes' | 'income_value' | 'legal_vault' | 'intelligence';
  icon: ComponentType<{ className?: string }>;
  subtitle: string;
  categoryFilter?: WealthAssetCategory;
}

export const WEALTH_GROUPS: Array<{ id: WealthSectionMeta['group']; title: string }> = [
  { id: 'portfolio', title: 'Portfolio & Acquisition' },
  { id: 'asset_classes', title: 'Asset Classes' },
  { id: 'income_value', title: 'Income & Valuation' },
  { id: 'legal_vault', title: 'Documentation & Protection' },
  { id: 'intelligence', title: 'Analytics & AI Guardian' },
];

export const WEALTH_SECTIONS: WealthSectionMeta[] = [
  {
    id: 'my_properties',
    num: '01',
    label: 'My Properties',
    shortLabel: 'My Properties',
    group: 'portfolio',
    icon: Home,
    subtitle: 'Permanent numbered asset register (001, 002, ...) separating legally acquired holdings from opportunities.',
  },
  {
    id: 'property_acquisition',
    num: '02',
    label: 'Property Acquisition',
    shortLabel: 'Acquisition',
    group: 'portfolio',
    icon: Layers,
    subtitle: '9-stage gated workflow requiring explicit owner authorization before purchase, transfer, or registration.',
  },
  {
    id: 'global_scout',
    num: '03',
    label: 'Global Real Estate Scout',
    shortLabel: 'Global Scout',
    group: 'portfolio',
    icon: Globe,
    subtitle: 'Worldwide verified discovery across free, low-cost, and premium classes. Target: 1+ qualified opportunity daily.',
  },
  {
    id: 'zero_cap_phase1',
    num: 'P1',
    label: 'Phase 1: Zero-Capital Deals',
    shortLabel: 'Zero-Cap Phase 1',
    group: 'portfolio',
    icon: Briefcase,
    subtitle: '12 no-capital entry pathways: marketing help, sourcing commissions, management partnerships, JVs & lease-management.',
  },
  {
    id: 'acquisition_fund',
    num: 'P2',
    label: 'Phase 2–3: Acquisition Fund',
    shortLabel: 'Acquisition Fund',
    group: 'portfolio',
    icon: Wallet,
    subtitle: 'Dedicated capital fund tracking actual cleared cash, pending commissions, taxes, reserves & adjustable 50% allocation plan.',
  },
  {
    id: 'global_property_map',
    num: 'P4',
    label: 'Phase 4–5: Global Map & Daily A–K',
    shortLabel: 'Map & Daily A–K',
    group: 'portfolio',
    icon: Map,
    subtitle: 'Global portfolio overview & daily A–K reporting checklist.',
  },
  {
    id: 'activation_ops',
    num: 'SYS',
    label: 'Activation, Tasks & Tests',
    shortLabel: 'Tasks & Audit',
    group: 'portfolio',
    icon: Activity,
    subtitle: 'Real diagnostics, shared Child 6/8–∞ task queue, scheduled ticks, Supabase revenue sync & [TEST] verifier.',
  },
  {
    id: 'land_development',
    num: '04',
    label: 'Land and Development Opportunities',
    shortLabel: 'Land & Dev',
    group: 'asset_classes',
    icon: Map,
    subtitle: 'Development plots and land-use rights. In Ethiopia, land is recorded strictly as leasehold/use rights, never freehold.',
    categoryFilter: 'land_development',
  },
  {
    id: 'buildings_apartments',
    num: '05',
    label: 'Buildings and Apartments',
    shortLabel: 'Buildings',
    group: 'asset_classes',
    icon: Building2,
    subtitle: 'Residential houses, villas, condominiums, and apartment units with independent building ownership tracking.',
    categoryFilter: 'buildings_apartments',
  },
  {
    id: 'commercial_properties',
    num: '06',
    label: 'Commercial Properties',
    shortLabel: 'Commercial',
    group: 'asset_classes',
    icon: Store,
    subtitle: 'Offices, retail shops, warehouses, workshops, and income-producing commercial buildings.',
    categoryFilter: 'commercial_property',
  },
  {
    id: 'agricultural_assets',
    num: '07',
    label: 'Agricultural Assets',
    shortLabel: 'Agricultural',
    group: 'asset_classes',
    icon: Tractor,
    subtitle: 'Farmland-use concessions, agribusiness operations, irrigation equipment, and storage assets.',
    categoryFilter: 'agricultural_asset',
  },
  {
    id: 'businesses_ownership',
    num: '08',
    label: 'Businesses and Company Ownership',
    shortLabel: 'Businesses',
    group: 'asset_classes',
    icon: Briefcase,
    subtitle: 'Operating businesses and equity stakes — distinguishing company legal ownership from owner beneficial shares.',
    categoryFilter: 'business_ownership',
  },
  {
    id: 'vehicles_equipment',
    num: '09',
    label: 'Vehicles and Equipment',
    shortLabel: 'Vehicles & Gear',
    group: 'asset_classes',
    icon: Truck,
    subtitle: 'Motorcycles, commercial vehicles, machinery, generators, and income-generating equipment.',
    categoryFilter: 'vehicles_equipment',
  },
  {
    id: 'financial_investments',
    num: '10',
    label: 'Financial and Investment Assets',
    shortLabel: 'Financial',
    group: 'asset_classes',
    icon: Landmark,
    subtitle: 'Verified savings instruments, fixed deposits, treasury bills, and regulated investment holdings.',
    categoryFilter: 'financial_investment',
  },
  {
    id: 'digital_ip',
    num: '11',
    label: 'Digital Assets and Intellectual Property',
    shortLabel: 'Digital & IP',
    group: 'asset_classes',
    icon: Cpu,
    subtitle: 'Domains, software platforms, trademarks, digital storefronts, and revenue-producing intellectual property.',
    categoryFilter: 'digital_ip',
  },
  {
    id: 'rental_income',
    num: '12',
    label: 'Rental Income',
    shortLabel: 'Rental Income',
    group: 'income_value',
    icon: Wallet,
    subtitle: 'Separate actual earned income account — strictly isolating received cash from projected estimates.',
  },
  {
    id: 'asset_valuation',
    num: '13',
    label: 'Asset Valuation',
    shortLabel: 'Valuation',
    group: 'income_value',
    icon: Coins,
    subtitle: 'Conservative acquisition cost vs independent market valuation, liabilities, and estimated net equity.',
  },
  {
    id: 'ownership_docs',
    num: '14',
    label: 'Ownership Documentation',
    shortLabel: 'Documents Vault',
    group: 'legal_vault',
    icon: FolderOpen,
    subtitle: 'Permanent PROPERTY & ASSETS/ folder hierarchy with 13 per-asset subfolders and SHA-256 verification metadata.',
  },
  {
    id: 'legal_compliance',
    num: '15',
    label: 'Legal and Compliance Verification',
    shortLabel: 'Legal & Compliance',
    group: 'legal_vault',
    icon: Scale,
    subtitle: 'Identity verification for ASCHENAKI TASSEW ANDARGE, Ethiopian leasehold rules, and encumbrance checks.',
  },
  {
    id: 'asset_protection',
    num: '16',
    label: 'Asset Protection',
    shortLabel: 'Protection',
    group: 'legal_vault',
    icon: Shield,
    subtitle: 'Insurance coverage tracking, title restrictions, liability exposure, maintenance obligations, and emergency pause.',
  },
  {
    id: 'wealth_analytics',
    num: '17',
    label: 'Wealth Growth Analytics',
    shortLabel: 'Analytics',
    group: 'intelligence',
    icon: Activity,
    subtitle: 'Portfolio allocation across asset classes, net equity balance, and realized vs projected cashflow metrics.',
  },
  {
    id: 'acquisition_history',
    num: '18',
    label: 'Acquisition History',
    shortLabel: 'History',
    group: 'intelligence',
    icon: History,
    subtitle: 'Immutable chronological record of opportunity discoveries, authorizations, asset numbering, and document filings.',
  },
  {
    id: 'ai_asset_guardian',
    num: '19',
    label: 'AI Asset Guardian',
    shortLabel: 'AI Guardian',
    group: 'intelligence',
    icon: Bot,
    subtitle: 'Ten specialized descendant AI roles and Daily Owner Intelligence Report — advisory only, zero autonomous spending.',
  },
];

export const ASSET_CATEGORY_LABELS: Record<WealthAssetCategory, { label: string; rootFolder: string }> = {
  land_development: { label: 'Land & Development', rootFolder: '02_LAND_AND_DEVELOPMENT' },
  buildings_apartments: { label: 'Buildings & Apartments', rootFolder: '01_REAL_ESTATE' },
  commercial_property: { label: 'Commercial Property', rootFolder: '03_COMMERCIAL_PROPERTIES' },
  agricultural_asset: { label: 'Agricultural Asset', rootFolder: '04_AGRICULTURAL_ASSETS' },
  business_ownership: { label: 'Business / Company Share', rootFolder: '05_BUSINESSES_AND_COMPANIES' },
  vehicles_equipment: { label: 'Vehicles & Equipment', rootFolder: '06_VEHICLES_AND_EQUIPMENT' },
  financial_investment: { label: 'Financial Investment', rootFolder: '07_FINANCIAL_INVESTMENTS' },
  digital_ip: { label: 'Digital Asset & IP', rootFolder: '08_DIGITAL_ASSETS_AND_IP' },
  other_verified: { label: 'Other Verified Asset', rootFolder: '00_MASTER_ASSET_REGISTER' },
};

export const WORKFLOW_STAGE_META: Record<
  WealthWorkflowStage,
  { step: number; requiresOwnerAuth: boolean; note: string }
> = {
  DISCOVERED: { step: 1, requiresOwnerAuth: false, note: 'Initial source logged. Not acquired.' },
  RESEARCHED: { step: 2, requiresOwnerAuth: false, note: 'Market context & 9-dimension economics drafted.' },
  VERIFIED: { step: 3, requiresOwnerAuth: false, note: 'Seller, source URL & title claims screened.' },
  VALUED: { step: 4, requiresOwnerAuth: false, note: 'Independent valuation & risk review recorded.' },
  APPROVED: { step: 5, requiresOwnerAuth: true, note: 'Explicit owner authorization required to proceed.' },
  PURCHASED: { step: 6, requiresOwnerAuth: true, note: 'Funds transferred & verified payment receipt filed.' },
  REGISTERED: { step: 7, requiresOwnerAuth: true, note: 'Official registry filing completed under legal owner.' },
  DOCUMENTED: { step: 8, requiresOwnerAuth: true, note: 'Permanent folder vault & SHA-256 checksums complete.' },
  MANAGED: { step: 9, requiresOwnerAuth: true, note: 'Active protection, maintenance & income monitoring.' },
};

export const GUARDIAN_TEN_ROLES: Array<{
  code: string;
  name: string;
  mandate: string;
  constraint: string;
}> = [
  { code: 'AG-01', name: 'Global Real Estate Scout', mandate: 'Surfaces undervalued residential, apartment, and commercial listings with source links.', constraint: 'Read-only discovery; zero offers or contact without approval.' },
  { code: 'AG-02', name: 'Ethiopia Land & Leasehold Analyst', mandate: 'Separates land-use/leasehold rights from private building ownership for Ethiopian assets.', constraint: 'Never classifies Ethiopian land as freehold.' },
  { code: 'AG-03', name: 'Free & Grant Opportunity Finder', mandate: 'Scouts legitimate public auctions, grants, partnerships, and zero-upfront rights.', constraint: 'Verifies eligibility rules and transferability.' },
  { code: 'AG-04', name: 'Cashflow & 9-Metric Underwriter', mandate: 'Computes initial capital, OpEx, revenue, profit, time-to-cash, and payback period.', constraint: 'Separates projected cashflow from received money.' },
  { code: 'AG-05', name: 'Title & Encumbrance Screener', mandate: 'Maintains checklist for disputes, liens, seller identity, and court/registry clearance.', constraint: 'Flags unverified assets; requires lawyer sign-off.' },
  { code: 'AG-06', name: 'Valuation & Equity Auditor', mandate: 'Compares acquisition cost, independent appraisal, liabilities, and net equity.', constraint: 'Uses conservative values; zero fabricated appreciation.' },
  { code: 'AG-07', name: 'Vault & Checksum Archivist', mandate: 'Organizes PROPERTY & ASSETS/ folders and 13 per-asset subfolders with SHA-256 hashes.', constraint: 'Metadata registry only; protects sensitive deeds.' },
  { code: 'AG-08', name: 'Tenancy & Income Tracker', mandate: 'Monitors lease renewals, actual rent collected, maintenance expenses, and arrears.', constraint: 'Counts only evidence-backed payments as realized.' },
  { code: 'AG-09', name: 'Asset Protection Sentinel', mandate: 'Tracks insurance expiry, taxes, legal restrictions, and physical inspection intervals.', constraint: 'Escalates overdue obligations immediately.' },
  { code: 'AG-10', name: 'Owner Governance Secretary', mandate: 'Prepares Daily Owner Report A–J and enforces explicit owner consent gates.', constraint: 'Cannot spend, sign, borrow, or register assets.' },
];

export const COMPLIANCE_CHECKLIST_ITEMS = [
  'Owner legal identity verified for ASCHENAKI TASSEW ANDARGE before preparing ownership deeds.',
  'Company legal ownership explicitly separated from owner personal shares / beneficial interest.',
  'Ethiopian land classified strictly as land-use / leasehold right (never freehold purchase).',
  'Independent licensed lawyer & registry title clearance completed with zero active disputes.',
  'Seller identity, authority to sell, and chain of previous ownership documented.',
  'Zero liens, unpaid tax encumbrances, mortgages, or stolen/illegal asset flags.',
  'GPS coordinates marked verified only after survey/deed confirmation (never guessed).',
  'Explicit owner authorization signed before spending, binding offers, loans, or transfers.',
];

export const FileCheckIcon = FileCheck2;
