import type { LanguageCode } from '../types/marketplace';

export const ETHIOPIAN_DISCOVERY_CITIES = [
  'Addis Ababa',
  'Arba Minch',
  'Hawassa',
  'Adama',
  'Bahir Dar',
  'Dire Dawa',
  'Other',
] as const;

export const MARKETPLACE_DICT = {
  en: {
    // Navigation
    navHome: 'Marketplace',
    navCategories: 'Categories',
    navMotors: 'Motors',
    navSell: 'Sell',
    navStorefront: 'Seller Storefront',
    navAccount: 'Account',
    navOrders: 'Orders',
    navWholesale: 'Wholesale',
    navLangToggle: 'አማ',
    // Auth
    signIn: 'Sign In',
    createAccount: 'Create Account',
    signOut: 'Sign Out',
    trackGuestOrder: 'Track Guest Order',
    buyerAccount: 'Buyer Account',
    sellerStorefront: 'Seller Storefront',
    emailLabel: 'Email Address',
    passwordLabel: 'Password',
    fullNameLabel: 'Full Name',
    phoneLabel: 'Ethiopian Phone (09... / 07...)',
    operatingCityLabel: 'Operating City',
    subCityLabel: 'Sub-City / Woreda',
    orderCodeLabel: 'Order Code (e.g. EF-2026-...)',
    orderContactLabel: 'Phone or Email used on order',
    findOrderBtn: 'Track Order',
    noOrderFound: 'No matching order was found for that order code and phone/email.',
    authMissingConfig: 'Cloud auth is not configured yet. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in Vercel.',
    // Filters & Discovery
    filterCity: 'City',
    allCities: 'All Cities',
    customCityPlaceholder: 'Enter custom city...',
    filterCategory: 'Category',
    allCategories: 'All Categories',
    filterPriceMin: 'Min ETB',
    filterPriceMax: 'Max ETB',
    filterCondition: 'Condition',
    allConditions: 'Any Condition',
    verifiedSellerOnly: 'Verified Sellers Only',
    liveListingsLabel: 'live listings',
    // Conditions
    condNew: 'Brand New',
    condLocallyUsed: 'Locally Used',
    condForeignUsed: 'Foreign Used',
    // Structured Attributes
    attrMake: 'Make',
    attrModel: 'Model',
    attrYear: 'Year',
    attrMileage: 'Mileage (km)',
    attrTransmission: 'Transmission',
    attrFuelType: 'Fuel Type',
    attrPlateCode: 'Plate Code',
    attrLibreStatus: 'Libre Status',
    libreClean: 'Clean Libre',
    libreInProgress: 'In Progress',
    librePending: 'Pending',
    attrWarranty: 'Warranty Status',
    attrSubCity: 'Sub-City',
    // Badges & Contact Actions
    verifiedSeller: 'Verified Seller',
    callSeller: 'Call',
    smsSeller: 'SMS',
    telegramSeller: 'Telegram',
    // Bulk Import & Uploads
    bulkImportTitle: 'CSV / JSON Bulk Import',
    bulkImportDesc: 'Validate rows, inspect errors, preview listings, and batch-insert directly into your cloud inventory.',
    compressingPhotos: 'Compressing for 3G/4G...',
    uploadSuccess: 'Uploaded & compressed',
    // Checkout & Tracking
    checkoutPlaceOrder: 'Place Order',
    orderConfirmedTitle: 'Order Saved Successfully',
    orderTrackHint: 'Save your order code to track status anytime under Track Guest Order.',
    // Escrow State Machine
    escrowPendingPayment: 'Pending Payment',
    escrowFundsHeld: 'Funds Held in Escrow',
    escrowInDelivery: 'In Delivery',
    escrowReleased: 'Released to Seller',
    escrowDisputed: 'Disputed (Held)',
    // Navigation Drawer Core & Labs
    drawerHomeMatcher: 'Home / Budget Matcher',
    drawerMotorExchange: 'Motor Exchange',
    drawerElectronics: 'Electronics',
    drawerHomeLiving: 'Home & Living',
    drawerCoffeeGoods: 'Coffee & Goods',
    drawerPostAd: 'Post Ad',
    drawerSaved: 'Saved',
    drawerLabsBeta: 'Labs / Beta',
    labsBetaSubtitle: 'Experimental AI & venture modules',
  },
  am: {
    // Navigation
    navHome: 'ገበያ',
    navCategories: 'ምድቦች',
    navMotors: 'ሞተርና መኪና',
    navSell: 'ይሽጡ',
    navStorefront: 'የሻጭ መደብር',
    navAccount: 'መለያ',
    navOrders: 'ትዕዛዞች',
    navWholesale: 'ጅምላ',
    navLangToggle: 'EN',
    // Auth
    signIn: 'ግባ',
    createAccount: 'መለያ ፍጠር',
    signOut: 'ውጣ',
    trackGuestOrder: 'የእንግዳ ትዕዛዝ ተከታተል',
    buyerAccount: 'የገዢ መለያ',
    sellerStorefront: 'የሻጭ መደብር',
    emailLabel: 'ኢሜይል አድራሻ',
    passwordLabel: 'የይለፍ ቃል',
    fullNameLabel: 'ሙሉ ስም',
    phoneLabel: 'ስልክ ቁጥር (09... / 07...)',
    operatingCityLabel: 'የሚሰሩበት ከተማ',
    subCityLabel: 'ክፍለ ከተማ / ወረዳ',
    orderCodeLabel: 'የትዕዛዝ ኮድ (ለምሳሌ EF-2026-...)',
    orderContactLabel: 'በትዕዛዙ የተጠቀሙት ስልክ ወይም ኢሜይል',
    findOrderBtn: 'ትዕዛዝ ፈልግ',
    noOrderFound: 'በዚህ የትዕዛዝ ኮድ እና ስልክ/ኢሜይል የተመዘገበ ትዕዛዝ አልተገኘም።',
    authMissingConfig: 'የክላውድ መግቢያ አልተዋቀረም። እባክዎ VITE_SUPABASE_URL እና VITE_SUPABASE_ANON_KEY ያስገቡ።',
    // Filters & Discovery
    filterCity: 'ከተማ',
    allCities: 'ሁሉም ከተሞች',
    customCityPlaceholder: 'ከተማ ይጻፉ...',
    filterCategory: 'ምድብ',
    allCategories: 'ሁሉም ምድቦች',
    filterPriceMin: 'ዝቅተኛ ብር',
    filterPriceMax: 'ከፍተኛ ብር',
    filterCondition: 'ሁኔታ',
    allConditions: 'ማንኛውም ሁኔታ',
    verifiedSellerOnly: 'የተረጋገጡ ሻጮች ብቻ',
    liveListingsLabel: 'ቀጥታ ማስታወቂያዎች',
    // Conditions
    condNew: 'አዲስ',
    condLocallyUsed: 'ሀገር ውስጥ ያገለገለ',
    condForeignUsed: 'ውጭ ያገለገለ',
    // Structured Attributes
    attrMake: 'አምራች',
    attrModel: 'ሞዴል',
    attrYear: 'ዓመት',
    attrMileage: 'ርቀት (ኪ.ሜ)',
    attrTransmission: 'ማርሽ',
    attrFuelType: 'የነዳጅ ዓይነት',
    attrPlateCode: 'የሰሌዳ ኮድ',
    attrLibreStatus: 'የሊብሬ ሁኔታ',
    libreClean: 'ንጹህ ሊብሬ',
    libreInProgress: 'በሂደት ላይ',
    librePending: 'በመጠባበቅ ላይ',
    attrWarranty: 'ዋስትና',
    attrSubCity: 'ክፍለ ከተማ',
    // Badges & Contact Actions
    verifiedSeller: 'የተረጋገጠ ሻጭ',
    callSeller: 'ይደውሉ',
    smsSeller: 'ኤስኤምኤስ',
    telegramSeller: 'ቴሌግራም',
    // Bulk Import & Uploads
    bulkImportTitle: 'CSV / JSON ጅምላ ጭነት',
    bulkImportDesc: 'መረጃዎችን አረጋግጠው፣ ስህተቶችን አይተው በአንድ ጊዜ ወደ ዳታቤዝ ያስገቡ።',
    compressingPhotos: 'ለ3G/4G እየተጨመቀ ነው...',
    uploadSuccess: 'ተጨምቆ ተሰቅሏል',
    // Checkout & Tracking
    checkoutPlaceOrder: 'ትዕዛዝ ላክ',
    orderConfirmedTitle: 'ትዕዛዙ በተሳካ ሁኔታ ተቀምጧል',
    orderTrackHint: 'ትዕዛዝዎን በማንኛውም ጊዜ ለመከታተል የትዕዛዝ ኮዱን ያስቀምጡ።',
    // Escrow State Machine
    escrowPendingPayment: 'ክፍያ በመጠባበቅ ላይ',
    escrowFundsHeld: 'ገንዘብ በኤስክሮ ተይዟል',
    escrowInDelivery: 'በማድረስ ሂደት ላይ',
    escrowReleased: 'ለሻጭ ተለቋል',
    escrowDisputed: 'ቅሬታ ቀርቧል (ተይዟል)',
    // Navigation Drawer Core & Labs
    drawerHomeMatcher: 'ዋና ገጽ / የበጀት መፈለጊያ',
    drawerMotorExchange: 'የሞተርና መኪና ገበያ',
    drawerElectronics: 'ኤሌክትሮኒክስ',
    drawerHomeLiving: 'የቤት ዕቃዎች',
    drawerCoffeeGoods: 'ቡና እና ምርቶች',
    drawerPostAd: 'ማስታወቂያ ይለጥፉ',
    drawerSaved: 'የተቀመጡ',
    drawerLabsBeta: 'ቤታ / ላብስ',
    labsBetaSubtitle: 'ሙከራዊ AI እና ንግድ ሞጁሎች',
  },
} satisfies Record<LanguageCode, Record<string, string>>;

export function getMarketplaceDict(lang: LanguageCode) {
  return MARKETPLACE_DICT[lang] || MARKETPLACE_DICT.en;
}

export function formatConditionLabel(raw: string | undefined | null, lang: LanguageCode): string {
  const dict = getMarketplaceDict(lang);
  const s = String(raw || '').trim().toLowerCase();
  if (s === 'new' || s === 'brand new') return dict.condNew;
  if (s === 'locally_used' || s === 'used - good' || s === 'used') return dict.condLocallyUsed;
  if (s === 'foreign_used' || s === 'like new' || s === 'refurbished') return dict.condForeignUsed;
  return String(raw || dict.condNew);
}

export function formatLibreStatusLabel(raw: string | undefined | null, lang: LanguageCode): string {
  const dict = getMarketplaceDict(lang);
  const s = String(raw || '').trim().toLowerCase();
  if (s === 'clean') return dict.libreClean;
  if (s === 'in-progress' || s === 'in_progress') return dict.libreInProgress;
  if (s === 'pending') return dict.librePending;
  return String(raw || '');
}

export function formatEscrowStatusLabel(raw: string | undefined | null, lang: LanguageCode): string {
  const dict = getMarketplaceDict(lang);
  const s = String(raw || '').trim().toLowerCase();
  if (s === 'funds_held' || s === 'held') return dict.escrowFundsHeld;
  if (s === 'in_delivery') return dict.escrowInDelivery;
  if (s === 'released') return dict.escrowReleased;
  if (s === 'disputed' || s === 'refunded') return dict.escrowDisputed;
  return dict.escrowPendingPayment;
}

export function isMotorCategorySlug(slug?: string | null): boolean {
  const s = String(slug || '').toLowerCase();
  return (
    s.includes('motor') ||
    s.includes('vehicle') ||
    s.includes('car') ||
    s.includes('auto') ||
    s.includes('bike')
  );
}
