import fs from 'node:fs';
import path from 'node:path';
import type { Express, Request, RequestHandler, Response } from 'express';
import { openSafeDatabase } from './safeSqlite.ts';

interface AuthedReq extends Request {
  user?: { id: number; name: string; email: string; role: string };
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });

export const motorExchangeDb = openSafeDatabase(path.join(DATA_DIR, 'motor_exchange.db'), {
  foreignKeys: true,
});

const IMG_HERO = '/src/assets/images/motor_hero_2070_1797686033016.jpg';
const IMG_SPORT = '/src/assets/images/motor_sport_superbike_1797686032660.jpg';
const IMG_ELECTRIC = '/src/assets/images/motor_electric_urban_1797686033759.jpg';
const IMG_ADVENTURE = '/src/assets/images/motor_adventure_offroad_1797686034756.jpg';
const IMG_THREEWHEEL = '/src/assets/images/motor_threewheel_commercial_1797686036086.jpg';
const IMG_GEAR_PARTS = '/src/assets/images/motor_gear_parts_1797686035897.jpg';

export interface MotorCategorySeed {
  slug: string;
  name_en: string;
  name_am: string;
  group_key: 'machines' | 'mobility' | 'condition' | 'parts_services';
  description: string;
  image_url: string;
  sort_order: number;
}

const MOTOR_CATEGORIES: MotorCategorySeed[] = [
  {
    slug: 'sport',
    name_en: 'Sport Motorcycles',
    name_am: 'ስፖርት ሞተርሳይክሎች',
    group_key: 'machines',
    description: 'High-revving faired machines engineered for precision cornering and expressway velocity.',
    image_url: IMG_SPORT,
    sort_order: 1,
  },
  {
    slug: 'street',
    name_en: 'Street Motorcycles',
    name_am: 'ስትሪት ሞተርሳይክሎች',
    group_key: 'machines',
    description: 'Agile naked bikes and upright roadsters built for Addis boulevards and daily dynamics.',
    image_url: IMG_SPORT,
    sort_order: 2,
  },
  {
    slug: 'commuter',
    name_en: 'Commuter Motorcycles',
    name_am: 'ዕለታዊ መጓጓዣ ሞተሮች',
    group_key: 'machines',
    description: 'Fuel-sipping, dependable daily riders including Boxer, TVS, and Apache workhorses.',
    image_url: IMG_ELECTRIC,
    sort_order: 3,
  },
  {
    slug: 'touring',
    name_en: 'Touring Motorcycles',
    name_am: 'ቱሪንግ ሞተርሳይክሎች',
    group_key: 'machines',
    description: 'Long-range comfort platforms with luggage mounts for inter-city Ethiopian highways.',
    image_url: IMG_ADVENTURE,
    sort_order: 4,
  },
  {
    slug: 'adventure',
    name_en: 'Adventure Motorcycles',
    name_am: 'አድቬንቸር ሞተርሳይክሎች',
    group_key: 'machines',
    description: 'High-clearance dual-sport tourers ready for highland switchbacks and gravel corridors.',
    image_url: IMG_ADVENTURE,
    sort_order: 5,
  },
  {
    slug: 'off-road',
    name_en: 'Off-Road Motorcycles',
    name_am: 'ኦፍ-ሮድ ሞተርሳይክሎች',
    group_key: 'machines',
    description: 'Lightweight enduro and trail bikes engineered for rural terrain and steep ascents.',
    image_url: IMG_ADVENTURE,
    sort_order: 6,
  },
  {
    slug: 'electric',
    name_en: 'Electric Motorcycles',
    name_am: 'ኤሌክትሪክ ሞተርሳይክሎች',
    group_key: 'mobility',
    description: 'Zero-emission lithium-ion motorcycles with silent torque and ultra-low running cost.',
    image_url: IMG_HERO,
    sort_order: 7,
  },
  {
    slug: 'scooters',
    name_en: 'Scooters',
    name_am: 'ስኩተሮች',
    group_key: 'mobility',
    description: 'Step-through urban scooters designed for effortless parking and quick city hops.',
    image_url: IMG_ELECTRIC,
    sort_order: 8,
  },
  {
    slug: 'three-wheel',
    name_en: 'Three-Wheel Motorcycles',
    name_am: 'ባለ 3 እግር ሞተር (ባጃጅ)',
    group_key: 'mobility',
    description: 'Modern passenger Bajaj and next-gen electric three-wheelers across Ethiopian cities.',
    image_url: IMG_THREEWHEEL,
    sort_order: 9,
  },
  {
    slug: 'commercial',
    name_en: 'Commercial Motorcycles',
    name_am: 'የንግድ እና ጭነት ሞተሮች',
    group_key: 'mobility',
    description: 'Heavy-duty cargo trikes, courier bikes, and fleet-ready delivery motorcycles.',
    image_url: IMG_THREEWHEEL,
    sort_order: 10,
  },
  {
    slug: 'new',
    name_en: 'New Motorcycles',
    name_am: 'አዲስ ሞተርሳይክሎች',
    group_key: 'condition',
    description: 'Zero-kilometer showroom arrivals with manufacturer warranty and plate documentation.',
    image_url: IMG_HERO,
    sort_order: 11,
  },
  {
    slug: 'used',
    name_en: 'Used Motorcycles',
    name_am: 'ያገለገሉ ሞተርሳይክሎች',
    group_key: 'condition',
    description: 'Inspected pre-owned motorcycles with transparent mileage and ownership history.',
    image_url: IMG_SPORT,
    sort_order: 12,
  },
  {
    slug: 'spare-parts',
    name_en: 'Motorcycle Spare Parts',
    name_am: 'የሞተር መለዋወጫ እቃዎች',
    group_key: 'parts_services',
    description: 'OEM brake rotors, chains, pistons, tires, suspension kits, and lithium batteries.',
    image_url: IMG_GEAR_PARTS,
    sort_order: 13,
  },
  {
    slug: 'gear',
    name_en: 'Helmets & Riding Equipment',
    name_am: 'ሄልሜት እና የመከላከያ ልብስ',
    group_key: 'parts_services',
    description: 'DOT/ECE certified helmets, armored jackets, carbon gloves, and riding boots.',
    image_url: IMG_GEAR_PARTS,
    sort_order: 14,
  },
  {
    slug: 'services',
    name_en: 'Repair & Maintenance Services',
    name_am: 'የጥገና እና ሰርቪስ አገልግሎት',
    group_key: 'parts_services',
    description: 'Certified mechanics, diagnostics, EV battery calibration, and periodic servicing.',
    image_url: IMG_GEAR_PARTS,
    sort_order: 15,
  },
];

interface ListingSeed {
  slug: string;
  title: string;
  title_am: string;
  category_slug: string;
  condition: 'new' | 'used' | 'refurbished' | 'service';
  brand: string;
  model: string;
  year: number;
  engine_cc: number;
  powertrain: 'petrol' | 'electric' | 'hybrid' | 'accessory' | 'service';
  battery_range_km: number | null;
  mileage_km: number;
  transmission: string;
  color: string;
  price_etb: number;
  city: string;
  district: string;
  seller_type: 'dealer' | 'individual' | 'verified_workshop' | 'importer';
  seller_name: string;
  seller_phone: string;
  verified: number;
  featured: number;
  image_url: string;
  description: string;
  specs: Record<string, string>;
}

const INITIAL_LISTINGS: ListingSeed[] = [
  {
    slug: 'apex-ev-700-carbon-edition-2026',
    title: 'Apex EV-700 Carbon Electric Superbike',
    title_am: 'አፔክስ EV-700 ካርቦን ኤሌክትሪክ ስፖርት ሞተር',
    category_slug: 'electric',
    condition: 'new',
    brand: 'Apex Moto',
    model: 'EV-700 Carbon',
    year: 2026,
    engine_cc: 0,
    powertrain: 'electric',
    battery_range_km: 260,
    mileage_km: 0,
    transmission: 'Direct Drive Automatic',
    color: 'Obsidian Black / Brushed Silver',
    price_etb: 985000,
    city: 'Addis Ababa',
    district: 'Bole Medhanialem',
    seller_type: 'importer',
    seller_name: 'Addis Future Mobility Imports',
    seller_phone: '+251 911 240 810',
    verified: 1,
    featured: 1,
    image_url: IMG_HERO,
    description: 'Flagship liquid-cooled electric sport motorcycle with dual regenerative braking, fast Type-2 DC charging (0–80% in 38 minutes), and carbon chassis fairing.',
    specs: { 'Peak Power': '48 kW', '0–100 km/h': '3.4 s', Battery: '14.4 kWh Lithium-Ion', Charge: '38 min Fast Charge', ABS: 'Dual-Channel Cornering ABS' },
  },
  {
    slug: 'kawasaki-ninja-zx10r-silver-spec-2025',
    title: 'Kawasaki Ninja ZX-10R Obsidian Silver',
    title_am: 'ካዋሳኪ ኒንጃ ZX-10R ስፖርት ሞተር',
    category_slug: 'sport',
    condition: 'new',
    brand: 'Kawasaki',
    model: 'Ninja ZX-10R',
    year: 2025,
    engine_cc: 998,
    powertrain: 'petrol',
    battery_range_km: null,
    mileage_km: 12,
    transmission: '6-Speed Quickshifter',
    color: 'Matte Black / Titanium Silver',
    price_etb: 1490000,
    city: 'Addis Ababa',
    district: 'Kazanchis',
    seller_type: 'dealer',
    seller_name: 'Bole Superbike Gallery',
    seller_phone: '+251 911 402 918',
    verified: 1,
    featured: 1,
    image_url: IMG_SPORT,
    description: 'Track-bred inline-four superbike with integrated aerodynamic winglets, Brembo M50 monobloc calipers, Showa Balance Free suspension, and full customs clearance.',
    specs: { Engine: '998cc Inline-4 DOHC', Power: '203 HP', Brakes: 'Brembo Dual 330mm Disc', Weight: '207 kg Wet', Electronics: 'Traction & Launch Control' },
  },
  {
    slug: 'yamaha-mt-09-street-fighter-2024',
    title: 'Yamaha MT-09 SP Street Roadster',
    title_am: 'ያማሃ MT-09 ስትሪት ሞተርሳይክል',
    category_slug: 'street',
    condition: 'used',
    brand: 'Yamaha',
    model: 'MT-09 SP',
    year: 2024,
    engine_cc: 890,
    powertrain: 'petrol',
    battery_range_km: null,
    mileage_km: 4850,
    transmission: '6-Speed Manual',
    color: 'Graphite Black / Brushed Silver',
    price_etb: 920000,
    city: 'Addis Ababa',
    district: 'Sarbet',
    seller_type: 'individual',
    seller_name: 'Dawit Bekele',
    seller_phone: '+251 912 778 304',
    verified: 1,
    featured: 0,
    image_url: IMG_SPORT,
    description: 'Clean single-owner naked streetfighter with full service record, Öhlins rear shock, cruise control, and clean plate transfer ready.',
    specs: { Engine: '890cc CP3 Triple', Power: '119 HP', Weight: '193 kg', Suspension: 'KYB / Öhlins Fully Adjustable' },
  },
  {
    slug: 'bajaj-pulsar-n160-commuter-2025',
    title: 'Bajaj Pulsar N160 Dual-ABS Commuter',
    title_am: 'ባጃጅ ፕልሳር N160 ዕለታዊ ሞተር',
    category_slug: 'commuter',
    condition: 'new',
    brand: 'Bajaj',
    model: 'Pulsar N160',
    year: 2025,
    engine_cc: 164,
    powertrain: 'petrol',
    battery_range_km: null,
    mileage_km: 0,
    transmission: '5-Speed Manual',
    color: 'Satin Black / Metallic Silver',
    price_etb: 315000,
    city: 'Arba Minch',
    district: 'Sikela',
    seller_type: 'dealer',
    seller_name: 'Gamo Motors Showroom',
    seller_phone: '+251 916 552 109',
    verified: 1,
    featured: 1,
    image_url: IMG_ELECTRIC,
    description: 'Trusted daily commuter optimized for Ethiopian urban fuel economy (~45 km/L) with dual-channel ABS, LED projector headlamp, and USB charging port.',
    specs: { Engine: '164.8cc Oil-Cooled', Economy: '45 km/L', FuelTank: '14 L', Warranty: '2 Years / 30,000 km' },
  },
  {
    slug: 'tvs-apache-rtr-200-4v-used-2023',
    title: 'TVS Apache RTR 200 4V (Verified Used)',
    title_am: 'TVS አፓቼ RTR 200 4V (ያገለገለ)',
    category_slug: 'used',
    condition: 'used',
    brand: 'TVS',
    model: 'Apache RTR 200 4V',
    year: 2023,
    engine_cc: 197,
    powertrain: 'petrol',
    battery_range_km: null,
    mileage_km: 14200,
    transmission: '5-Speed Slipper Clutch',
    color: 'Matte Black',
    price_etb: 238000,
    city: 'Hawassa',
    district: 'Piazza',
    seller_type: 'individual',
    seller_name: 'Samuel Desta',
    seller_phone: '+251 916 883 412',
    verified: 1,
    featured: 0,
    image_url: IMG_SPORT,
    description: 'Well-maintained commuter-sport unit with fresh chain sprocket kit, new Michelin tires, and 3 ride modes (Urban, Rain, Sport).',
    specs: { Engine: '197.7cc 4-Valve', Modes: 'Urban / Rain / Sport', Mileage: '14,200 km', Service: 'Fresh Oil & Brake Pads' },
  },
  {
    slug: 'ktm-890-adventure-highland-tourer-2025',
    title: 'KTM 890 Adventure Highland Edition',
    title_am: 'KTM 890 አድቬንቸር ሃይላንድ ሞተር',
    category_slug: 'adventure',
    condition: 'new',
    brand: 'KTM',
    model: '890 Adventure',
    year: 2025,
    engine_cc: 889,
    powertrain: 'petrol',
    battery_range_km: null,
    mileage_km: 35,
    transmission: '6-Speed Manual',
    color: 'Gunmetal / Brushed Aluminum',
    price_etb: 1280000,
    city: 'Addis Ababa',
    district: 'CMC / Ayat',
    seller_type: 'importer',
    seller_name: 'Highland Rally & Overland',
    seller_phone: '+251 911 934 220',
    verified: 1,
    featured: 1,
    image_url: IMG_ADVENTURE,
    description: 'Purpose-built for Ethiopian mountain passes and Simien/Bale expedition routes with aluminum panniers, skid plate, heated grips, and LED fog pods.',
    specs: { Engine: '889cc Parallel-Twin', TankRange: '450 km per tank', Clearance: '233 mm', Luggage: 'Twin Aluminum Panniers Included' },
  },
  {
    slug: 'bmw-r1250-rt-touring-2024',
    title: 'BMW R 1250 RT Grand Touring',
    title_am: 'BMW R 1250 RT ቱሪንግ ሞተርሳይክል',
    category_slug: 'touring',
    condition: 'used',
    brand: 'BMW Motorrad',
    model: 'R 1250 RT',
    year: 2024,
    engine_cc: 1254,
    powertrain: 'petrol',
    battery_range_km: null,
    mileage_km: 6100,
    transmission: '6-Speed Shift Assist Pro',
    color: 'Alpine Silver / Obsidian',
    price_etb: 1850000,
    city: 'Addis Ababa',
    district: 'Old Airport',
    seller_type: 'dealer',
    seller_name: 'Sheba Premier Motors',
    seller_phone: '+251 911 605 712',
    verified: 1,
    featured: 0,
    image_url: IMG_ADVENTURE,
    description: 'Continental-grade touring flagship featuring adaptive radar cruise control, 10.25-inch TFT navigation cockpit, electronically adjustable windshield, and heated seats.',
    specs: { Engine: '1254cc Boxer ShiftCam', Power: '136 HP', Screen: '10.25-inch TFT w/ Navigation', Comfort: 'Heated Seats & Grips' },
  },
  {
    slug: 'honda-crf250l-offroad-enduro-2024',
    title: 'Honda CRF250L Dual-Sport Off-Road',
    title_am: 'ሆንዳ CRF250L ኦፍ-ሮድ ሞተርሳይክል',
    category_slug: 'off-road',
    condition: 'used',
    brand: 'Honda',
    model: 'CRF250L',
    year: 2024,
    engine_cc: 249,
    powertrain: 'petrol',
    battery_range_km: null,
    mileage_km: 8400,
    transmission: '6-Speed Manual',
    color: 'Charcoal / Silver',
    price_etb: 495000,
    city: 'Bahir Dar',
    district: 'Tana Subcity',
    seller_type: 'dealer',
    seller_name: 'Abay Trail Motors',
    seller_phone: '+251 918 320 449',
    verified: 1,
    featured: 0,
    image_url: IMG_ADVENTURE,
    description: 'Ideal for regional NGO field ops, agricultural surveys, and weekend highland trails. Long-travel Showa suspension and stainless skid protection.',
    specs: { Engine: '249cc Liquid-Cooled', Clearance: '255 mm', Weight: '146 kg', Tires: 'Knobby Dual-Sport 80/20' },
  },
  {
    slug: 'volt-s9-electric-urban-scooter-2026',
    title: 'Volt S9 Matte-Silver Electric Scooter',
    title_am: 'ቮልት S9 ኤሌክትሪክ ስኩተር',
    category_slug: 'scooters',
    condition: 'new',
    brand: 'Volt Mobility',
    model: 'S9 Urban',
    year: 2026,
    engine_cc: 0,
    powertrain: 'electric',
    battery_range_km: 135,
    mileage_km: 0,
    transmission: 'Automatic Hub Drive',
    color: 'Matte Titanium Silver',
    price_etb: 195000,
    city: 'Addis Ababa',
    district: 'Gerji',
    seller_type: 'importer',
    seller_name: 'EthioGreen Mobility PLC',
    seller_phone: '+251 911 540 990',
    verified: 1,
    featured: 1,
    image_url: IMG_ELECTRIC,
    description: 'Removable dual LFP battery packs charge from any standard home 220V outlet in 4.5 hours. Smart NFC unlock, reverse gear, and hydraulic disc brakes.',
    specs: { Range: '135 km / charge', TopSpeed: '78 km/h', Battery: 'Removable Dual 72V LFP', Charging: 'Standard 220V Socket' },
  },
  {
    slug: 'bajaj-re-ev-nextgen-three-wheel-2026',
    title: 'Next-Gen Electric Three-Wheel Bajaj RE-EV',
    title_am: 'አዲስ ኤሌክትሪክ ባለ 3 እግር ባጃጅ RE-EV',
    category_slug: 'three-wheel',
    condition: 'new',
    brand: 'Bajaj / EthioEV',
    model: 'RE-EV 2026',
    year: 2026,
    engine_cc: 0,
    powertrain: 'electric',
    battery_range_km: 185,
    mileage_km: 0,
    transmission: 'Automatic FWD',
    color: 'Obsidian Black / Silver Trim',
    price_etb: 465000,
    city: 'Arba Minch',
    district: 'Secha',
    seller_type: 'dealer',
    seller_name: 'Nevi Mobility Arba Minch',
    seller_phone: '+251 916 704 221',
    verified: 1,
    featured: 1,
    image_url: IMG_THREEWHEEL,
    description: 'Zero-fuel passenger three-wheeler engineered for Arba Minch, Hawassa, and Dire Dawa fleets. Cuts daily operator fuel expenses by over 70%.',
    specs: { Passengers: 'Driver + 3 Adults', Range: '185 km / charge', Power: '6.5 kW Continuous', Body: 'Weatherproof Steel Cabin' },
  },
  {
    slug: 'piaggio-ape-commercial-cargo-trike-2025',
    title: 'Commercial Cargo Three-Wheel Delivery Trike',
    title_am: 'የንግድ እና ጭነት ባለ 3 እግር ሞተር',
    category_slug: 'commercial',
    condition: 'new',
    brand: 'Piaggio Commercial',
    model: 'Ape Xtra LDX',
    year: 2025,
    engine_cc: 230,
    powertrain: 'petrol',
    battery_range_km: null,
    mileage_km: 0,
    transmission: '5-Speed + Reverse',
    color: 'Industrial Black / Silver Deck',
    price_etb: 418000,
    city: 'Adama',
    district: 'Posta Bet',
    seller_type: 'dealer',
    seller_name: 'Rift Valley Commercial Fleet',
    seller_phone: '+251 911 815 603',
    verified: 1,
    featured: 0,
    image_url: IMG_THREEWHEEL,
    description: '600 kg payload commercial delivery trike with reinforced steel cargo deck, high-torque gearbox, and fleet maintenance package for logistics businesses.',
    specs: { Payload: '600 kg Max', DeckSize: '1.7 m × 1.4 m', Engine: '230cc Heavy-Duty', Use: 'Courier / Wholesale Delivery' },
  },
  {
    slug: 'bajaj-boxer-bm150-zero-km-new-2026',
    title: 'Bajaj Boxer BM 150 HD (Zero KM)',
    title_am: 'ባጃጅ ቦክሰር BM 150 HD (አዲስ)',
    category_slug: 'new',
    condition: 'new',
    brand: 'Bajaj',
    model: 'Boxer BM 150 HD',
    year: 2026,
    engine_cc: 144,
    powertrain: 'petrol',
    battery_range_km: null,
    mileage_km: 0,
    transmission: '4-Speed Heavy Duty',
    color: 'Jet Black / Silver Decal',
    price_etb: 259000,
    city: 'Dire Dawa',
    district: 'Kezira',
    seller_type: 'dealer',
    seller_name: 'East Corridor Motorcycles',
    seller_phone: '+251 915 442 019',
    verified: 1,
    featured: 0,
    image_url: IMG_ELECTRIC,
    description: 'Brand-new boxed assembly unit with reinforced rear carrier rack, extra-long shock absorbers, and full import documentation ready for registration.',
    specs: { Engine: '144.8cc Air-Cooled', Carrier: 'Reinforced Utility Rack', Mileage: '0 km (New)', Warranty: '18 Months Engine Warranty' },
  },
  {
    slug: 'cnc-floating-brake-rotor-fork-kit',
    title: 'CNC Floating Brake Rotor & Inverted Fork Kit',
    title_am: 'CNC የብሬክ ዲስክ እና ፎርክ ሙሉ መለዋወጫ',
    category_slug: 'spare-parts',
    condition: 'new',
    brand: 'Brembo / OEM Spec',
    model: '320mm Floating Kit',
    year: 2026,
    engine_cc: 0,
    powertrain: 'accessory',
    battery_range_km: null,
    mileage_km: 0,
    transmission: 'Universal Fit',
    color: 'Brushed Silver / Anodized Black',
    price_etb: 28500,
    city: 'Addis Ababa',
    district: 'Merkato / Teklehaimanot',
    seller_type: 'dealer',
    seller_name: 'EthioParts Precision Spares',
    seller_phone: '+251 911 330 742',
    verified: 1,
    featured: 0,
    image_url: IMG_GEAR_PARTS,
    description: 'Genuine high-carbon drilled floating front brake rotor paired with heavy-duty inverted fork seals and sintered brake pads. Fits sport and naked models.',
    specs: { Diameter: '320 mm Drilled', Material: '420 Stainless + 7075 Alloy', Compatibility: 'Sport / 200–1000cc', Stock: 'In Stock — Same-Day Dispatch' },
  },
  {
    slug: 'carbon-full-face-helmet-electric-visor-bundle',
    title: 'Carbon Fiber Full-Face Helmet & Armored Gloves',
    title_am: 'ካርቦን ሄልሜት እና የመከላከያ ጓንት ስብስብ',
    category_slug: 'gear',
    condition: 'new',
    brand: 'AeroShield Pro',
    model: 'APEX-C1 ECE 22.06',
    year: 2026,
    engine_cc: 0,
    powertrain: 'accessory',
    battery_range_km: null,
    mileage_km: 0,
    transmission: 'Sizes M / L / XL',
    color: 'Matte Carbon / Electric Blue Visor',
    price_etb: 24900,
    city: 'Addis Ababa',
    district: 'Bole Brass',
    seller_type: 'dealer',
    seller_name: 'Rider Armor Ethiopia',
    seller_phone: '+251 912 619 884',
    verified: 1,
    featured: 1,
    image_url: IMG_GEAR_PARTS,
    description: 'Ultra-lightweight 1,350g carbon shell helmet with ECE 22.06 safety certification, anti-fog electric-blue iridium visor, plus carbon-knuckle riding gloves.',
    specs: { Certification: 'ECE 22.06 / DOT', Weight: '1,350 g', Visor: 'Pinlock-Ready Blue Iridium', Bundle: 'Helmet + Armored Gloves' },
  },
  {
    slug: 'verified-ev-petrol-motorcycle-service-hub',
    title: 'Certified Diagnostics, EV Battery & Engine Service',
    title_am: 'የተረጋገጠ የሞተር እና ኤሌክትሪክ ባትሪ ጥገና',
    category_slug: 'services',
    condition: 'service',
    brand: 'Multi-Brand Certified',
    model: 'Full Inspection & Tune-Up',
    year: 2026,
    engine_cc: 0,
    powertrain: 'service',
    battery_range_km: null,
    mileage_km: 0,
    transmission: 'Petrol & Electric',
    color: 'Workshop Service',
    price_etb: 4500,
    city: 'Addis Ababa',
    district: 'Megenagna',
    seller_type: 'verified_workshop',
    seller_name: 'MotorLab Diagnostics Garage',
    seller_phone: '+251 911 908 115',
    verified: 1,
    featured: 0,
    image_url: IMG_GEAR_PARTS,
    description: 'Comprehensive 42-point pre-purchase inspection, ECU fault scanning, lithium battery cell balancing, valve clearance adjustment, and suspension rebuilds.',
    specs: { Turnaround: 'Same-Day Service', Specialty: 'Superbike, Bajaj & EV Systems', Inspection: '42-Point Written Report', Warranty: '90-Day Labor Guarantee' },
  },
  {
    slug: 'arba-minch-bajaj-workshop-service',
    title: 'Three-Wheel & Commuter Preventive Maintenance',
    title_am: 'የባጃጅ እና ዕለታዊ ሞተር መደበኛ ሰርቪስ',
    category_slug: 'services',
    condition: 'service',
    brand: 'Bajaj / TVS / Electric',
    model: 'Periodic Care Plan',
    year: 2026,
    engine_cc: 0,
    powertrain: 'service',
    battery_range_km: null,
    mileage_km: 0,
    transmission: 'Workshop Service',
    color: 'On-Site / Garage',
    price_etb: 2800,
    city: 'Arba Minch',
    district: 'Sikela',
    seller_type: 'verified_workshop',
    seller_name: 'Lake Chamo MotoCare Center',
    seller_phone: '+251 916 204 510',
    verified: 1,
    featured: 0,
    image_url: IMG_THREEWHEEL,
    description: 'Full fluid service, brake lining replacement, electrical harness check, and battery diagnostics for commuter bikes and commercial three-wheel fleets.',
    specs: { Turnaround: '2–4 Hours', FleetPlans: 'Monthly Contracts Available', Parts: 'OEM Spares On-Site' },
  },
];

let initialized = false;

export function initMotorExchangeDb(): void {
  if (initialized) return;

  motorExchangeDb.exec(`
    CREATE TABLE IF NOT EXISTS mx_categories (
      slug TEXT PRIMARY KEY,
      name_en TEXT NOT NULL,
      name_am TEXT NOT NULL,
      group_key TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      image_url TEXT NOT NULL DEFAULT '',
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS mx_listings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      title_am TEXT NOT NULL DEFAULT '',
      category_slug TEXT NOT NULL,
      condition TEXT NOT NULL CHECK(condition IN ('new','used','refurbished','service')),
      brand TEXT NOT NULL,
      model TEXT NOT NULL DEFAULT '',
      year INTEGER NOT NULL DEFAULT 2025,
      engine_cc INTEGER NOT NULL DEFAULT 0,
      powertrain TEXT NOT NULL DEFAULT 'petrol',
      battery_range_km INTEGER,
      mileage_km INTEGER NOT NULL DEFAULT 0,
      transmission TEXT NOT NULL DEFAULT '',
      color TEXT NOT NULL DEFAULT '',
      price_etb REAL NOT NULL,
      currency TEXT NOT NULL DEFAULT 'ETB',
      city TEXT NOT NULL,
      district TEXT NOT NULL DEFAULT '',
      seller_type TEXT NOT NULL DEFAULT 'dealer',
      seller_name TEXT NOT NULL,
      seller_phone TEXT NOT NULL,
      owner_user_id INTEGER,
      verified INTEGER NOT NULL DEFAULT 0,
      featured INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','sold','pending','archived')),
      image_url TEXT NOT NULL DEFAULT '',
      description TEXT NOT NULL DEFAULT '',
      specs_json TEXT NOT NULL DEFAULT '{}',
      views_count INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY(category_slug) REFERENCES mx_categories(slug)
    );

    CREATE TABLE IF NOT EXISTS mx_inquiries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      listing_id INTEGER NOT NULL,
      buyer_name TEXT NOT NULL,
      buyer_phone TEXT NOT NULL,
      buyer_email TEXT NOT NULL DEFAULT '',
      message TEXT NOT NULL DEFAULT '',
      offer_etb REAL,
      inquiry_type TEXT NOT NULL DEFAULT 'call_back',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY(listing_id) REFERENCES mx_listings(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_mx_listings_cat ON mx_listings(category_slug);
    CREATE INDEX IF NOT EXISTS idx_mx_listings_city ON mx_listings(city);
    CREATE INDEX IF NOT EXISTS idx_mx_listings_cond ON mx_listings(condition);
    CREATE INDEX IF NOT EXISTS idx_mx_listings_status ON mx_listings(status);
  `);

  const upsertCat = motorExchangeDb.prepare(`
    INSERT OR IGNORE INTO mx_categories (slug, name_en, name_am, group_key, description, image_url, sort_order)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);

  for (const c of MOTOR_CATEGORIES) {
    upsertCat.run(c.slug, c.name_en, c.name_am, c.group_key, c.description, c.image_url, c.sort_order);
  }

  const countRow = motorExchangeDb.prepare(`SELECT COUNT(*) as cnt FROM mx_listings`).get() as { cnt: number };
  if (countRow.cnt === 0) {
    const insertListing = motorExchangeDb.prepare(`
      INSERT INTO mx_listings (
        slug, title, title_am, category_slug, condition, brand, model, year,
        engine_cc, powertrain, battery_range_km, mileage_km, transmission, color,
        price_etb, currency, city, district, seller_type, seller_name, seller_phone,
        verified, featured, status, image_url, description, specs_json
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'ETB', ?, ?, ?, ?, ?, ?, ?, 'active', ?, ?, ?)
    `);
    for (const item of INITIAL_LISTINGS) {
      insertListing.run(
        item.slug,
        item.title,
        item.title_am,
        item.category_slug,
        item.condition,
        item.brand,
        item.model,
        item.year,
        item.engine_cc,
        item.powertrain,
        item.battery_range_km,
        item.mileage_km,
        item.transmission,
        item.color,
        item.price_etb,
        item.city,
        item.district,
        item.seller_type,
        item.seller_name,
        item.seller_phone,
        item.verified,
        item.featured,
        item.image_url,
        item.description,
        JSON.stringify(item.specs),
      );
    }
  }

  initialized = true;
}

function safeSlug(input: string): string {
  const base = input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  return `${base || 'motorcycle'}-${Date.now().toString(36).slice(-5)}`;
}

function sanitizeImageUrl(raw: unknown, fallbackCategory: string): string {
  const val = String(raw ?? '').trim();
  if (val.startsWith('/src/assets/') || val.startsWith('/uploads/') || val.startsWith('/images/')) {
    return val;
  }
  if (/^https?:\/\//i.test(val)) {
    return val.slice(0, 500);
  }
  const cat = MOTOR_CATEGORIES.find((c) => c.slug === fallbackCategory);
  return cat?.image_url || IMG_HERO;
}

function formatListing(row: Record<string, unknown>) {
  let specs: Record<string, string> = {};
  try {
    const parsed = JSON.parse(String(row.specs_json || '{}'));
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      specs = parsed as Record<string, string>;
    }
  } catch {
    specs = {};
  }
  return {
    id: Number(row.id),
    slug: String(row.slug),
    title: String(row.title),
    title_am: String(row.title_am || ''),
    category_slug: String(row.category_slug),
    category_name: String(row.category_name || row.category_slug),
    condition: String(row.condition),
    brand: String(row.brand),
    model: String(row.model || ''),
    year: Number(row.year || 2025),
    engine_cc: Number(row.engine_cc || 0),
    powertrain: String(row.powertrain || 'petrol'),
    battery_range_km: row.battery_range_km !== null && row.battery_range_km !== undefined ? Number(row.battery_range_km) : null,
    mileage_km: Number(row.mileage_km || 0),
    transmission: String(row.transmission || ''),
    color: String(row.color || ''),
    price_etb: Number(row.price_etb || 0),
    currency: String(row.currency || 'ETB'),
    city: String(row.city || 'Addis Ababa'),
    district: String(row.district || ''),
    seller_type: String(row.seller_type || 'dealer'),
    seller_name: String(row.seller_name || ''),
    seller_phone: String(row.seller_phone || ''),
    owner_user_id: row.owner_user_id !== null && row.owner_user_id !== undefined ? Number(row.owner_user_id) : null,
    verified: Boolean(row.verified),
    featured: Boolean(row.featured),
    status: String(row.status || 'active'),
    image_url: String(row.image_url || IMG_HERO),
    description: String(row.description || ''),
    specs,
    views_count: Number(row.views_count || 0),
    created_at: String(row.created_at || ''),
    updated_at: String(row.updated_at || ''),
  };
}

export function registerMotorExchangeRoutes(
  app: Express,
  deps: {
    attachUser: RequestHandler;
    requireRole: (roles: Array<'buyer' | 'seller' | 'admin'>) => RequestHandler;
  },
): void {
  initMotorExchangeDb();

  // 1. Live categories with dynamic SQL counts across all 15 categories
  app.get('/api/motor-exchange/categories', (_req: Request, res: Response) => {
    const categories = motorExchangeDb
      .prepare(`SELECT * FROM mx_categories ORDER BY sort_order ASC`)
      .all() as Array<Record<string, unknown>>;

    const rawCounts = motorExchangeDb
      .prepare(
        `SELECT category_slug, COUNT(*) as cnt FROM mx_listings WHERE status = 'active' GROUP BY category_slug`,
      )
      .all() as Array<{ category_slug: string; cnt: number }>;

    const countMap = new Map<string, number>();
    for (const r of rawCounts) countMap.set(r.category_slug, Number(r.cnt));

    const newCondCount = Number(
      (
        motorExchangeDb
          .prepare(`SELECT COUNT(*) as cnt FROM mx_listings WHERE status = 'active' AND condition = 'new'`)
          .get() as { cnt: number }
      ).cnt,
    );
    const usedCondCount = Number(
      (
        motorExchangeDb
          .prepare(`SELECT COUNT(*) as cnt FROM mx_listings WHERE status = 'active' AND condition = 'used'`)
          .get() as { cnt: number }
      ).cnt,
    );

    const payload = categories.map((c) => {
      const slug = String(c.slug);
      let count = countMap.get(slug) || 0;
      if (slug === 'new') count = newCondCount;
      if (slug === 'used') count = usedCondCount;
      return {
        slug,
        name_en: String(c.name_en),
        name_am: String(c.name_am),
        group_key: String(c.group_key),
        description: String(c.description),
        image_url: String(c.image_url),
        sort_order: Number(c.sort_order),
        count,
      };
    });

    res.json({ categories: payload });
  });

  // 2. Overview metrics & live filter facets
  app.get('/api/motor-exchange/overview', (_req: Request, res: Response) => {
    const summary = motorExchangeDb
      .prepare(
        `SELECT
          COUNT(*) as total_active,
          SUM(CASE WHEN powertrain = 'electric' THEN 1 ELSE 0 END) as electric_count,
          SUM(CASE WHEN verified = 1 THEN 1 ELSE 0 END) as verified_count,
          SUM(CASE WHEN condition = 'new' THEN 1 ELSE 0 END) as new_count,
          SUM(CASE WHEN condition = 'used' THEN 1 ELSE 0 END) as used_count,
          COALESCE(MIN(price_etb), 0) as min_price_etb,
          COALESCE(MAX(price_etb), 0) as max_price_etb,
          COALESCE(AVG(price_etb), 0) as avg_price_etb
         FROM mx_listings WHERE status = 'active'`,
      )
      .get() as Record<string, number>;

    const brands = (
      motorExchangeDb
        .prepare(`SELECT DISTINCT brand FROM mx_listings WHERE status = 'active' ORDER BY brand ASC`)
        .all() as Array<{ brand: string }>
    ).map((r) => r.brand);

    const cities = motorExchangeDb
      .prepare(
        `SELECT city, COUNT(*) as count FROM mx_listings WHERE status = 'active' GROUP BY city ORDER BY count DESC, city ASC`,
      )
      .all() as Array<{ city: string; count: number }>;

    const years = (
      motorExchangeDb
        .prepare(`SELECT DISTINCT year FROM mx_listings WHERE status = 'active' ORDER BY year DESC`)
        .all() as Array<{ year: number }>
    ).map((r) => Number(r.year));

    res.json({
      stats: {
        totalActive: Number(summary.total_active || 0),
        electricCount: Number(summary.electric_count || 0),
        verifiedCount: Number(summary.verified_count || 0),
        newCount: Number(summary.new_count || 0),
        usedCount: Number(summary.used_count || 0),
        citiesCount: cities.length,
        minPriceEtb: Number(summary.min_price_etb || 0),
        maxPriceEtb: Number(summary.max_price_etb || 0),
        avgPriceEtb: Math.round(Number(summary.avg_price_etb || 0)),
      },
      facets: { brands, cities, years },
    });
  });

  // 3. Multi-facet search & filtering
  app.get('/api/motor-exchange/listings', (req: Request, res: Response) => {
    const where: string[] = [`l.status = 'active'`];
    const params: Array<string | number> = [];

    const category = String(req.query.category || '').trim().toLowerCase();
    if (category && category !== 'all') {
      if (category === 'new') {
        where.push(`(l.category_slug = 'new' OR l.condition = 'new')`);
      } else if (category === 'used') {
        where.push(`(l.category_slug = 'used' OR l.condition = 'used')`);
      } else {
        where.push(`l.category_slug = ?`);
        params.push(category);
      }
    }

    const condition = String(req.query.condition || '').trim().toLowerCase();
    if (condition && ['new', 'used', 'refurbished', 'service'].includes(condition)) {
      where.push(`l.condition = ?`);
      params.push(condition);
    }

    const city = String(req.query.city || '').trim();
    if (city && city !== 'all') {
      where.push(`LOWER(l.city) = LOWER(?)`);
      params.push(city);
    }

    const brand = String(req.query.brand || '').trim();
    if (brand && brand !== 'all') {
      where.push(`LOWER(l.brand) = LOWER(?)`);
      params.push(brand);
    }

    const powertrain = String(req.query.powertrain || '').trim().toLowerCase();
    if (powertrain && ['petrol', 'electric', 'hybrid', 'accessory', 'service'].includes(powertrain)) {
      where.push(`l.powertrain = ?`);
      params.push(powertrain);
    }

    const sellerType = String(req.query.seller_type || '').trim().toLowerCase();
    if (sellerType && ['dealer', 'individual', 'verified_workshop', 'importer'].includes(sellerType)) {
      where.push(`l.seller_type = ?`);
      params.push(sellerType);
    }

    const verifiedOnly = String(req.query.verified || '').trim() === 'true';
    if (verifiedOnly) {
      where.push(`l.verified = 1`);
    }

    const minPrice = Number(req.query.minPrice);
    if (Number.isFinite(minPrice) && minPrice > 0) {
      where.push(`l.price_etb >= ?`);
      params.push(minPrice);
    }

    const maxPrice = Number(req.query.maxPrice);
    if (Number.isFinite(maxPrice) && maxPrice > 0) {
      where.push(`l.price_etb <= ?`);
      params.push(maxPrice);
    }

    const minCc = Number(req.query.minCc);
    if (Number.isFinite(minCc) && minCc > 0) {
      where.push(`l.engine_cc >= ?`);
      params.push(minCc);
    }

    const maxCc = Number(req.query.maxCc);
    if (Number.isFinite(maxCc) && maxCc > 0) {
      where.push(`l.engine_cc <= ?`);
      params.push(maxCc);
    }

    const minYear = Number(req.query.minYear);
    if (Number.isFinite(minYear) && minYear > 1990) {
      where.push(`l.year >= ?`);
      params.push(minYear);
    }

    const q = String(req.query.q || '').trim().slice(0, 120);
    if (q) {
      const like = `%${q}%`;
      where.push(
        `(l.title LIKE ? OR l.brand LIKE ? OR l.model LIKE ? OR l.city LIKE ? OR l.district LIKE ? OR l.description LIKE ?)`,
      );
      params.push(like, like, like, like, like, like);
    }

    const sortKey = String(req.query.sort || 'featured');
    let orderBy = `l.featured DESC, l.id DESC`;
    if (sortKey === 'newest') orderBy = `l.created_at DESC, l.id DESC`;
    if (sortKey === 'price_asc') orderBy = `l.price_etb ASC`;
    if (sortKey === 'price_desc') orderBy = `l.price_etb DESC`;
    if (sortKey === 'cc_desc') orderBy = `l.engine_cc DESC, l.battery_range_km DESC`;
    if (sortKey === 'views_desc') orderBy = `l.views_count DESC, l.featured DESC`;

    const rows = motorExchangeDb
      .prepare(
        `SELECT l.*, c.name_en as category_name
         FROM mx_listings l
         LEFT JOIN mx_categories c ON c.slug = l.category_slug
         WHERE ${where.join(' AND ')}
         ORDER BY ${orderBy}
         LIMIT 120`,
      )
      .all(...params) as Array<Record<string, unknown>>;

    res.json({ listings: rows.map(formatListing), total: rows.length });
  });

  // 4. Single listing detail + view counter increment
  app.get('/api/motor-exchange/listings/:idOrSlug', (req: Request, res: Response) => {
    const raw = String(req.params.idOrSlug || '').trim();
    if (!raw) {
      res.status(400).json({ error: 'Invalid listing identifier.' });
      return;
    }
    const isNum = /^\d+$/.test(raw);
    const row = motorExchangeDb
      .prepare(
        `SELECT l.*, c.name_en as category_name
         FROM mx_listings l
         LEFT JOIN mx_categories c ON c.slug = l.category_slug
         WHERE ${isNum ? 'l.id = ?' : 'l.slug = ?'} LIMIT 1`,
      )
      .get(isNum ? Number(raw) : raw) as Record<string, unknown> | undefined;

    if (!row) {
      res.status(404).json({ error: 'Motorcycle listing not found.' });
      return;
    }

    motorExchangeDb
      .prepare(`UPDATE mx_listings SET views_count = views_count + 1 WHERE id = ?`)
      .run(Number(row.id));

    const related = motorExchangeDb
      .prepare(
        `SELECT l.*, c.name_en as category_name
         FROM mx_listings l
         LEFT JOIN mx_categories c ON c.slug = l.category_slug
         WHERE l.status = 'active' AND l.category_slug = ? AND l.id != ?
         ORDER BY l.featured DESC, l.id DESC LIMIT 3`,
      )
      .all(String(row.category_slug), Number(row.id)) as Array<Record<string, unknown>>;

    res.json({
      listing: formatListing({ ...row, views_count: Number(row.views_count || 0) + 1 }),
      related: related.map(formatListing),
    });
  });

  // 5. Create listing (reuses existing FINDIT authentication)
  app.post(
    '/api/motor-exchange/listings',
    deps.requireRole(['buyer', 'seller', 'admin']),
    (req: AuthedReq, res: Response) => {
      const body = (req.body || {}) as Record<string, unknown>;
      const title = String(body.title || '').trim().slice(0, 140);
      const categorySlug = String(body.category_slug || '').trim().toLowerCase();
      const brand = String(body.brand || '').trim().slice(0, 60);
      const model = String(body.model || '').trim().slice(0, 80);
      const city = String(body.city || 'Addis Ababa').trim().slice(0, 60);
      const district = String(body.district || '').trim().slice(0, 80);
      const sellerName = String(body.seller_name || req.user?.name || '').trim().slice(0, 80);
      const sellerPhone = String(body.seller_phone || '').trim().slice(0, 32);
      const description = String(body.description || '').trim().slice(0, 1500);
      const priceEtb = Number(body.price_etb);
      const year = Math.min(2028, Math.max(1995, Math.round(Number(body.year) || 2025)));
      const engineCc = Math.max(0, Math.min(3000, Math.round(Number(body.engine_cc) || 0)));
      const mileageKm = Math.max(0, Math.round(Number(body.mileage_km) || 0));
      const batteryRangeKm =
        body.battery_range_km !== undefined && body.battery_range_km !== '' && body.battery_range_km !== null
          ? Math.max(0, Math.min(1200, Math.round(Number(body.battery_range_km))))
          : null;

      const validCond = ['new', 'used', 'refurbished', 'service'].includes(String(body.condition))
        ? String(body.condition)
        : 'used';
      const validPowertrain = ['petrol', 'electric', 'hybrid', 'accessory', 'service'].includes(String(body.powertrain))
        ? String(body.powertrain)
        : categorySlug === 'electric'
          ? 'electric'
          : categorySlug === 'services'
            ? 'service'
            : categorySlug === 'spare-parts' || categorySlug === 'gear'
              ? 'accessory'
              : 'petrol';
      const validSellerType = ['dealer', 'individual', 'verified_workshop', 'importer'].includes(String(body.seller_type))
        ? String(body.seller_type)
        : 'individual';

      if (!title || title.length < 4) {
        res.status(400).json({ error: 'Title must be at least 4 characters.' });
        return;
      }
      if (!brand) {
        res.status(400).json({ error: 'Brand / make is required.' });
        return;
      }
      if (!Number.isFinite(priceEtb) || priceEtb <= 0) {
        res.status(400).json({ error: 'Please enter a valid price in ETB.' });
        return;
      }
      if (!sellerPhone || sellerPhone.length < 7) {
        res.status(400).json({ error: 'Contact phone number is required.' });
        return;
      }

      const catExists = motorExchangeDb
        .prepare(`SELECT slug FROM mx_categories WHERE slug = ?`)
        .get(categorySlug);
      if (!catExists) {
        res.status(400).json({ error: 'Please choose a valid motorcycle category.' });
        return;
      }

      const slug = safeSlug(title);
      const imageUrl = sanitizeImageUrl(body.image_url, categorySlug);
      const isVerified = req.user?.role === 'admin' ? 1 : 0;

      const specsObj: Record<string, string> = {};
      if (body.specs && typeof body.specs === 'object' && !Array.isArray(body.specs)) {
        for (const [k, v] of Object.entries(body.specs as Record<string, unknown>).slice(0, 12)) {
          const cleanK = String(k).trim().slice(0, 40);
          const cleanV = String(v ?? '').trim().slice(0, 100);
          if (cleanK && cleanV) specsObj[cleanK] = cleanV;
        }
      }

      const result = motorExchangeDb
        .prepare(
          `INSERT INTO mx_listings (
            slug, title, title_am, category_slug, condition, brand, model, year,
            engine_cc, powertrain, battery_range_km, mileage_km, transmission, color,
            price_etb, currency, city, district, seller_type, seller_name, seller_phone,
            owner_user_id, verified, featured, status, image_url, description, specs_json
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'ETB', ?, ?, ?, ?, ?, ?, ?, 0, 'active', ?, ?, ?)`,
        )
        .run(
          slug,
          title,
          String(body.title_am || '').trim().slice(0, 140),
          categorySlug,
          validCond,
          brand,
          model,
          year,
          engineCc,
          validPowertrain,
          batteryRangeKm,
          mileageKm,
          String(body.transmission || '').trim().slice(0, 50),
          String(body.color || '').trim().slice(0, 50),
          priceEtb,
          city,
          district,
          validSellerType,
          sellerName || 'FINDIT Seller',
          sellerPhone,
          req.user!.id,
          isVerified,
          imageUrl,
          description,
          JSON.stringify(specsObj),
        );

      const created = motorExchangeDb
        .prepare(
          `SELECT l.*, c.name_en as category_name
           FROM mx_listings l
           LEFT JOIN mx_categories c ON c.slug = l.category_slug
           WHERE l.id = ?`,
        )
        .get(Number(result.lastInsertRowid)) as Record<string, unknown>;

      res.status(201).json({ listing: formatListing(created) });
    },
  );

  // 6. Owner/Admin edit or mark sold
  app.patch(
    '/api/motor-exchange/listings/:id',
    deps.requireRole(['buyer', 'seller', 'admin']),
    (req: AuthedReq, res: Response) => {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: 'Invalid listing ID.' });
        return;
      }
      const existing = motorExchangeDb
        .prepare(`SELECT * FROM mx_listings WHERE id = ?`)
        .get(id) as Record<string, unknown> | undefined;
      if (!existing) {
        res.status(404).json({ error: 'Listing not found.' });
        return;
      }
      const isAdmin = req.user!.role === 'admin';
      if (!isAdmin && Number(existing.owner_user_id) !== req.user!.id) {
        res.status(403).json({ error: 'Not authorized to modify this listing.' });
        return;
      }

      const body = (req.body || {}) as Record<string, unknown>;
      const status =
        body.status && ['active', 'sold', 'pending', 'archived'].includes(String(body.status))
          ? String(body.status)
          : String(existing.status);
      const priceEtb =
        body.price_etb !== undefined && Number.isFinite(Number(body.price_etb)) && Number(body.price_etb) > 0
          ? Number(body.price_etb)
          : Number(existing.price_etb);
      const verified = isAdmin && body.verified !== undefined ? (body.verified ? 1 : 0) : Number(existing.verified);
      const featured = isAdmin && body.featured !== undefined ? (body.featured ? 1 : 0) : Number(existing.featured);

      motorExchangeDb
        .prepare(
          `UPDATE mx_listings
           SET status = ?, price_etb = ?, verified = ?, featured = ?, updated_at = datetime('now')
           WHERE id = ?`,
        )
        .run(status, priceEtb, verified, featured, id);

      const updated = motorExchangeDb
        .prepare(
          `SELECT l.*, c.name_en as category_name
           FROM mx_listings l
           LEFT JOIN mx_categories c ON c.slug = l.category_slug
           WHERE l.id = ?`,
        )
        .get(id) as Record<string, unknown>;

      res.json({ listing: formatListing(updated) });
    },
  );

  // 7. Delete listing (owner or admin)
  app.delete(
    '/api/motor-exchange/listings/:id',
    deps.requireRole(['buyer', 'seller', 'admin']),
    (req: AuthedReq, res: Response) => {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: 'Invalid listing ID.' });
        return;
      }
      const existing = motorExchangeDb
        .prepare(`SELECT id, owner_user_id FROM mx_listings WHERE id = ?`)
        .get(id) as { id: number; owner_user_id: number | null } | undefined;
      if (!existing) {
        res.status(404).json({ error: 'Listing not found.' });
        return;
      }
      if (req.user!.role !== 'admin' && existing.owner_user_id !== req.user!.id) {
        res.status(403).json({ error: 'Not authorized to delete this listing.' });
        return;
      }
      motorExchangeDb.prepare(`DELETE FROM mx_listings WHERE id = ?`).run(id);
      res.json({ ok: true, deletedId: id });
    },
  );

  // 8. Buyer inquiry / test ride / service booking / offer
  app.post('/api/motor-exchange/inquiries', deps.attachUser, (req: AuthedReq, res: Response) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const listingId = Number(body.listing_id);
    const buyerName = String(body.buyer_name || req.user?.name || '').trim().slice(0, 80);
    const buyerPhone = String(body.buyer_phone || '').trim().slice(0, 32);
    const buyerEmail = String(body.buyer_email || req.user?.email || '').trim().slice(0, 120);
    const message = String(body.message || '').trim().slice(0, 1000);
    const offerEtb =
      body.offer_etb !== undefined && body.offer_etb !== '' && Number.isFinite(Number(body.offer_etb)) && Number(body.offer_etb) > 0
        ? Number(body.offer_etb)
        : null;
    const inquiryType = ['call_back', 'test_ride', 'price_offer', 'service_booking', 'inspection'].includes(
      String(body.inquiry_type),
    )
      ? String(body.inquiry_type)
      : 'call_back';

    if (!Number.isInteger(listingId) || listingId <= 0) {
      res.status(400).json({ error: 'Invalid listing reference.' });
      return;
    }
    if (!buyerName || !buyerPhone) {
      res.status(400).json({ error: 'Your name and phone number are required.' });
      return;
    }
    const listing = motorExchangeDb.prepare(`SELECT id, title, seller_name, seller_phone FROM mx_listings WHERE id = ?`).get(listingId) as
      | { id: number; title: string; seller_name: string; seller_phone: string }
      | undefined;
    if (!listing) {
      res.status(404).json({ error: 'Listing not found.' });
      return;
    }

    const result = motorExchangeDb
      .prepare(
        `INSERT INTO mx_inquiries (listing_id, buyer_name, buyer_phone, buyer_email, message, offer_etb, inquiry_type)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(listingId, buyerName, buyerPhone, buyerEmail, message, offerEtb, inquiryType);

    res.status(201).json({
      inquiryId: Number(result.lastInsertRowid),
      seller_name: listing.seller_name,
      seller_phone: listing.seller_phone,
      message: 'Your inquiry has been logged for the seller.',
    });
  });

  // 9. Admin or owner list of inquiries
  app.get(
    '/api/motor-exchange/inquiries',
    deps.requireRole(['admin']),
    (_req: AuthedReq, res: Response) => {
      const rows = motorExchangeDb
        .prepare(
          `SELECT i.*, l.title as listing_title, l.city as listing_city
           FROM mx_inquiries i
           JOIN mx_listings l ON l.id = i.listing_id
           ORDER BY i.created_at DESC
           LIMIT 100`,
        )
        .all();
      res.json({ inquiries: rows });
    },
  );
}
