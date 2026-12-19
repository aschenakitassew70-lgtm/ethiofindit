export interface DepartmentDefinition {
  key: string;
  label: string;
  labelAm: string;
  categorySlugs: string[];
  categorySlugsCsv: string;
  primaryCategorySlug: string;
  subdepartments: string[];
}

export const FINDIT_DEPARTMENTS: DepartmentDefinition[] = [
  {
    key: 'home-living',
    label: 'Home & Living',
    labelAm: 'የቤት ዕቃዎች',
    categorySlugs: ['home-appliances', 'furniture-interior', 'kitchen-household'],
    categorySlugsCsv: 'home-appliances,furniture-interior,kitchen-household',
    primaryCategorySlug: 'home-appliances',
    subdepartments: ['Appliances', 'Furniture', 'Kitchen & Dining', 'Lighting & Decor'],
  },
  {
    key: 'health-household',
    label: 'Health & Household',
    labelAm: 'ጤና እና የግል እንክብካቤ',
    categorySlugs: ['beauty-personal-care'],
    categorySlugsCsv: 'beauty-personal-care',
    primaryCategorySlug: 'beauty-personal-care',
    subdepartments: ['Skincare & Botanicals', 'Personal Care', 'Household Care', 'Wellness'],
  },
  {
    key: 'digital-products',
    label: 'Digital Products',
    labelAm: 'ዲጂታል ምርቶች',
    categorySlugs: ['digital-products'],
    categorySlugsCsv: 'digital-products',
    primaryCategorySlug: 'digital-products',
    subdepartments: ['Software & POS', 'Templates & Kits', 'Courses & Guides', 'Brand Assets'],
  },
  {
    key: 'electronics-pc',
    label: 'Electronics & PC',
    labelAm: 'ኤሌክትሮኒክስ እና ኮምፒውተር',
    categorySlugs: ['electronics-gadgets', 'smartphones-accessories', 'computers-technology', 'unique-gadgets'],
    categorySlugsCsv: 'electronics-gadgets,smartphones-accessories,computers-technology,unique-gadgets',
    primaryCategorySlug: 'electronics-gadgets',
    subdepartments: ['Smartphones', 'Laptops & PCs', 'Audio & Projectors', 'Accessories'],
  },
  {
    key: 'coffee-honey-wine',
    label: 'Coffee, Honey & Wine',
    labelAm: 'ቡና፣ ማር እና ወይን',
    categorySlugs: ['coffee-spices', 'agriculture-farming'],
    categorySlugsCsv: 'coffee-spices,agriculture-farming',
    primaryCategorySlug: 'coffee-spices',
    subdepartments: ['Specialty Coffee', 'Wild & White Honey', 'Rift Valley Wine', 'Spices & Produce'],
  },
  {
    key: 'vehicles-mobility',
    label: 'Vehicles & Mobility',
    labelAm: 'ተሽከርካሪዎች',
    categorySlugs: ['vehicles', 'automotive-motorcycle'],
    categorySlugsCsv: 'vehicles,automotive-motorcycle',
    primaryCategorySlug: 'vehicles',
    subdepartments: ['EV & Hybrid Cars', 'Motorcycles & Bajaj', 'Spare Parts', 'Bicycles & Scooters'],
  },
  {
    key: 'real-estate',
    label: 'Real Estate',
    labelAm: 'ሪል እስቴት',
    categorySlugs: ['real-estate'],
    categorySlugsCsv: 'real-estate',
    primaryCategorySlug: 'real-estate',
    subdepartments: ['Apartments', 'Villas & Homes', 'Commercial Spaces', 'Land & Plots'],
  },
  {
    key: 'industrial-solar',
    label: 'Industrial & Solar',
    labelAm: 'ኢንዱስትሪ እና ሶላር',
    categorySlugs: ['industrial-equipment', 'construction-materials', 'office-equipment'],
    categorySlugsCsv: 'industrial-equipment',
    primaryCategorySlug: 'industrial-equipment',
    subdepartments: ['Solar & Inverters', 'Agricultural Machinery', 'Power Tools', 'Construction'],
  },
  {
    key: 'handmade-crafts',
    label: 'Handmade Crafts',
    labelAm: 'የእጅ ጥበብ',
    categorySlugs: ['art-handmade'],
    categorySlugsCsv: 'art-handmade',
    primaryCategorySlug: 'art-handmade',
    subdepartments: ['Basketry & Weaving', 'Ceramics & Jebena', 'Wood & Leather', 'Paintings & Art'],
  },
  {
    key: 'fashion-textiles',
    label: 'Fashion & Textiles',
    labelAm: 'ፋሽን እና አልባሳት',
    categorySlugs: ['fashion-clothing', 'shoes-accessories'],
    categorySlugsCsv: 'fashion-clothing,shoes-accessories',
    primaryCategorySlug: 'fashion-clothing',
    subdepartments: ['Habesha Kemis', 'Scarves & Cotton', 'Footwear', 'Bags & Leather'],
  },
  {
    key: 'local-services',
    label: 'Local Services',
    labelAm: 'የአገር ውስጥ አገልግሎቶች',
    categorySlugs: ['local-services'],
    categorySlugsCsv: 'local-services',
    primaryCategorySlug: 'local-services',
    subdepartments: ['Solar & Electrical', 'Logistics & Delivery', 'Design & Tech', 'Tourism & Guiding'],
  },
];

export const FINDIT_PRIMARY_CITIES = [
  'Arba Minch',
  'Addis Ababa',
  'Hawassa',
  'Bahir Dar',
  'Adama',
  'Dire Dawa',
  'Mekelle',
  'Jimma',
  'Gondar',
] as const;

export const FINDIT_SOURCE_TYPES = [
  { value: 'seller_direct', label: 'Seller Direct' },
  { value: 'original', label: 'Original / Direct' },
  { value: 'partner_approved', label: 'Partner Approved' },
  { value: 'partner_import', label: 'Partner Batch Import' },
  { value: 'jiji_approved', label: 'Jiji Approved (Verified)' },
  { value: 'admin_manual', label: 'Admin Manual Entry' },
  { value: 'verified_discovery', label: 'Verified Discovery' },
  { value: 'seller_submitted', label: 'Seller Submitted' },
  { value: 'demo_sample', label: 'Demo Sample (Unverified)' },
] as const;

export function resolveDepartmentFromCategorySlug(slug: string, fallback = 'Home & Living'): string {
  const clean = String(slug || '').trim().toLowerCase();
  for (const dept of FINDIT_DEPARTMENTS) {
    if (dept.categorySlugs.includes(clean) || dept.key === clean || dept.label.toLowerCase() === clean) {
      return dept.label;
    }
  }
  return fallback;
}

export function resolveCategorySlugFromDepartment(departmentLabel: string): string {
  const clean = String(departmentLabel || '').trim().toLowerCase();
  const found = FINDIT_DEPARTMENTS.find(
    (d) => d.label.toLowerCase() === clean || d.key === clean || d.categorySlugs.includes(clean)
  );
  return found ? found.primaryCategorySlug : 'electronics-gadgets';
}

export function normalizeCityOrigin(city: string): string {
  const raw = String(city || '').trim();
  const lower = raw.toLowerCase();
  if (!raw) return 'Addis Ababa';
  if (lower.includes('arba minch') || lower.includes('arbaminch') || lower.includes('gamo')) return 'Arba Minch';
  if (lower.includes('addis')) return 'Addis Ababa';
  if (lower.includes('hawassa')) return 'Hawassa';
  if (lower.includes('bahir dar')) return 'Bahir Dar';
  if (lower.includes('adama') || lower.includes('nazret')) return 'Adama';
  if (lower.includes('dire dawa')) return 'Dire Dawa';
  if (lower.includes('mekelle') || lower.includes('mekele')) return 'Mekelle';
  if (lower.includes('jimma')) return 'Jimma';
  if (lower.includes('gondar')) return 'Gondar';
  if (lower.includes('ziway') || lower.includes('rift valley')) return 'Ziway / Rift Valley';
  if (lower.includes('mojo')) return 'Mojo';
  return raw;
}

export function parseAttributesObject(raw: unknown): Record<string, string> {
  if (!raw) return {};
  if (typeof raw === 'object' && !Array.isArray(raw)) {
    const out: Record<string, string> = {};
    for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
      const key = String(k || '').trim();
      const val = v === null || v === undefined ? '' : String(v).trim();
      if (key && val) out[key] = val;
    }
    return out;
  }
  if (Array.isArray(raw)) {
    const out: Record<string, string> = {};
    for (const entry of raw) {
      if (entry && typeof entry === 'object' && 'label' in entry && 'value' in entry) {
        const key = String((entry as { label: unknown }).label || '').trim();
        const val = String((entry as { value: unknown }).value || '').trim();
        if (key && val) out[key] = val;
      }
    }
    return out;
  }
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed || trimmed === '{}' || trimmed === '[]') return {};
    try {
      const parsed = JSON.parse(trimmed);
      return parseAttributesObject(parsed);
    } catch {
      return {};
    }
  }
  return {};
}

export function formatSourceTypeLabel(sourceType?: string): string {
  const clean = String(sourceType || '').trim().toLowerCase();
  const match = FINDIT_SOURCE_TYPES.find((s) => s.value === clean);
  if (match) return match.label;
  if (!clean) return 'Original / Direct';
  return clean.replace(/_/g, ' ').replace(/\b\w/g, (ch) => ch.toUpperCase());
}

export interface DepartmentBreakdown {
  total: number;
  available: number;
  newlyAdded7d: number;
  byCity: Record<string, number>;
  byCondition: Record<string, number>;
}

export interface LiveCatalogCounts {
  totalApproved: number;
  totalDiscoveryApproved: number;
  demoPendingCount?: number;
  byDepartment: Record<string, number>;
  byDepartmentSlug: Record<string, number>;
  byDepartmentCsv: Record<string, number>;
  departmentBreakdowns?: Record<string, DepartmentBreakdown>;
  byCity: Record<string, number>;
  bySourceType: Record<string, number>;
  byCondition: Record<string, number>;
  bySubdepartment: Record<string, number>;
  byCurrency: Record<string, number>;
  lastSyncedAt?: string;
  updatedAt: string;
}
