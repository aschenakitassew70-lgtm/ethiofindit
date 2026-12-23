import type { CurrencyCode, LanguageCode, Product } from '../types/marketplace';

export type JourneyStageKey =
  | 'discover'
  | 'understand'
  | 'compare'
  | 'convince'
  | 'choose'
  | 'purchase'
  | 'receive'
  | 'experience'
  | 'review'
  | 'return';

export type FunnelEventStage =
  | JourneyStageKey
  | 'abandon'
  | 'search'
  | 'product_view'
  | 'seller_inquiry'
  | 'qualified_lead'
  | 'checkout_start';

export type EmotionKey =
  | 'understood'
  | 'inspired'
  | 'appreciated'
  | 'excited'
  | 'respected'
  | 'satisfied';

export interface CustomerNeedInsight {
  rawQuery: string;
  detectedLanguage: LanguageCode;
  searchingFor: string[];
  matchedCategories: string[];
  problems: string[];
  maxBudgetEtb: number | null;
  preferredCity: string | null;
  desiredOutcomes: string[];
  purchaseBarriers: string[];
  alternatives: string[];
  keywords: string[];
}

export interface SolutionMatch {
  product: Product;
  fitReasons: string[];
  gaps: string[];
  withinBudget: boolean;
  cityMatch: boolean;
  score: number;
}

export interface ComparisonRow {
  productId: number;
  title: string;
  priceEtb: number;
  priceDeltaVsSelectedEtb: number;
  city: string;
  condition: string;
  sellerVerified: boolean;
  specCount: number;
  reviewLabel: string;
  stockLabel: string;
}

export interface PersuasivePresentation {
  product: Product;
  storyHeadline: string;
  storyScenario: string;
  sections: {
    customerProblem: string;
    proposedSolution: string;
    whyRelevant: string;
    strongestBenefits: string[];
    supportingEvidence: string[];
    alternativesComparison: ComparisonRow[];
    priceAndTotalCosts: {
      listedPriceEtb: number;
      savingsEtb: number | null;
      wholesaleUnitEtb: number | null;
      moq: number;
      deliveryNote: string;
      hiddenFeeNote: string;
      currencySummary: string;
    };
    whoBenefitsMost: string[];
    potentialLimitations: string[];
    clearNextStep: string;
  };
  honestyStatement: string;
}

export interface EmotionalCue {
  key: EmotionKey;
  title: string;
  message: string;
}

export interface SellerAuditResult {
  product: Product;
  readinessScore: number;
  checklist: Array<{ label: string; done: boolean; tip: string }>;
  suggestedTitle: string;
  suggestedDescriptionEn: string;
  suggestedDescriptionAm: string;
  photoGuidance: string[];
  pricingComparison: {
    peerCount: number;
    peerMinEtb: number | null;
    peerMedianEtb: number | null;
    peerMaxEtb: number | null;
    positionLabel: string;
  };
  sellingPoints: string[];
  promoCopyEn: string;
  promoCopyAm: string;
  recommendations: string[];
}

export interface JourneyStageMeta {
  key: JourneyStageKey;
  step: number;
  labelEn: string;
  labelAm: string;
  goalEn: string;
  goalAm: string;
  typicalObstacleEn: string;
  typicalObstacleAm: string;
  improvementEn: string;
  improvementAm: string;
}

export const CUSTOMER_JOURNEY_STAGES: JourneyStageMeta[] = [
  {
    key: 'discover',
    step: 1,
    labelEn: 'Discover',
    labelAm: 'ግኝት',
    goalEn: 'Visitor lands and sees solutions relevant to their real life.',
    goalAm: 'ጎብኚው ለእውነተኛ ፍላጎቱ ተስማሚ መፍትሄ ያያል።',
    typicalObstacleEn: 'Buyers who do not know exact product names leave early.',
    typicalObstacleAm: 'ትክክለኛ የምርት ስም የማያውቁ ገዢዎች ቀድመው ይወጣሉ።',
    improvementEn: 'Keep Smart Solutions problem search visible on the homepage.',
    improvementAm: 'የችግር-መር ፍለጋ (Smart Solutions) በዋና ገጽ ላይ ግልጽ ይሁን።',
  },
  {
    key: 'understand',
    step: 2,
    labelEn: 'Understand',
    labelAm: 'መረዳት',
    goalEn: 'Capture the real problem, budget, city, and desired outcome.',
    goalAm: 'እውነተኛውን ችግር፣ በጀት፣ ከተማና የሚፈለግ ውጤት መረዳት።',
    typicalObstacleEn: 'Search returns empty or overly technical listings.',
    typicalObstacleAm: 'ፍለጋ ባዶ ወይም ውስብስብ ዝርዝሮችን ይመልሳል።',
    improvementEn: 'Broaden bilingual EN/AM keyword synonyms and category matching.',
    improvementAm: 'በአማርኛ እና በእንግሊዝኛ የተለያዩ ተመሳሳይ ቃላትን ያካትቱ።',
  },
  {
    key: 'compare',
    step: 3,
    labelEn: 'Compare',
    labelAm: 'ማወዳደር',
    goalEn: 'Lay real alternatives side by side with price, condition, and verification.',
    goalAm: 'እውነተኛ አማራጮችን በዋጋ፣ ሁኔታ እና ማረጋገጫ ጎን ለጎን ማወዳደር።',
    typicalObstacleEn: 'Missing prices or specs prevent confident comparison.',
    typicalObstacleAm: 'የጎደለ ዋጋ ወይም ዝርዝር መረጃ ውሳኔን ያዘገያል።',
    improvementEn: 'Coach sellers to complete specs, city, and clear ETB pricing.',
    improvementAm: 'ሻጮች ዝርዝር መግለጫ፣ ከተማ እና ግልጽ ዋጋ እንዲያሟሉ ያግዙ።',
  },
  {
    key: 'convince',
    step: 4,
    labelEn: 'Convince',
    labelAm: 'ማሳመን',
    goalEn: 'Show honest benefits, evidence, total cost, and limitations.',
    goalAm: 'እውነተኛ ጥቅሞችን፣ ማስረጃዎችን፣ ጠቅላላ ወጪንና ገደቦችን በግልጽ ማሳየት።',
    typicalObstacleEn: 'Lack of buyer trust or vague, unverified seller claims.',
    typicalObstacleAm: 'የገዢ እምነት ማጣት ወይም ያልተረጋገጡ መግለጫዎች።',
    improvementEn: 'Use the 10-part honest presentation and flag unverified claims openly.',
    improvementAm: 'ባለ 10 ክፍል እውነተኛ መግለጫ ይጠቀሙና ያልተረጋገጠ መረጃን በግልጽ ይጠቁሙ።',
  },
  {
    key: 'choose',
    step: 5,
    labelEn: 'Choose',
    labelAm: 'ምርጫ',
    goalEn: 'Help the buyer confidently pick one fit or save a price alert.',
    goalAm: 'ገዢው በመተማመን አንድ ምርጫ እንዲወስን ወይም የዋጋ ማስጠንቀቂያ እንዲያስቀምጥ።',
    typicalObstacleEn: 'Price sits slightly above budget with no alternative offered.',
    typicalObstacleAm: 'ዋጋ ከበጀት ትንሽ ከፍ ማለቱና አማራጭ አለመታየቱ።',
    improvementEn: 'Surface lower-cost peers or allow one-click price drop alerts.',
    improvementAm: 'ተመጣጣኝ አማራጮችን ወይም የዋጋ ቅናሽ ማስጠንቀቂያ ያቅርቡ።',
  },
  {
    key: 'purchase',
    step: 6,
    labelEn: 'Purchase',
    labelAm: 'ግዢ',
    goalEn: 'Smooth contact, inquiry, or escrow-protected checkout completion.',
    goalAm: 'ቀላል ግንኙነት፣ ጥያቄ ወይም በኤስክሮው የተጠበቀ ግዢ መፈጸም።',
    typicalObstacleEn: 'Friction at checkout or unclear delivery/payment steps.',
    typicalObstacleAm: 'በክፍያ ሂደት መሰናክል ወይም ግልጽ ያልሆነ የማድረስ ሁኔታ።',
    improvementEn: 'Display total expected cost and direct seller confirmation upfront.',
    improvementAm: 'ጠቅላላ ወጪንና የሻጭ ማረጋገጫ ሂደትን በቅድሚያ ያሳዩ።',
  },
  {
    key: 'receive',
    step: 7,
    labelEn: 'Receive',
    labelAm: 'መረከብ',
    goalEn: 'Buyer receives the item as described with clear status tracking.',
    goalAm: 'ገዢው ምርቱን እንደተገለጸው በግልጽ ክትትል ይረከባል።',
    typicalObstacleEn: 'Mismatch between listing condition and delivered item.',
    typicalObstacleAm: 'በማስታወቂያውና በተረከበው ምርት መካከል ልዩነት።',
    improvementEn: 'Require real photos and honest condition descriptions before publishing.',
    improvementAm: 'ከመታተሙ በፊት እውነተኛ ፎቶዎች እና ግልጽ የሁኔታ መግለጫ ያስፈልጋል።',
  },
  {
    key: 'experience',
    step: 8,
    labelEn: 'Experience',
    labelAm: 'ልምድ',
    goalEn: 'Product solves the real-world problem reliably after delivery.',
    goalAm: 'ምርቱ ከተረከበ በኋላ የደንበኛውን እውነተኛ ችግር በአስተማማኝ ይፈታል።',
    typicalObstacleEn: 'Missing maintenance tips or spare-parts sourcing guidance.',
    typicalObstacleAm: 'የጥገና ምክር ወይም የመለዋወጫ እቃ አለማግኘት።',
    improvementEn: 'Link buyers directly to Arba Minch spare parts and reorder reminders.',
    improvementAm: 'ገዢዎችን ከመለዋወጫ ክፍል እና የድጋሚ ትእዛዝ አስታዋሽ ጋር ያገናኙ።',
  },
  {
    key: 'review',
    step: 9,
    labelEn: 'Review',
    labelAm: 'ግምገማ',
    goalEn: 'Collect authentic feedback from verified buyers to guide others.',
    goalAm: 'ለሌሎች ገዢዎች የሚረዳ እውነተኛ የደንበኛ ግምገማ መሰብሰብ።',
    typicalObstacleEn: 'Satisfied buyers rarely return to leave feedback unless invited.',
    typicalObstacleAm: 'ደስተኛ ገዢዎች ካልተጋበዙ ግምገማ አይጽፉም።',
    improvementEn: 'Prompt post-purchase review entry in the Return Engine tab.',
    improvementAm: 'በደንበኛ መመለሻ ክፍል ግልጽ የግምገማ ቅጽ ያቅርቡ።',
  },
  {
    key: 'return',
    step: 10,
    labelEn: 'Return',
    labelAm: 'መመለስ',
    goalEn: 'Earn repeat purchases via saved searches, alerts, and fair rewards.',
    goalAm: 'በተቀመጡ ፍለጋዎች፣ ማስጠንቀቂያዎችና ፍትሃዊ ሽልማቶች ተመላሽ ደንበኞችን ማፍራት።',
    typicalObstacleEn: 'No structured reminder or reward link after first purchase.',
    typicalObstacleAm: 'ከመጀመሪያው ግዢ በኋላ አስታዋሽ ወይም ሽልማት አለመኖር።',
    improvementEn: 'Keep reorder reminders and transparent funded loyalty rewards active.',
    improvementAm: 'የድጋሚ ትእዛዝ አስታዋሾችንና ግልጽ የሽልማት ሥርዓትን ያንቁ።',
  },
];

export const EXAMPLE_PROBLEM_PROMPTS: Array<{ en: string; am: string }> = [
  {
    en: 'I need a reliable motorcycle for rough Ethiopian roads within my budget of 180,000 ETB',
    am: 'ለጠጣር የኢትዮጵያ መንገዶች አስተማማኝ ሞተር ሳይክል በ180,000 ብር በጀት እፈልጋለሁ',
  },
  {
    en: 'Solar power backup for frequent electricity outages in Arba Minch under 45,000 ETB',
    am: 'በአርባ ምንጭ ለመብራት መቆራረጥ የሚሆን የፀሐይ ኃይል መፍትሄ ከ45,000 ብር በታች',
  },
  {
    en: 'Durable smartphone with long battery life for business and delivery riders under 25,000 ETB',
    am: 'ለንግድና ለማድረስ ስራ ረጅም ባትሪ ያለው ጠንካራ ስማርት ስልክ ከ25,000 ብር በታች',
  },
  {
    en: 'Reliable laptop for university study and remote work in Addis Ababa under 65,000 ETB',
    am: 'በአዲስ አበባ ለዩኒቨርሲቲ ትምህርትና ለኦንላይን ስራ የሚሆን ላፕቶፕ ከ65,000 ብር በታች',
  },
];

const ETHIOPIAN_CITY_PATTERNS: Array<{ name: string; terms: string[] }> = [
  { name: 'Addis Ababa', terms: ['addis', 'addis ababa', 'bole', 'piassa', 'merkato', 'አዲስ አበባ', 'አዲስ', 'ቦሌ', 'መርካቶ'] },
  { name: 'Arba Minch', terms: ['arba minch', 'arbaminch', 'gamo', 'አርባ ምንጭ', 'አርባምንጭ'] },
  { name: 'Hawassa', terms: ['hawassa', 'awassa', 'ሀዋሳ', 'ሐዋሳ'] },
  { name: 'Bahir Dar', terms: ['bahir dar', 'bahirdar', 'ባህር ዳር', 'ባሕር ዳር'] },
  { name: 'Adama', terms: ['adama', 'nazret', 'አዳማ', 'ናዝሬት'] },
  { name: 'Dire Dawa', terms: ['dire dawa', 'diredawa', 'ድሬዳዋ', 'ድሬ ዳዋ'] },
  { name: 'Mekelle', terms: ['mekelle', 'mekele', 'መቐለ', 'መቀሌ'] },
  { name: 'Jimma', terms: ['jimma', 'jimmah', 'ጅማ'] },
  { name: 'Gondar', terms: ['gondar', 'gonder', 'ጎንደር'] },
];

interface TopicRule {
  labelEn: string;
  labelAm: string;
  categorySlugs: string[];
  keywords: string[];
  problemEn: string;
  problemAm: string;
  outcomesEn: string[];
  outcomesAm: string[];
  alternativesEn: string[];
  alternativesAm: string[];
}

const TOPIC_RULES: TopicRule[] = [
  {
    labelEn: 'Motorcycles & Commuter Mobility',
    labelAm: 'ሞተር ሳይክሎች እና ትራንስፖርት',
    categorySlugs: ['motorcycles', 'motors', 'vehicles', 'auto', 'spare-parts', 'motor-parts'],
    keywords: ['motorcycle', 'motorbike', 'bike', 'bajaj', 'tvs', 'boxer', 'apache', 'lifan', 'yamaha', 'honda', 'tuktuk', 'three wheeler', 'ሞተር', 'ሞተር ሳይክል', 'ባጃጅ', 'ቦክሰር', 'አፓቼ'],
    problemEn: 'Reliable daily transport or delivery income across rough, hilly, or unpaved roads.',
    problemAm: 'በጠጣር፣ በተራራማ ወይም ባልተመቻቹ መንገዶች አስተማማኝ የዕለት ተዕለት መጓጓዣ ወይም የማድረስ ገቢ።',
    outcomesEn: ['Durability on rough roads', 'Easy spare-parts availability', 'Low fuel & repair costs'],
    outcomesAm: ['በጠጣር መንገድ ጥንካሬ', 'ቀላል የመለዋወጫ አቅርቦት', 'ዝቅተኛ የነዳጅና የጥገና ወጪ'],
    alternativesEn: ['Verified pre-owned commuter models', 'Lower-displacement fuel-saving bikes', 'Upgrading shocks/tires on an existing bike'],
    alternativesAm: ['የተረጋገጡ ያገለገሉ ሞተር ሳይክሎች', 'ነዳጅ ቆጣቢ አነስተኛ ሲሲ ሞተሮች', 'ባለው ሞተር ላይ ጎማና ሾክ አብዞርበር ማሻሻል'],
  },
  {
    labelEn: 'Motorcycle Spare Parts & Maintenance',
    labelAm: 'የሞተር መለዋወጫዎች እና ጥገና',
    categorySlugs: ['spare-parts', 'motor-parts', 'motorcycles', 'tools'],
    keywords: ['spare', 'part', 'brake', 'chain', 'tire', 'tyre', 'oil', 'filter', 'clutch', 'piston', 'headlight', 'battery', 'helm', 'መለዋወጫ', 'ፍሬን', 'ጎማ', 'ሰንሰለት', 'ዘይት', 'ባትሪ'],
    problemEn: 'Keeping a working motorcycle or bajaj running without costly downtime.',
    problemAm: 'ስራ ላይ ያለ ሞተር ሳይክል ወይም ባጃጅ ያለ ብዙ ማቋረጥ እንዲሰራ ማድረግ።',
    outcomesEn: ['Correct part fitment', 'Less vehicle downtime', 'Honest condition & price clarity'],
    outcomesAm: ['ትክክለኛ የክፍል መግጠም', 'አነስተኛ የስራ መቆራረጥ', 'ግልጽ ሁኔታ እና ዋጋ'],
    alternativesEn: ['Wholesale bundled maintenance kits', 'Original vs compatible replacement tiers'],
    alternativesAm: ['የጅምላ የጥገና ፓኬጆች', 'ኦሪጅናል ከተመጣጣኝ ተለዋጭ እቃዎች ጋር ማወዳደር'],
  },
  {
    labelEn: 'Solar & Backup Power Solutions',
    labelAm: 'የፀሐይ ኃይል እና ተጠባባቂ ኤሌክትሪክ',
    categorySlugs: ['solar', 'electronics', 'energy', 'home-appliances', 'appliances'],
    keywords: ['solar', 'inverter', 'power', 'generator', 'outage', 'blackout', 'panel', 'backup', 'ups', 'electricity', 'ፀሐይ', 'ሶላር', 'መብራት', 'ጀነሬተር', 'ኢንቨርተር', 'ባትሪ', 'ኃይል'],
    problemEn: 'Protecting home lighting, phones, shops, or appliances from power cuts.',
    problemAm: 'የቤት መብራት፣ ስልኮች፣ ሱቆች ወይም እቃዎች ከመብራት መቆራረጥ መጠበቅ።',
    outcomesEn: ['Uninterrupted power for essentials', 'Lower recurring fuel expenses', 'Expandable capacity over time'],
    outcomesAm: ['ለአስፈላጊ ነገሮች ያልተቋረጠ ኃይል', 'ቀጣይ የነዳጅ ወጪ መቀነስ', 'በጊዜ ሂደት ማስፋት መቻል'],
    alternativesEn: ['Smaller solar lighting kit to start', 'Portable power station vs full rooftop setup'],
    alternativesAm: ['በትንሽ የፀሐይ መብራት ኪት መጀመር', 'ተንቀሳቃሽ ባትሪ ከሙሉ የጣሪያ ሲስተም ጋር'],
  },
  {
    labelEn: 'Smartphones & Communication',
    labelAm: 'ስማርት ስልኮች እና መገናኛ',
    categorySlugs: ['phones', 'electronics', 'mobile', 'accessories'],
    keywords: ['phone', 'smartphone', 'android', 'iphone', 'samsung', 'tecno', 'infinix', 'redmi', 'xiaomi', 'battery', 'camera', 'tablet', 'ስልክ', 'ሞባይል', 'ሳምሰንግ', 'ቴክኖ', 'ኢንፊኒክስ'],
    problemEn: 'Staying connected for business, payments, navigation, or delivery work all day.',
    problemAm: 'ለንግድ፣ ለክፍያ፣ ለካርታ ወይም ለማድረስ ስራ ቀኑን ሙሉ ግንኙነት አለማቋረጥ።',
    outcomesEn: ['All-day battery reliability', 'Strong value per Birr', 'Clear warranty & seller verification'],
    outcomesAm: ['የሙሉ ቀን ባትሪ አስተማማኝነት', 'ለዋጋው ከፍተኛ ጥቅም', 'ግልጽ ዋስትና እና የተረጋገጠ ሻጭ'],
    alternativesEn: ['Refurbished flagship vs brand-new budget model', 'Adding a power bank to extend current phone life'],
    alternativesAm: ['ታድሶ የቀረበ ጠንካራ ስልክ ከአዲስ መካከለኛ ስልክ ጋር', 'ፓወር ባንክ በመጨመር ያለውን ስልክ መጠቀም'],
  },
  {
    labelEn: 'Laptops & Work/Study Gear',
    labelAm: 'ላፕቶፖች እና የስራ/ትምህርት መሳሪያዎች',
    categorySlugs: ['computers', 'laptops', 'electronics', 'office'],
    keywords: ['laptop', 'computer', 'pc', 'desktop', 'notebook', 'macbook', 'hp', 'dell', 'lenovo', 'study', 'university', 'remote work', 'coding', 'office', 'printer', 'ላፕቶፕ', 'ኮምፒውተር', 'ትምህርት', 'ስራ', 'ዩኒቨርሲቲ'],
    problemEn: 'Getting a dependable computer for study, business accounting, or remote income.',
    problemAm: 'ለትምህርት፣ ለንግድ ስራ ወይም ለኦንላይን ገቢ አስተማማኝ ኮምፒውተር ማግኘት።',
    outcomesEn: ['Smooth multitasking speed', 'Good battery & durability', 'Upgradeable RAM/storage'],
    outcomesAm: ['ፈጣን የስራ አፈጻጸም', 'ጥሩ ባትሪ እና ጥንካሬ', 'RAM/ማከማቻ ማሳደግ መቻል'],
    alternativesEn: ['Refurbished business-grade laptops', 'Desktop setup for fixed shop/office use'],
    alternativesAm: ['ታድሰው የቀረቡ የቢዝነስ ላፕቶፖች', 'ለቋሚ ቢሮ ወይም ሱቅ ዴስክቶፕ ኮምፒውተር'],
  },
  {
    labelEn: 'Home, Kitchen & Daily Essentials',
    labelAm: 'የቤት፣ ማዕድ ቤት እና የዕለት እቃዎች',
    categorySlugs: ['home', 'furniture', 'appliances', 'home-appliances', 'kitchen'],
    keywords: ['fridge', 'refrigerator', 'stove', 'oven', 'washing', 'blender', 'tv', 'television', 'sofa', 'bed', 'chair', 'table', 'kitchen', 'home', 'furniture', 'ፍሪጅ', 'ቲቪ', 'ሶፋ', 'አልጋ', 'ቤት', 'ማዕድ ቤት'],
    problemEn: 'Upgrading home comfort or saving time and electricity in daily chores.',
    problemAm: 'የቤት ምቾትን ማሻሻል ወይም በዕለት ተዕለት ስራ ጊዜና ኤሌክትሪክ መቆጠብ።',
    outcomesEn: ['Energy efficiency', 'Practical durability', 'Safe delivery within your city'],
    outcomesAm: ['ኃይል ቆጣቢነት', 'ረጅም ዕድሜ እና ጥንካሬ', 'በከተማዎ ደህንነቱ የተጠበቀ ማድረስ'],
    alternativesEn: ['Local craftsman alternatives', 'Energy-saving compact models'],
    alternativesAm: ['የአገር ውስጥ ባለሙያ ምርቶች', 'ኃይል ቆጣቢ አነስተኛ ሞዴሎች'],
  },
  {
    labelEn: 'Wholesale, Farming & Small Business Equipment',
    labelAm: 'ጅምላ፣ ግብርና እና አነስተኛ ንግድ መሳሪያዎች',
    categorySlugs: ['wholesale', 'agriculture', 'industrial', 'tools', 'business'],
    keywords: ['wholesale', 'bulk', 'shop', 'business', 'farm', 'agriculture', 'pump', 'water', 'machine', 'tool', 'equipment', 'ጅምላ', 'ንግድ', 'ሱቅ', 'ግብርና', 'ፓምፕ', 'ማሽን', 'መሳሪያ'],
    problemEn: 'Equipping a small business or farm to start earning revenue reliably.',
    problemAm: 'አነስተኛ ንግድ ወይም እርሻ በአስተማማኝ ገቢ እንዲያመነጭ ማሟላት።',
    outcomesEn: ['Lower unit cost via MOQ', 'Durable commercial build', 'Clear ROI expectations'],
    outcomesAm: ['በጅምላ ዝቅተኛ የነጠላ ዋጋ', 'ለንግድ ስራ ጠንካራ አሰራር', 'ግልጽ የገቢ ተመላሽ'],
    alternativesEn: ['Smaller starter quantity before bulk ordering', 'Compare local stock vs import lead time'],
    alternativesAm: ['ከጅምላ በፊት በትንሽ መጠን መጀመር', 'የአገር ውስጥ ክምችት ከውጪ ማስመጫ ጊዜ ጋር'],
  },
];

function containsEthiopic(text: string): boolean {
  return /[\u1200-\u137F]/.test(text);
}

export function parseBudgetEtb(query: string, usdRate = 125): number | null {
  const cleaned = query.replace(/,/g, '').toLowerCase();
  const usdMatch = cleaned.match(/\$?\s*(\d+(?:\.\d+)?)\s*(usd|dollar|dollars|\$)/i) || cleaned.match(/\$\s*(\d+(?:\.\d+)?)/);
  if (usdMatch) {
    const val = Number(usdMatch[1]);
    if (Number.isFinite(val) && val > 0) return Math.round(val * usdRate);
  }
  const kMatch = cleaned.match(/(\d+(?:\.\d+)?)\s*k\b/);
  if (kMatch) {
    const val = Number(kMatch[1]);
    if (Number.isFinite(val) && val > 0) return Math.round(val * 1000);
  }
  const etbMatch = cleaned.match(/(\d{3,8})\s*(etb|birr|ብር)?/i);
  if (etbMatch) {
    const val = Number(etbMatch[1]);
    if (Number.isFinite(val) && val >= 100) return Math.round(val);
  }
  return null;
}

export function understandCustomerNeed(
  rawQuery: string,
  fallbackLanguage: LanguageCode = 'en',
  usdRate = 125,
): CustomerNeedInsight {
  const query = rawQuery.trim();
  const lower = query.toLowerCase();
  const detectedLanguage: LanguageCode = containsEthiopic(query) ? 'am' : fallbackLanguage;
  const isAm = detectedLanguage === 'am';

  const maxBudgetEtb = parseBudgetEtb(query, usdRate);

  let preferredCity: string | null = null;
  for (const city of ETHIOPIAN_CITY_PATTERNS) {
    if (city.terms.some((term) => lower.includes(term))) {
      preferredCity = city.name;
      break;
    }
  }

  const matchedTopics = TOPIC_RULES.filter((rule) =>
    rule.keywords.some((kw) => lower.includes(kw.toLowerCase())),
  );

  const tokens = lower
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 2 && !['the', 'and', 'for', 'with', 'need', 'want', 'find', 'under', 'within', 'budget', 'my', 'in', 'to', 'of', 'a', 'an', 'etb', 'birr', 'usd', 'reliable', 'good', 'best', 'buy', 'እፈልጋለሁ', 'በጀት', 'ብር', 'ለ', 'ላይ', 'ውስጥ'].includes(t));

  const problems: string[] = [];
  const desiredOutcomes: string[] = [];
  const alternatives: string[] = [];
  const searchingFor: string[] = [];
  const matchedCategories: string[] = [];

  for (const topic of matchedTopics) {
    searchingFor.push(isAm ? topic.labelAm : topic.labelEn);
    problems.push(isAm ? topic.problemAm : topic.problemEn);
    desiredOutcomes.push(...(isAm ? topic.outcomesAm : topic.outcomesEn));
    alternatives.push(...(isAm ? topic.alternativesAm : topic.alternativesEn));
    matchedCategories.push(...topic.categorySlugs);
  }

  // Contextual pain points
  if (/rough|unpaved|rural|hill|mud|gravel|ጠጣር|ገጠር|ተራራ|መንገድ/.test(lower)) {
    problems.push(isAm ? 'ያልተመቻቹና ጠጣር መንገዶችን የሚቋቋም ጥንካሬ ያስፈልጋል።' : 'Must handle rough, hilly, or unpaved Ethiopian road conditions.');
    desiredOutcomes.push(isAm ? 'ጠንካራ ሻሲና የእገዳ (suspension) ጥንካሬ' : 'High durability and shock resilience');
  }
  if (/outage|blackout|power cut|መብራት|መቆራረጥ/.test(lower)) {
    problems.push(isAm ? 'ተደጋጋሚ የመብራት መቆራረጥ ስራና ኑሮን እያስተጓጎለ ነው።' : 'Frequent power interruptions disrupting daily life or work.');
  }
  if (/cheap|budget|afford|under|within|በጀት|ቅናሽ|ተመጣጣኝ|ከ.*በታች/.test(lower) || maxBudgetEtb !== null) {
    desiredOutcomes.push(isAm ? 'ከበጀት ያልበለጠ እውነተኛ ጠቅላላ ዋጋ' : 'Clear total cost that respects your stated budget');
  }
  if (/business|income|delivery|work|earning|ንግድ|ገቢ|ስራ|ማድረስ/.test(lower)) {
    desiredOutcomes.push(isAm ? 'ገቢ ለማመንጨት አስተማማኝ የስራ ሰዓት' : 'Dependable uptime for work or income generation');
  }

  if (searchingFor.length === 0) {
    searchingFor.push(query || (isAm ? 'የተስማማ የገበያ መፍትሄ' : 'Best-fit marketplace solution'));
  }
  if (problems.length === 0) {
    problems.push(
      isAm
        ? 'ከበጀትና ከፍላጎት ጋር የሚስማማ አስተማማኝ እና የተረጋገጠ ምርት መምረጥ።'
        : 'Finding a trustworthy, well-priced listing that truly fits your stated need without wasting money.',
    );
  }
  if (desiredOutcomes.length === 0) {
    desiredOutcomes.push(
      isAm ? 'ግልጽ ዋጋ፣ እውነተኛ መረጃ እና የተረጋገጠ ሻጭ' : 'Honest specs, fair pricing, and verified seller clarity',
    );
  }
  if (alternatives.length === 0) {
    alternatives.push(
      isAm ? 'በተመሳሳይ ምድብ ያገለገሉ ወይም በተለያየ ከተማ የሚገኙ ዝርዝሮችን ማወዳደር' : 'Comparing verified local vs used/refurbished alternatives in the same category',
    );
  }

  const purchaseBarriers: string[] = isAm
    ? [
        'የሻጭ ማረጋገጫና የምርት እውነተኛ ሁኔታ እርግጠኛ አለመሆን',
        'የማድረሻ ወይም ተጨማሪ ወጪዎች ግልጽ አለመሆን',
        'በቂ ዝርዝር መግለጫ ወይም የገዢ ግምገማ አለመኖር',
      ]
    : [
        'Uncertainty about seller verification and actual item condition',
        'Unclear delivery or extra setup/registration costs beyond sticker price',
        'Incomplete specs, missing photos, or zero verified buyer reviews yet',
      ];

  return {
    rawQuery: query,
    detectedLanguage,
    searchingFor: Array.from(new Set(searchingFor)),
    matchedCategories: Array.from(new Set(matchedCategories)),
    problems: Array.from(new Set(problems)),
    maxBudgetEtb,
    preferredCity,
    desiredOutcomes: Array.from(new Set(desiredOutcomes)).slice(0, 4),
    purchaseBarriers,
    alternatives: Array.from(new Set(alternatives)).slice(0, 3),
    keywords: Array.from(new Set(tokens)),
  };
}

export function matchProductsToNeed(
  products: Product[],
  need: CustomerNeedInsight,
  limitCount = 6,
): SolutionMatch[] {
  const isAm = need.detectedLanguage === 'am';

  const scored: SolutionMatch[] = products
    .filter((p) => p.approval_status === 'approved' || !p.approval_status)
    .map((product) => {
      const hay = [
        product.title,
        product.title_am || '',
        product.brand,
        product.model || '',
        product.category_slug,
        product.category_name || '',
        product.subcategory || '',
        product.department || '',
        product.description || '',
        product.description_am || '',
        product.city || '',
      ]
        .join(' ')
        .toLowerCase();

      let score = 0;
      const fitReasons: string[] = [];
      const gaps: string[] = [];

      const catMatch = need.matchedCategories.some(
        (slug) =>
          product.category_slug?.toLowerCase().includes(slug) ||
          (product.department || '').toLowerCase().includes(slug.replace(/-/g, ' ')) ||
          (product.subcategory || '').toLowerCase().includes(slug.replace(/-/g, ' ')),
      );
      if (catMatch) {
        score += 36;
        fitReasons.push(isAm ? 'ከምድብ ፍላጎትዎ ጋር ይስማማል' : `Matches ${product.category_name || product.category_slug}`);
      }

      let kwHits = 0;
      for (const kw of need.keywords) {
        if (kw.length >= 3 && hay.includes(kw)) {
          kwHits += 1;
        }
      }
      if (kwHits > 0) {
        score += Math.min(40, kwHits * 11);
        fitReasons.push(
          isAm ? `ከፍለጋ ቃላትዎ ${kwHits} ተዛማጅነት ተገኝቷል` : `Matches ${kwHits} keyword${kwHits > 1 ? 's' : ''} from your request`,
        );
      }

      const cityMatch = need.preferredCity
        ? (product.city || '').toLowerCase().includes(need.preferredCity.toLowerCase())
        : false;
      if (need.preferredCity) {
        if (cityMatch) {
          score += 18;
          fitReasons.push(isAm ? `በ${product.city} ይገኛል` : `Available locally in ${product.city}`);
        } else {
          gaps.push(isAm ? `በ${product.city || 'ሌላ ከተማ'} ነው — ማድረስ ያረጋግጡ` : `Located in ${product.city || 'another city'} — confirm delivery`);
        }
      }

      let withinBudget = true;
      if (need.maxBudgetEtb !== null) {
        if (product.price_etb > 0 && product.price_etb <= need.maxBudgetEtb) {
          score += 22;
          withinBudget = true;
          const margin = need.maxBudgetEtb - product.price_etb;
          fitReasons.push(
            isAm
              ? `በበጀትዎ ውስጥ (ከበጀት ${margin.toLocaleString('en-US')} ብር ያነሰ)`
              : `Within budget (${margin.toLocaleString('en-US')} ETB remaining)`,
          );
        } else if (product.price_etb > need.maxBudgetEtb && product.price_etb <= need.maxBudgetEtb * 1.15) {
          score += 8;
          withinBudget = false;
          gaps.push(
            isAm
              ? `ከበጀትዎ በ${(product.price_etb - need.maxBudgetEtb).toLocaleString('en-US')} ብር ይበልጣል`
              : `${(product.price_etb - need.maxBudgetEtb).toLocaleString('en-US')} ETB above stated budget`,
          );
        } else {
          withinBudget = false;
          score -= 10;
          gaps.push(isAm ? 'ከተጠቀሰው በጀት በላይ ነው' : 'Above your stated budget');
        }
      }

      if (product.seller_verified) {
        score += 10;
        fitReasons.push(isAm ? 'የተረጋገጠ ሻጭ' : 'Verified seller account');
      } else {
        gaps.push(isAm ? 'ሻጭ ገና አልተረጋገጠም — ከክፍያ በፊት ያረጋግጡ' : 'Seller not yet verified — inspect before paying');
      }

      if (product.review_count > 0 && product.avg_rating > 0) {
        score += Math.min(8, product.avg_rating * 1.5);
        fitReasons.push(
          isAm
            ? `እውነተኛ ደረጃ: ${product.avg_rating.toFixed(1)} (${product.review_count} ግምገማ)`
            : `Buyer rating: ${product.avg_rating.toFixed(1)}/5 (${product.review_count} reviews)`,
        );
      } else {
        gaps.push(isAm ? 'እስካሁን የገዢ ግምገማ የለውም' : 'No verified buyer reviews recorded yet');
      }

      if ((product.specs || []).length >= 3) {
        score += 4;
      } else {
        gaps.push(isAm ? 'ዝርዝር ስፔሲፊኬሽን ያልተሟላ ነው' : 'Limited specifications — ask seller to confirm');
      }

      return {
        product,
        fitReasons,
        gaps,
        withinBudget,
        cityMatch,
        score,
      };
    });

  // Sort strictly by honest relevance score, tie-breaking by verification & lower price
  const positiveMatches = scored.filter((s) => s.score > 0);
  const pool = positiveMatches.length > 0 ? positiveMatches : scored.slice(0, limitCount);

  return pool
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      if (a.product.seller_verified !== b.product.seller_verified) {
        return a.product.seller_verified ? -1 : 1;
      }
      return a.product.price_etb - b.product.price_etb;
    })
    .slice(0, limitCount);
}

export function formatEtbCurrencySummary(
  priceEtb: number,
  rates: Record<CurrencyCode, number>,
): string {
  const usdRate = rates.USD || 0.008;
  const eurRate = rates.EUR || 0.0074;
  const usd = priceEtb * usdRate;
  const eur = priceEtb * eurRate;
  return `${Math.round(priceEtb).toLocaleString('en-US')} ETB · ≈ $${usd.toFixed(0)} USD · ≈ €${eur.toFixed(0)} EUR`;
}

export function buildPersuasivePresentation(
  product: Product,
  allProducts: Product[],
  need: CustomerNeedInsight | null,
  language: LanguageCode,
  rates: Record<CurrencyCode, number>,
): PersuasivePresentation {
  const isAm = language === 'am';
  const displayTitle = isAm && product.title_am ? product.title_am : product.title;

  // Strict factual benefits extracted from real product fields only
  const strongestBenefits: string[] = [];
  if (product.condition) {
    strongestBenefits.push(
      isAm ? `የተመዘገበ ሁኔታ: ${product.condition}` : `Listed condition: ${product.condition}`,
    );
  }
  if (product.city) {
    strongestBenefits.push(
      isAm ? `መገኛ ከተማ: ${product.city}` : `Located in ${product.city} for direct inspection or local dispatch`,
    );
  }
  for (const spec of (product.specs || []).slice(0, 4)) {
    strongestBenefits.push(`${spec.label}: ${spec.value}`);
  }
  if (product.delivery_options) {
    strongestBenefits.push(
      isAm ? `ማድረሻ: ${product.delivery_options}` : `Delivery option listed: ${product.delivery_options}`,
    );
  }
  if (product.old_price_etb && product.old_price_etb > product.price_etb) {
    const diff = product.old_price_etb - product.price_etb;
    const pct = Math.round((diff / product.old_price_etb) * 100);
    strongestBenefits.push(
      isAm
        ? `ከቀድሞው ዋጋ (${product.old_price_etb.toLocaleString('en-US')} ብር) በ${diff.toLocaleString('en-US')} ብር (${pct}%) ዝቅ ብሏል`
        : `${diff.toLocaleString('en-US')} ETB (${pct}%) below previous listed price (${product.old_price_etb.toLocaleString('en-US')} ETB)`,
    );
  }
  if (product.wholesale_price_etb && product.moq > 1) {
    strongestBenefits.push(
      isAm
        ? `የጅምላ ዋጋ: ${product.wholesale_price_etb.toLocaleString('en-US')} ብር (ዝቅተኛ ትእዛዝ ${product.moq})`
        : `Wholesale tier available: ${product.wholesale_price_etb.toLocaleString('en-US')} ETB/unit (MOQ ${product.moq})`,
    );
  }
  if (strongestBenefits.length === 0) {
    strongestBenefits.push(
      isAm ? 'ዝርዝር ጥቅሞች በሻጭ ገና አልተገለጹም — በቀጥታ መልእክት ያረጋግጡ' : 'No technical highlights listed yet — confirm specifications directly with seller',
    );
  }

  // Strict factual evidence only — zero invented reviews or claims
  const supportingEvidence: string[] = [];
  supportingEvidence.push(
    product.seller_verified
      ? isAm
        ? `የሻጭ መለያ (${product.seller_name || 'ሻጭ'}) በFINDIT ተረጋግጧል።`
        : `Seller account (${product.seller_name || 'Seller'}) is marked verified on FINDIT.`
      : isAm
        ? `የሻጭ መለያ ገና አልተረጋገጠም። ከክፍያ በፊት እቃውን በአካል ያረጋግጡ።`
        : `Seller verification is not yet completed — inspect the item or use escrow before paying.`,
  );
  if (product.review_count > 0 && product.avg_rating > 0) {
    supportingEvidence.push(
      isAm
        ? `የተመዘገበ የገዢ ደረጃ: ${product.avg_rating.toFixed(1)}/5 (${product.review_count} ግምገማዎች)።`
        : `Recorded buyer rating: ${product.avg_rating.toFixed(1)}/5 across ${product.review_count} review${product.review_count > 1 ? 's' : ''}.`,
    );
  } else {
    supportingEvidence.push(
      isAm
        ? 'እስካሁን የተመዘገበ የገዢ ግምገማ የለም (የውሸት ግምገማ አናሳይም)።'
        : 'No buyer reviews recorded yet (we never display invented testimonials).',
    );
  }
  if (product.sales_count > 0) {
    supportingEvidence.push(
      isAm
        ? `${product.sales_count} የተመዘገቡ ሽያጮች በመድረኩ ላይ።`
        : `${product.sales_count} recorded order${product.sales_count > 1 ? 's' : ''} on marketplace.`,
    );
  }
  if (product.views > 0) {
    supportingEvidence.push(
      isAm ? `${product.views} ጊዜ በገዢዎች ታይቷል።` : `Viewed ${product.views.toLocaleString('en-US')} times by shoppers.`,
    );
  }
  supportingEvidence.push(
    isAm
      ? `${(product.specs || []).length} የተመዘገቡ ዝርዝር መረጃዎች (specs) አሉት።`
      : `${(product.specs || []).length} listed specification item${(product.specs || []).length === 1 ? '' : 's'} available on file.`,
  );

  // Real side-by-side alternatives in same category
  const peers = allProducts
    .filter((p) => p.id !== product.id && p.category_slug === product.category_slug)
    .sort((a, b) => Math.abs(a.price_etb - product.price_etb) - Math.abs(b.price_etb - product.price_etb))
    .slice(0, 3);

  const alternativesComparison: ComparisonRow[] = [product, ...peers].map((p) => ({
    productId: p.id,
    title: (isAm && p.title_am ? p.title_am : p.title).slice(0, 64),
    priceEtb: p.price_etb,
    priceDeltaVsSelectedEtb: p.price_etb - product.price_etb,
    city: p.city || (isAm ? 'ያልተገለጸ' : 'Not listed'),
    condition: p.condition || (isAm ? 'ያልተገለጸ' : 'Not listed'),
    sellerVerified: Boolean(p.seller_verified),
    specCount: (p.specs || []).length,
    reviewLabel:
      p.review_count > 0 && p.avg_rating > 0
        ? `${p.avg_rating.toFixed(1)} (${p.review_count})`
        : isAm
          ? 'ግምገማ የለም'
          : 'None yet',
    stockLabel:
      p.stock > 0
        ? isAm
          ? `${p.stock} ይገኛል`
          : `${p.stock} listed`
        : isAm
          ? 'ሻጭ ያረጋግጡ'
          : 'Confirm availability',
  }));

  // Honest limitations (never hide flaws!)
  const potentialLimitations: string[] = [];
  if (!product.seller_verified) {
    potentialLimitations.push(isAm ? 'ሻጭ ገና አልተረጋገጠም — ያለ ማረጋገጫ ቅድመ ክፍያ አይፈጽሙ።' : 'Seller is not yet verified — avoid unprotected advance payments.');
  }
  if (!product.image_url) {
    potentialLimitations.push(isAm ? 'ፎቶ ገና አልተጨመረም — ከመግዛትዎ በፊት እውነተኛ ፎቶ ይጠይቁ።' : 'Listing photo is missing — request live photos before committing.');
  }
  if (!product.description || product.description.trim().length < 30) {
    potentialLimitations.push(isAm ? 'አጭር መግለጫ ብቻ አለ — ዋስትና እና የእቃውን ሙሉ ሁኔታ ሻጭ ይጠይቁ።' : 'Short seller description — ask about warranty, included accessories, and exact condition.');
  }
  if ((product.specs || []).length === 0) {
    potentialLimitations.push(isAm ? 'የቴክኒክ ዝርዝር (specs) አልተመዘገበም።' : 'No technical spec sheet uploaded yet.');
  }
  if (product.review_count === 0) {
    potentialLimitations.push(isAm ? 'እስካሁን የገዢ ግምገማ ስለሌለ እቃውን መፈተሽ ይመከራል።' : 'Zero verified buyer reviews yet, so inspect or verify terms first.');
  }
  if (need?.maxBudgetEtb !== null && need?.maxBudgetEtb !== undefined && product.price_etb > need.maxBudgetEtb) {
    const over = product.price_etb - need.maxBudgetEtb;
    potentialLimitations.push(
      isAm
        ? `ዋጋው ከተጠቀሰው በጀት በ${over.toLocaleString('en-US')} ብር ይበልጣል።`
        : `Price is ${over.toLocaleString('en-US')} ETB above your stated budget.`,
    );
  }
  if (need?.preferredCity && !(product.city || '').toLowerCase().includes(need.preferredCity.toLowerCase())) {
    potentialLimitations.push(
      isAm
        ? `ምርቱ በ${product.city || 'ሌላ ከተማ'} ነው፤ የማድረሻ ወጪና ጊዜ ይጨምራል።`
        : `Located in ${product.city || 'another city'}, which may add shipping cost and wait time.`,
    );
  }
  if (potentialLimitations.length === 0) {
    potentialLimitations.push(
      isAm
        ? 'ከመክፈልዎ በፊት የአሁን ክምችት፣ ማድረሻ ቀንና የመመለሻ ስምምነትን ከሻጭ ያረጋግጡ።'
        : 'Confirm current availability, final delivery fee, and inspection terms directly with the seller before paying.',
    );
  }

  // Who benefits most (grounded in category, MOQ, city, condition)
  const whoBenefitsMost: string[] = [];
  if (product.city) {
    whoBenefitsMost.push(
      isAm
        ? `በ${product.city} እና አካባቢው የአካል ፍተሻ ማድረግ የሚፈልጉ ገዢዎች`
        : `Buyers in or near ${product.city} who want fast pickup or in-person inspection`,
    );
  }
  if (product.wholesale_price_etb && product.moq > 1) {
    whoBenefitsMost.push(
      isAm
        ? `ከ${product.moq} በላይ የሚገዙ ነጋዴዎችና የሱቅ ባለቤቶች`
        : `Retailers or bulk buyers purchasing ${product.moq}+ units`,
    );
  }
  if (product.is_digital) {
    whoBenefitsMost.push(
      isAm ? 'ያለ መጓጓዣ ወዲያውኑ ዲጂታል አገልግሎት የሚፈልጉ' : 'Customers needing instant digital delivery without shipping delays',
    );
  } else {
    whoBenefitsMost.push(
      isAm
        ? `በ${product.category_name || product.category_slug} ምድብ ግልጽ ዋጋ የሚፈልጉ ገዢዎች`
        : `Shoppers comparing transparent ${product.category_name || product.category_slug} options in Ethiopia`,
    );
  }

  const problemText =
    need?.problems[0] ||
    (isAm
      ? `በ${product.category_name || product.category_slug} ምድብ አስተማማኝ እና ፍትሃዊ ዋጋ ያለው መፍትሄ መፈለግ።`
      : `Finding a dependable ${product.category_name || product.category_slug} option in Ethiopia without guesswork or overpaying.`);

  const whyRelevant = need
    ? isAm
      ? `ይህ ዝርዝር ለ"${need.rawQuery}" ከቀረበው ፍላጎትዎ ጋር ${need.preferredCity && (product.city || '').toLowerCase().includes(need.preferredCity.toLowerCase()) ? `በከተማ (${product.city}) ` : ''}${need.maxBudgetEtb && product.price_etb <= need.maxBudgetEtb ? 'በበጀትዎ ውስጥ ' : ''}ተመዝግቦ ተገኝቷል።`
      : `Selected against "${need.rawQuery}" based on live category match${need.preferredCity && (product.city || '').toLowerCase().includes(need.preferredCity.toLowerCase()) ? `, local ${product.city} availability` : ''}${need.maxBudgetEtb && product.price_etb <= need.maxBudgetEtb ? ', and budget fit' : ''}.`
    : isAm
      ? `በ${product.city || 'ኢትዮጵያ'} ከተዘረዘሩ እውነተኛ የገበያ ምርቶች መካከል አንዱ ነው።`
      : `A live marketplace listing currently published in ${product.city || 'Ethiopia'}.`;

  const storyScenario = isAm
    ? `አንድ የ${product.city || 'ኢትዮጵያ'} ገዢ ${problemText} ጊዜውንና ገንዘቡን ለመቆጠብ ከመወሰኑ በፊት ${displayTitle} ን ከሌሎች ${peers.length} ተመሳሳይ አማራጮች ጋር በዋጋ (${Math.round(product.price_etb).toLocaleString('en-US')} ብር)፣ ሁኔታ እና የሻጭ ማረጋገጫ አወዳድሮ በመረጃ የተደገፈ ውሳኔ መውሰድ ይችላል።`
    : `Imagine stepping out in ${product.city || 'Ethiopia'} knowing you checked the actual numbers first: instead of guessing on a single post, you compare ${displayTitle} at ${Math.round(product.price_etb).toLocaleString('en-US')} ETB side by side against ${peers.length} real marketplace alternative${peers.length === 1 ? '' : 's'}, verify every missing detail upfront, and only move forward when it genuinely fits your budget and needs.`;

  return {
    product,
    storyHeadline: isAm ? `${displayTitle} — በመረጃ የተደገፈ ምርጫ` : `${displayTitle} — Clear, Evidence-First Evaluation`,
    storyScenario,
    sections: {
      customerProblem: problemText,
      proposedSolution: isAm
        ? `${displayTitle} (${product.brand || 'ብራንድ ያልተገለጸ'}) — ${product.description_am || product.description || 'ተጨማሪ መግለጫ ከሻጭ ይጠይቁ።'}`
        : `${displayTitle}${product.brand ? ` by ${product.brand}` : ''} — ${product.description || 'Ask the seller for a full condition and usage description.'}`,
      whyRelevant,
      strongestBenefits,
      supportingEvidence,
      alternativesComparison,
      priceAndTotalCosts: {
        listedPriceEtb: product.price_etb,
        savingsEtb:
          product.old_price_etb && product.old_price_etb > product.price_etb
            ? product.old_price_etb - product.price_etb
            : null,
        wholesaleUnitEtb: product.wholesale_price_etb || null,
        moq: product.moq || 1,
        deliveryNote:
          product.delivery_options ||
          (isAm ? 'የማድረሻ ወጪ ከሻጭ ጋር መረጋገጥ አለበት።' : 'Delivery / transport fee not listed — confirm directly with seller.'),
        hiddenFeeNote: isAm
          ? 'FINDIT የተደበቀ ክፍያ አይጨምርም፤ ለማንኛውም የታክስ/ማድረሻ ወጪ ከመክፈልዎ በፊት ያረጋግጡ።'
          : 'No hidden FINDIT buyer fee is added here; confirm any shipping, transfer, or registration fee before paying.',
        currencySummary: formatEtbCurrencySummary(product.price_etb, rates),
      },
      whoBenefitsMost,
      potentialLimitations,
      clearNextStep: isAm
        ? '1) ከላይ ያሉትን ገደቦች ከሻጭ ያረጋግጡ → 2) ከተስማሙ በኤስክሮው ወይም በቀጥታ ግንኙነት ይቀጥሉ → 3) ዋጋው እንዲቀንስ ከፈለጉ የዋጋ ማስጠንቀቂያ ያስቀምጡ።'
        : '1) Confirm the listed questions above with the seller → 2) Save a price alert or compare alternatives → 3) Proceed to inquiry or protected checkout only when confident.',
    },
    honestyStatement: isAm
      ? 'እውነተኛነት ቃል ኪዳን፡ ሁሉም መረጃዎች ከተመዘገበው ዝርዝር ብቻ የተወሰዱ ናቸው። የውሸት ግምገማ፣ ዋስትና ወይም አስገዳጅ የጊዜ ገደብ አንፈጥርም።'
      : 'Honesty Guarantee: Every benefit, price, and proof point comes strictly from live listing records. Zero fabricated reviews, guarantees, or fake scarcity.',
  };
}

export function getEmotionalCue(key: EmotionKey, language: LanguageCode): EmotionalCue {
  const isAm = language === 'am';
  const map: Record<EmotionKey, EmotionalCue> = {
    understood: {
      key: 'understood',
      title: isAm ? 'እንረዳዎታለን' : 'We hear what you actually need',
      message: isAm
        ? 'የምርት ስም ማወቅ አያስፈልግዎትም። ችግርዎንና በጀትዎን በግልጽ ይንገሩን።'
        : 'You do not need to know technical product names. Describe your real situation and budget, and we will organize honest options for you.',
    },
    inspired: {
      key: 'inspired',
      title: isAm ? 'አዳዲስ አማራጮችን ያስሱ' : 'Practical possibilities within reach',
      message: isAm
        ? 'ከአነስተኛ ጀምሮ ወደ ትልቅ እድገት የሚያደርሱ ትክክለኛ መፍትሄዎች አሉ።'
        : 'Smart buying starts with seeing both direct matches and smarter budget-friendly alternatives side by side.',
    },
    appreciated: {
      key: 'appreciated',
      title: isAm ? 'ታማኝነትዎ ይከበራል' : 'Thank you for building trust with us',
      message: isAm
        ? 'እያንዳንዱ እውነተኛ ግምገማና ፍለጋ ለሌሎች ኢትዮጵያውያን ገዢዎች ትክክለኛ መንገድ ያሳያል።'
        : 'Every saved search and honest review helps improve recommendations for shoppers across Ethiopia.',
    },
    excited: {
      key: 'excited',
      title: isAm ? 'ግልጽ እድገት' : 'Confident progress, step by step',
      message: isAm
        ? 'ጥሩ ውሳኔ ሲወስኑ ገንዘብዎና ጊዜዎ ለረጅም ጊዜ ይጠቅምዎታል።'
        : 'Seeing the real costs, strengths, and limitations upfront turns a stressful purchase into a clear win.',
    },
    respected: {
      key: 'respected',
      title: isAm ? 'እውነተኛ ክብር' : 'Respect for your hard-earned money',
      message: isAm
        ? 'የውሸት ማስታወቂያ ወይም አስገዳጅ ጥድፊያ የለም። በራስዎ ፍጥነት ይወስኑ።'
        : 'No fake countdown timers, no invented reviews, and no pressure tactics. Take your time and choose what genuinely serves you.',
    },
    satisfied: {
      key: 'satisfied',
      title: isAm ? 'ዘላቂ እርካታ' : 'Built for lasting satisfaction',
      message: isAm
        ? 'ከግዢ በኋላም በመለዋወጫ፣ በአስታዋሾችና በፍትሃዊ ሽልማቶች አብረንዎ ነን።'
        : 'Our job does not end at checkout — we stay ready with reorder reminders, feedback tools, and fair, transparent rewards.',
    },
  };
  return map[key];
}

export function analyzeSellerListing(
  product: Product,
  allProducts: Product[],
  language: LanguageCode,
): SellerAuditResult {
  const isAm = language === 'am';
  const peers = allProducts
    .filter((p) => p.category_slug === product.category_slug && p.price_etb > 0)
    .map((p) => p.price_etb)
    .sort((a, b) => a - b);

  const peerMinEtb = peers.length > 0 ? peers[0] : null;
  const peerMaxEtb = peers.length > 0 ? peers[peers.length - 1] : null;
  const peerMedianEtb =
    peers.length > 0
      ? peers.length % 2 === 1
        ? peers[Math.floor(peers.length / 2)]
        : Math.round((peers[peers.length / 2 - 1] + peers[peers.length / 2]) / 2)
      : null;

  let positionLabel = isAm ? 'ተመሳሳይ ዝርዝር የለም' : 'No peers in category yet';
  if (peerMedianEtb && peerMedianEtb > 0) {
    const pctDiff = Math.round(((product.price_etb - peerMedianEtb) / peerMedianEtb) * 100);
    if (pctDiff <= -10) {
      positionLabel = isAm ? `ከገበያ መካከለኛ ${Math.abs(pctDiff)}% ዝቅተኛ` : `${Math.abs(pctDiff)}% below category median`;
    } else if (pctDiff >= 15) {
      positionLabel = isAm ? `ከገበያ መካከለኛ ${pctDiff}% ከፍተኛ` : `${pctDiff}% above category median`;
    } else {
      positionLabel = isAm ? 'ከገበያ መካከለኛ ዋጋ ጋር ተመጣጣኝ' : 'Aligned with category median';
    }
  }

  const checklist: SellerAuditResult['checklist'] = [
    {
      label: isAm ? 'ግልጽ የምርት ርዕስ (ብራንድ + ሞዴል)' : 'Clear title (brand + model + type)',
      done: product.title.trim().length >= 18 && (!product.brand || product.title.toLowerCase().includes(product.brand.toLowerCase())),
      tip: isAm ? 'ብራንድ፣ ሞዴል እና ከተማ በርዕስ ውስጥ ያካትቱ።' : 'Include brand, model, condition, and city in the title.',
    },
    {
      label: isAm ? 'የአማርኛ ርዕስ ተጨምሯል' : 'Amharic title added',
      done: Boolean(product.title_am && product.title_am.trim().length >= 4),
      tip: isAm ? 'የአማርኛ ፈላጊዎችን ለመድረስ title_am ይሙሉ።' : 'Add an Amharic title to reach bilingual Ethiopian buyers.',
    },
    {
      label: isAm ? 'ዝርዝር መግለጫ (80+ ፊደላት)' : 'Detailed description (80+ chars)',
      done: Boolean(product.description && product.description.trim().length >= 80),
      tip: isAm ? 'ችግር፣ መፍትሄ፣ ሁኔታ እና የማድረሻ መረጃ ይግለጹ።' : 'Explain who it is for, exact condition, what is included, and delivery options.',
    },
    {
      label: isAm ? 'እውነተኛ የምርት ፎቶ' : 'Real product photo uploaded',
      done: Boolean(product.image_url && product.image_url.trim().length > 5),
      tip: isAm ? 'በተፈጥሮ ብርሃን የተነሳ ግልጽ ፎቶ ይጫኑ።' : 'Upload clear daylight photos showing front, side, and any wear.',
    },
    {
      label: isAm ? 'ቴክኒካዊ ዝርዝር (3+ specs)' : 'Specifications completed (3+ items)',
      done: (product.specs || []).length >= 3,
      tip: isAm ? 'ቢያንስ 3 እውነተኛ መለኪያዎችን (ሞዴል፣ ሁኔታ፣ ዋስትና...) ያክሉ።' : 'Add at least 3 factual specs (model, capacity/cc, warranty status, accessories).',
    },
    {
      label: isAm ? 'የሻጭ ማረጋገጫ' : 'Seller verification completed',
      done: Boolean(product.seller_verified),
      tip: isAm ? 'የተረጋገጡ ሻጮች በፍለጋ ውጤቶች የበለጠ እምነት ያገኛሉ።' : 'Complete seller verification to remove buyer hesitation.',
    },
    {
      label: isAm ? 'ግልጽ ከተማ እና ማድረሻ' : 'City and delivery details present',
      done: Boolean(product.city && product.delivery_options),
      tip: isAm ? 'ከተማና የማድረሻ አማራጮችን (መረከብ/ማድረስ) ያስገቡ።' : 'State exact city and whether pickup or delivery is offered.',
    },
  ];

  const completed = checklist.filter((c) => c.done).length;
  const readinessScore = Math.round((completed / checklist.length) * 100);

  const suggestedTitleParts = [
    product.brand && !product.title.toLowerCase().includes(product.brand.toLowerCase()) ? product.brand : '',
    product.title.trim(),
    product.condition && !product.title.toLowerCase().includes(product.condition.toLowerCase()) ? `(${product.condition})` : '',
    product.city && !product.title.toLowerCase().includes(product.city.toLowerCase()) ? `— ${product.city}` : '',
  ].filter(Boolean);
  const suggestedTitle = suggestedTitleParts.join(' ');

  const realSpecsText =
    (product.specs || []).length > 0
      ? (product.specs || []).map((s) => `• ${s.label}: ${s.value}`).join('\n')
      : '• Confirm exact specifications directly with seller.';

  const suggestedDescriptionEn = `${suggestedTitle}

Price: ${Math.round(product.price_etb).toLocaleString('en-US')} ETB${product.negotiable ? ' (negotiable)' : ''}
Condition: ${product.condition || 'Confirm with seller'}
Location: ${product.city || 'Confirm with seller'}
Delivery: ${product.delivery_options || 'Pickup or confirm shipping fee with seller'}

Key Details:
${realSpecsText}

Honest Note:
Please inspect the item or verify terms before final payment. Ask directly if you need close-up photos, warranty details, or bulk pricing.`;

  const suggestedDescriptionAm = `${product.title_am || product.title}

ዋጋ: ${Math.round(product.price_etb).toLocaleString('en-US')} ብር${product.negotiable ? ' (የሚደራደር)' : ''}
ሁኔታ: ${product.condition || 'ከሻጭ ያረጋግጡ'}
ቦታ: ${product.city || 'ከሻጭ ያረጋግጡ'}
ማድረሻ: ${product.delivery_options || 'በአካል መረከብ ወይም የማድረሻ ክፍያ ማረጋገጥ'}

እውነተኛ ዝርዝሮች:
${realSpecsText}

ማሳሰቢያ፡ ከመክፈልዎ በፊት እቃውን ይፈትሹ ወይም ሙሉ ሁኔታውን ከሻጭ ያረጋግጡ።`;

  const cat = (product.category_slug || '').toLowerCase();
  const photoGuidance = /motor|bike|part/.test(cat)
    ? isAm
      ? ['ሙሉ ጎን እና የፊት እይታ በቀን ብርሃን', 'የሞተር ክፍል / ጎማ / የዳሽቦርድ ቅርብ ፎቶ', 'ማንኛውም ጭረት ወይም ጥገና በግልጽ ማሳየት', 'እውነተኛ ርቀት (odometer) እና ሰነድ ፎቶ']
      : ['Full side and front profile in natural daylight', 'Close-up of engine, tires, brakes, and dashboard', 'Show any scratches or worn parts honestly', 'Photo of odometer reading and ownership/import papers']
    : /solar|phone|laptop|elec/.test(cat)
      ? isAm
        ? ['መሳሪያው በርቶ የሚሰራበትን ፎቶ', 'የስክሪን / ፖርቶች / ሞዴል መለያ ቅርብ ፎቶ', 'አብረው የሚመጡ ቻርጀርና እቃዎች ፎቶ', 'ማንኛውም ጉዳት ካለ በግልጽ ማሳየት']
        : ['Device powered on showing working screen/indicator', 'Close-up of ports, serial/model label, and battery area', 'Everything included in the sale (charger, box, cables)', 'Honest shot of any dents, cracks, or wear marks']
      : isAm
        ? ['ግልጽ ዳራ ላይ የፊትና የኋላ ፎቶ', 'የመጠን ማነጻጸሪያ ወይም የቅርብ እይታ', 'በቀን ብርሃን ያለ ማጣሪያ የተነሳ ፎቶ', 'ማንኛውም እንከን ካለ በግልጽ ማሳየት']
        : ['Clear front and back photos on an uncluttered background', 'Close-up showing material texture or label', 'Natural daylight with no heavy filters', 'Honest photo of any flaws or packaging state'];

  const sellingPoints = [
    `${isAm ? 'ዋጋ' : 'Price'}: ${Math.round(product.price_etb).toLocaleString('en-US')} ETB (${positionLabel})`,
    product.condition ? `${isAm ? 'ሁኔታ' : 'Condition'}: ${product.condition}` : '',
    product.city ? `${isAm ? 'አካባቢ' : 'Location'}: ${product.city}` : '',
    product.seller_verified ? (isAm ? 'በFINDIT የተረጋገጠ ሻጭ' : 'Verified seller on FINDIT') : '',
    ...(product.specs || []).slice(0, 2).map((s) => `${s.label}: ${s.value}`),
  ].filter(Boolean);

  const promoCopyEn = `${suggestedTitle}\nPrice: ${Math.round(product.price_etb).toLocaleString('en-US')} ETB${product.city ? ` | ${product.city}` : ''}\n${sellingPoints.slice(1, 4).join(' · ')}\nMessage on FINDIT ETHIO to inspect, compare alternatives, or confirm delivery.`;
  const promoCopyAm = `${product.title_am || product.title}\nዋጋ: ${Math.round(product.price_etb).toLocaleString('en-US')} ብር${product.city ? ` | ${product.city}` : ''}\n${sellingPoints.slice(1, 4).join(' · ')}\nለማረጋገጥ ወይም ለማወዳደር በFINDIT ETHIO መልእክት ይላኩ።`;

  const recommendations = checklist.filter((c) => !c.done).map((c) => c.tip);
  if (peerMedianEtb && product.price_etb > peerMedianEtb * 1.15) {
    recommendations.unshift(
      isAm
        ? `ዋጋዎ ከምድብ መካከለኛ (${peerMedianEtb.toLocaleString('en-US')} ብር) ከፍ ያለ ነው፤ ልዩነቱን የሚያሳይ እውነተኛ ጥራት ወይም ዋስትና ይግለጹ።`
        : `Your price is above the ${peerMedianEtb.toLocaleString('en-US')} ETB category median — clearly explain what justifies the difference (condition, extras, or warranty).`,
    );
  }
  if (recommendations.length === 0) {
    recommendations.push(
      isAm
        ? 'ዝርዝርዎ ጥሩ መሰረት አለው። ፈጣን ምላሽ በመስጠትና ከተሸጡ በኋላ የደንበኛ ግምገማ በመጠየቅ እምነትን ያሳድጉ።'
        : 'Listing fundamentals are complete. Reply quickly to inquiries and invite verified buyers to leave honest reviews.',
    );
  }

  return {
    product,
    readinessScore,
    checklist,
    suggestedTitle,
    suggestedDescriptionEn,
    suggestedDescriptionAm,
    photoGuidance,
    pricingComparison: {
      peerCount: peers.length,
      peerMinEtb,
      peerMedianEtb,
      peerMaxEtb,
      positionLabel,
    },
    sellingPoints,
    promoCopyEn,
    promoCopyAm,
    recommendations,
  };
}
