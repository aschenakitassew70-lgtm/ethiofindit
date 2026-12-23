import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { Express, Request, RequestHandler, Response } from 'express';
import { openSafeDatabase } from './safeSqlite.ts';
import { db as marketplaceDb, recordInventoryChange } from './db.ts';
import {
  computeListingIntelligence,
  ensureMotorDiscoverySchema,
  registerMotorDiscoveryRoutes,
  recomputeAllPriceIntelligence,
  scanAnomalyFlags,
  startMotorExchangeScheduler,
} from './motorDiscoveryEngine.ts';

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

  const mxCols = (
    motorExchangeDb.prepare(`PRAGMA table_info(mx_listings)`).all() as Array<{ name: string }>
  ).map((c) => c.name);
  const ensureMxCol = (name: string, ddl: string) => {
    if (!mxCols.includes(name)) {
      motorExchangeDb.exec(`ALTER TABLE mx_listings ADD COLUMN ${name} ${ddl}`);
    }
  };
  ensureMxCol('linked_product_id', 'INTEGER DEFAULT NULL');
  ensureMxCol('stock', 'INTEGER NOT NULL DEFAULT 1');
  ensureMxCol('oem_part_number', `TEXT NOT NULL DEFAULT ''`);
  ensureMxCol('compatible_models_json', `TEXT NOT NULL DEFAULT '[]'`);
  ensureMxCol('part_category', `TEXT NOT NULL DEFAULT ''`);
  ensureMxCol('country', `TEXT NOT NULL DEFAULT 'Ethiopia'`);

  initialized = true;
}

export function syncMotorListingToProduct(mxId: number, actorUserId?: number | null): number | null {
  try {
    const mx = motorExchangeDb.prepare(`SELECT * FROM mx_listings WHERE id = ?`).get(mxId) as
      | Record<string, unknown>
      | undefined;
    if (!mx) return null;

    // External preview leads without inventory ownership stay outside checkout catalog
    if (String(mx.publication_status || '') === 'external_opportunity' && Number(mx.is_external_attributed || 0) === 1) {
      return mx.linked_product_id ? Number(mx.linked_product_id) : null;
    }

    const catSlug = String(mx.category_slug || 'commuter');
    const isSpareOrGear = catSlug === 'spare-parts' || catSlug === 'gear';
    const prodSubcat = isSpareOrGear ? 'spare-parts' : catSlug === 'services' ? 'services' : 'motorcycles';
    const approvalStatus =
      String(mx.publication_status || 'published') === 'published'
        ? 'approved'
        : ['rejected', 'expired'].includes(String(mx.publication_status || ''))
          ? 'rejected'
          : 'pending';
    const isAvailable =
      String(mx.status || 'active') === 'active' &&
      !['rejected', 'expired'].includes(String(mx.publication_status || ''));
    const rawStock = Number(mx.stock ?? 1);
    const effectiveStock = isAvailable ? (catSlug === 'services' ? Math.max(1, rawStock) : Math.max(0, rawStock)) : 0;

    let compatModels: string[] = [];
    try {
      const parsed = JSON.parse(String(mx.compatible_models_json || '[]'));
      if (Array.isArray(parsed)) compatModels = parsed.map((x) => String(x));
    } catch {
      compatModels = [];
    }

    let specsList: Array<{ label: string; value: string }> = [];
    try {
      const parsedSpecs = JSON.parse(String(mx.specs_json || '{}'));
      if (parsedSpecs && typeof parsedSpecs === 'object' && !Array.isArray(parsedSpecs)) {
        specsList = Object.entries(parsedSpecs as Record<string, unknown>).map(([k, v]) => ({
          label: k,
          value: String(v ?? ''),
        }));
      }
    } catch {
      specsList = [];
    }
    if (mx.oem_part_number) {
      specsList.unshift({ label: 'OEM Part Number', value: String(mx.oem_part_number) });
    }
    if (compatModels.length > 0) {
      specsList.push({ label: 'Compatible Bikes', value: compatModels.join(', ') });
    }

    const condMap: Record<string, string> = {
      new: 'Brand New',
      used: 'Used / Inspected',
      refurbished: 'Refurbished',
      service: 'Workshop Service',
    };
    const productCond = condMap[String(mx.condition || 'new')] || 'Brand New';
    const attrJson = JSON.stringify({
      mx_listing_id: mxId,
      mx_category: catSlug,
      oem_part_number: String(mx.oem_part_number || ''),
      part_category: String(mx.part_category || ''),
      compatible_models: compatModels,
      year: Number(mx.year || 2025),
      engine_cc: Number(mx.engine_cc || 0),
      powertrain: String(mx.powertrain || 'petrol'),
      mileage_km: Number(mx.mileage_km || 0),
      verification_level: Number(mx.verification_level || 1),
    });

    const existingId = mx.linked_product_id ? Number(mx.linked_product_id) : null;
    const prodBySlug = marketplaceDb
      .prepare(`SELECT id, stock FROM products WHERE slug = ? LIMIT 1`)
      .get(String(mx.slug)) as { id: number; stock: number } | undefined;
    const existingProd = existingId
      ? (marketplaceDb.prepare(`SELECT id, stock FROM products WHERE id = ?`).get(existingId) as
          | { id: number; stock: number }
          | undefined)
      : prodBySlug;

    if (existingProd) {
      const prevStock = Number(existingProd.stock || 0);
      marketplaceDb
        .prepare(
          `UPDATE products
           SET title = ?, title_am = ?, brand = ?, model = ?, department = 'Motors & Spare Parts',
               subdepartment = ?, category_slug = 'automotive-motorcycle', subcategory = ?,
               price_etb = ?, old_price_etb = ?, stock = ?, condition = ?, city = ?, city_origin = ?,
               image_url = ?, description = ?, specs_json = ?, attributes_json = ?,
               delivery_options = 'Showroom Pickup, Addis Same-Day Courier & Regional Bus Cargo',
               seller_id = COALESCE(seller_id, ?), seller_name = ?, seller_phone = ?,
               approval_status = ?, updated_at = datetime('now')
           WHERE id = ?`,
        )
        .run(
          String(mx.title),
          String(mx.title_am || ''),
          String(mx.brand || 'Motor Brand'),
          String(mx.model || ''),
          catSlug,
          prodSubcat,
          Number(mx.price_etb || 0),
          mx.previous_price_etb ? Number(mx.previous_price_etb) : null,
          effectiveStock,
          productCond,
          String(mx.city || 'Addis Ababa'),
          String(mx.city || 'Addis Ababa'),
          String(mx.image_url || IMG_HERO),
          String(mx.description || ''),
          JSON.stringify(specsList),
          attrJson,
          mx.owner_user_id ?? null,
          String(mx.seller_name || 'FINDIT Motor Seller'),
          String(mx.seller_phone || ''),
          approvalStatus,
          existingProd.id,
        );

      if (!existingId) {
        motorExchangeDb.prepare(`UPDATE mx_listings SET linked_product_id = ? WHERE id = ?`).run(existingProd.id, mxId);
      }
      if (prevStock !== effectiveStock) {
        recordInventoryChange({
          productId: existingProd.id,
          mxListingId: mxId,
          delta: effectiveStock - prevStock,
          previousStock: prevStock,
          newStock: effectiveStock,
          reason: 'mx_sync_update',
          referenceId: `mx:${mxId}`,
          actorUserId: actorUserId ?? null,
        });
      }
      return existingProd.id;
    }

    const baseSlug = String(mx.slug || `mx-${mxId}`).slice(0, 72);
    const conflictSlug = marketplaceDb.prepare(`SELECT id FROM products WHERE slug = ?`).get(baseSlug);
    const prodSlug = conflictSlug ? `${baseSlug}-mx${mxId}` : baseSlug;
    const sku = `MX-${String(mxId).padStart(4, '0')}`;

    const ins = marketplaceDb
      .prepare(
        `INSERT INTO products (
          slug, title, title_am, brand, model, sku, department, subdepartment, category_slug, subcategory,
          price_etb, old_price_etb, wholesale_price_etb, moq, stock, condition, city, city_origin, country,
          origin_type, image_url, emoji, tag, description, description_am, specs_json, attributes_json,
          delivery_options, seller_id, seller_name, seller_phone, featured, approval_status
        ) VALUES (?, ?, ?, ?, ?, ?, 'Motors & Spare Parts', ?, 'automotive-motorcycle', ?, ?, ?, NULL, 1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Showroom Pickup, Addis Same-Day Courier & Regional Bus Cargo', ?, ?, ?, ?, ?)`,
      )
      .run(
        prodSlug,
        String(mx.title),
        String(mx.title_am || ''),
        String(mx.brand || 'Motor Brand'),
        String(mx.model || ''),
        sku,
        catSlug,
        prodSubcat,
        Number(mx.price_etb || 0),
        mx.previous_price_etb ? Number(mx.previous_price_etb) : null,
        effectiveStock,
        productCond,
        String(mx.city || 'Addis Ababa'),
        String(mx.city || 'Addis Ababa'),
        String(mx.country || 'Ethiopia'),
        String(mx.country || 'Ethiopia').toLowerCase() === 'ethiopia' ? 'local' : 'global',
        String(mx.image_url || IMG_HERO),
        isSpareOrGear ? '⚙️' : '🏍️',
        Number(mx.verified || 0) ? 'Verified Motor' : 'Motor Exchange',
        String(mx.description || ''),
        String(mx.title_am || mx.description || ''),
        JSON.stringify(specsList),
        attrJson,
        mx.owner_user_id ?? null,
        String(mx.seller_name || 'FINDIT Motor Seller'),
        String(mx.seller_phone || ''),
        Number(mx.featured || 0),
        approvalStatus,
      );

    const newProductId = Number(ins.lastInsertRowid);
    motorExchangeDb.prepare(`UPDATE mx_listings SET linked_product_id = ? WHERE id = ?`).run(newProductId, mxId);
    marketplaceDb
      .prepare(`INSERT INTO product_images (product_id, image_url, sort_order, is_primary) VALUES (?, ?, 0, 1)`)
      .run(newProductId, String(mx.image_url || IMG_HERO));
    recordInventoryChange({
      productId: newProductId,
      mxListingId: mxId,
      delta: effectiveStock,
      previousStock: 0,
      newStock: effectiveStock,
      reason: 'mx_listing_created',
      referenceId: `mx:${mxId}`,
      actorUserId: actorUserId ?? null,
    });
    return newProductId;
  } catch {
    return null;
  }
}

export function syncProductToMotorListing(productId: number): number | null {
  try {
    const prod = marketplaceDb.prepare(`SELECT * FROM products WHERE id = ?`).get(productId) as
      | Record<string, unknown>
      | undefined;
    if (!prod) return null;
    if (String(prod.category_slug || '') !== 'automotive-motorcycle') return null;

    let attrs: Record<string, unknown> = {};
    try {
      attrs = JSON.parse(String(prod.attributes_json || '{}'));
    } catch {
      attrs = {};
    }

    const linkedMx =
      (attrs.mx_listing_id
        ? (motorExchangeDb
            .prepare(`SELECT * FROM mx_listings WHERE id = ?`)
            .get(Number(attrs.mx_listing_id)) as Record<string, unknown> | undefined)
        : undefined) ||
      (motorExchangeDb
        .prepare(`SELECT * FROM mx_listings WHERE linked_product_id = ? OR slug = ? LIMIT 1`)
        .get(productId, String(prod.slug || '')) as Record<string, unknown> | undefined);

    const stock = Math.max(0, Math.trunc(Number(prod.stock ?? 0)));
    const approvalStatus = String(prod.approval_status || 'pending');
    const pubStatus =
      approvalStatus === 'approved' ? 'published' : approvalStatus === 'rejected' ? 'rejected' : 'review_queue';
    const mxStatus =
      approvalStatus === 'rejected' ? 'archived' : stock <= 0 ? 'sold' : 'active';

    if (linkedMx) {
      motorExchangeDb
        .prepare(
          `UPDATE mx_listings
           SET linked_product_id = ?, title = ?, title_am = ?, price_etb = ?, stock = ?,
               status = ?, publication_status = ?, verified = ?,
               last_updated_at = datetime('now'), updated_at = datetime('now')
           WHERE id = ?`,
        )
        .run(
          productId,
          String(prod.title || linkedMx.title),
          String(prod.title_am || linkedMx.title_am || ''),
          Number(prod.price_etb || linkedMx.price_etb),
          stock,
          mxStatus,
          pubStatus,
          approvalStatus === 'approved' ? 1 : Number(linkedMx.verified || 0),
          Number(linkedMx.id),
        );
      return Number(linkedMx.id);
    }

    const subcat = String(prod.subcategory || prod.subdepartment || '').toLowerCase();
    const isSpare = subcat.includes('spare') || String(prod.sku || '').startsWith('SP-');
    const catSlug = isSpare ? 'spare-parts' : subcat === 'gear' ? 'gear' : subcat === 'services' ? 'services' : 'commuter';
    const compatRaw = attrs.compatible_models ?? attrs.compatibleModels;
    const compatArr = Array.isArray(compatRaw)
      ? compatRaw.map((x) => String(x).trim()).filter(Boolean)
      : typeof compatRaw === 'string' && compatRaw.trim()
        ? compatRaw.split(/[,;]+/).map((x) => x.trim()).filter(Boolean)
        : prod.model
          ? [String(prod.model)]
          : [];
    const oem = String(attrs.oem_part_number || attrs.oemPartNumber || '');
    const partCat = String(attrs.part_category || attrs.partCategory || (isSpare ? 'Spare Parts' : ''));
    const condRaw = String(prod.condition || attrs.condition || 'Brand New').toLowerCase();
    const cond: 'new' | 'used' | 'refurbished' | 'service' =
      condRaw.includes('used') ? 'used' : condRaw.includes('refurb') ? 'refurbished' : condRaw.includes('service') ? 'service' : 'new';

    const specsObj: Record<string, string> = {};
    try {
      const parsedSpecs = JSON.parse(String(prod.specs_json || '[]'));
      if (Array.isArray(parsedSpecs)) {
        for (const item of parsedSpecs) {
          if (item && typeof item === 'object' && 'label' in item && 'value' in item) {
            specsObj[String((item as Record<string, unknown>).label)] = String((item as Record<string, unknown>).value);
          }
        }
      }
    } catch {
      // ignore
    }

    const nowIso = new Date().toISOString();
    const expiresAt = new Date(Date.now() + 21 * 24 * 60 * 60 * 1000).toISOString();
    const ins = motorExchangeDb
      .prepare(
        `INSERT INTO mx_listings (
          slug, title, title_am, category_slug, condition, brand, model, year,
          engine_cc, powertrain, mileage_km, transmission, color, price_etb, previous_price_etb,
          currency, city, district, seller_type, seller_name, seller_phone, owner_user_id,
          verified, featured, status, image_url, description, specs_json,
          linked_product_id, stock, oem_part_number, compatible_models_json, part_category,
          source_key, source_name, original_posted_at, last_updated_at, discovered_at,
          last_availability_check_at, expires_at, image_permission, publication_status,
          authorization_status, verification_level, reliability_score, is_external_attributed
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 'OEM Direct', 'Standard', ?, ?, 'ETB', ?, '', 'dealer', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'findit_seller', 'FINDIT Direct Verified Sellers', ?, ?, ?, ?, ?, 'authorized_studio', ?, ?, ?, 94, 0)`,
      )
      .run(
        String(prod.slug),
        String(prod.title),
        String(prod.title_am || ''),
        catSlug,
        cond,
        String(prod.brand || 'OEM'),
        String(prod.model || ''),
        Number(attrs.year || 2025),
        Number(attrs.engine_cc || (isSpare ? 0 : 150)),
        isSpare ? 'accessory' : 'petrol',
        Number(prod.price_etb || 0),
        prod.old_price_etb ? Number(prod.old_price_etb) : null,
        String(prod.city || 'Addis Ababa'),
        String(prod.seller_name || 'FINDIT Motor Supplier'),
        String(prod.seller_phone || '+251 911 000 000'),
        prod.seller_id ?? null,
        approvalStatus === 'approved' ? 1 : 0,
        Number(prod.featured || 0),
        mxStatus,
        String(prod.image_url || IMG_GEAR_PARTS),
        String(prod.description || ''),
        JSON.stringify(specsObj),
        productId,
        stock,
        oem,
        JSON.stringify(compatArr),
        partCat,
        nowIso,
        nowIso,
        nowIso,
        nowIso,
        expiresAt,
        pubStatus,
        approvalStatus === 'approved' ? 'authorized' : 'pending_admin_review',
        approvalStatus === 'approved' ? 2 : 1,
      );
    return Number(ins.lastInsertRowid);
  } catch {
    return null;
  }
}

export function syncAllMotorAndSpareParts(): void {
  const firstPartyMx = motorExchangeDb
    .prepare(
      `SELECT id FROM mx_listings
       WHERE publication_status = 'published' AND is_external_attributed = 0`,
    )
    .all() as Array<{ id: number }>;
  for (const row of firstPartyMx) {
    syncMotorListingToProduct(Number(row.id));
  }

  const autoProducts = marketplaceDb
    .prepare(`SELECT id FROM products WHERE category_slug = 'automotive-motorcycle'`)
    .all() as Array<{ id: number }>;
  for (const row of autoProducts) {
    syncProductToMotorListing(Number(row.id));
  }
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
  let riskFlags: string[] = [];
  try {
    const parsedFlags = JSON.parse(String(row.risk_flags_json || '[]'));
    if (Array.isArray(parsedFlags)) {
      riskFlags = parsedFlags.map((x) => String(x));
    }
  } catch {
    riskFlags = [];
  }
  let compatibleModels: string[] = [];
  try {
    const parsedCompat = JSON.parse(String(row.compatible_models_json || '[]'));
    if (Array.isArray(parsedCompat)) {
      compatibleModels = parsedCompat.map((x) => String(x));
    }
  } catch {
    compatibleModels = [];
  }
  return {
    id: Number(row.id),
    linked_product_id:
      row.linked_product_id !== null && row.linked_product_id !== undefined ? Number(row.linked_product_id) : null,
    stock: row.stock !== null && row.stock !== undefined ? Number(row.stock) : 1,
    oem_part_number: String(row.oem_part_number || ''),
    part_category: String(row.part_category || ''),
    compatible_models: compatibleModels,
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
    previous_price_etb:
      row.previous_price_etb !== null && row.previous_price_etb !== undefined ? Number(row.previous_price_etb) : null,
    currency: String(row.currency || 'ETB'),
    city: String(row.city || 'Addis Ababa'),
    country: String(row.country || 'Ethiopia'),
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
    source_key: String(row.source_key || 'findit_seller'),
    source_name: String(row.source_name || 'FINDIT Direct Verified Sellers'),
    source_url: String(row.source_url || ''),
    original_listing_url: String(row.original_listing_url || ''),
    original_posted_at: String(row.original_posted_at || row.created_at || ''),
    last_updated_at: String(row.last_updated_at || row.updated_at || ''),
    discovered_at: String(row.discovered_at || row.created_at || ''),
    seller_confirmed_at: String(row.seller_confirmed_at || ''),
    last_availability_check_at: String(row.last_availability_check_at || ''),
    expires_at: String(row.expires_at || ''),
    image_permission: String(row.image_permission || 'authorized_studio'),
    publication_status: String(row.publication_status || 'published'),
    authorization_status: String(row.authorization_status || 'authorized'),
    verification_level: Number(row.verification_level ?? (row.verified ? 2 : 1)),
    verification_notes: String(row.verification_notes || ''),
    risk_flags: riskFlags,
    reliability_score: Number(row.reliability_score || 85),
    registration_status: String(row.registration_status || 'Cleared / Plate Ready'),
    warranty_info: String(row.warranty_info || ''),
    engine_type: String(row.engine_type || ''),
    estimated_market_price_etb: Number(row.estimated_market_price_etb || 0),
    comparable_count: Number(row.comparable_count || 0),
    max_recommended_buy_etb: Number(row.max_recommended_buy_etb || 0),
    est_repair_cost_etb: Number(row.est_repair_cost_etb || 0),
    est_transport_cost_etb: Number(row.est_transport_cost_etb || 0),
    est_docs_cost_etb: Number(row.est_docs_cost_etb || 0),
    expected_resale_etb: Number(row.expected_resale_etb || 0),
    est_net_profit_etb: Number(row.est_net_profit_etb || 0),
    est_roi_pct: Number(row.est_roi_pct || 0),
    opportunity_score: Number(row.opportunity_score || 0),
    is_external_attributed: Boolean(row.is_external_attributed),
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
  ensureMotorDiscoverySchema();
  syncAllMotorAndSpareParts();
  registerMotorDiscoveryRoutes(app, { requireRole: deps.requireRole });
  startMotorExchangeScheduler();

  const ACTIVE_PUB_SQL = `status = 'active' AND publication_status IN ('published', 'external_opportunity') AND (stock > 0 OR category_slug = 'services')`;

  // 1. Live categories with dynamic SQL counts across all 15 categories
  app.get('/api/motor-exchange/categories', (_req: Request, res: Response) => {
    const categories = motorExchangeDb
      .prepare(`SELECT * FROM mx_categories ORDER BY sort_order ASC`)
      .all() as Array<Record<string, unknown>>;

    const rawCounts = motorExchangeDb
      .prepare(
        `SELECT category_slug, COUNT(*) as cnt FROM mx_listings WHERE ${ACTIVE_PUB_SQL} GROUP BY category_slug`,
      )
      .all() as Array<{ category_slug: string; cnt: number }>;

    const countMap = new Map<string, number>();
    for (const r of rawCounts) countMap.set(r.category_slug, Number(r.cnt));

    const newCondCount = Number(
      (
        motorExchangeDb
          .prepare(`SELECT COUNT(*) as cnt FROM mx_listings WHERE ${ACTIVE_PUB_SQL} AND condition = 'new'`)
          .get() as { cnt: number }
      ).cnt,
    );
    const usedCondCount = Number(
      (
        motorExchangeDb
          .prepare(`SELECT COUNT(*) as cnt FROM mx_listings WHERE ${ACTIVE_PUB_SQL} AND condition = 'used'`)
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
          SUM(CASE WHEN verified = 1 AND verification_level >= 2 THEN 1 ELSE 0 END) as verified_count,
          SUM(CASE WHEN COALESCE(NULLIF(original_posted_at, ''), created_at) >= datetime('now', '-7 days') THEN 1 ELSE 0 END) as fresh7d_count,
          SUM(CASE WHEN is_external_attributed = 1 THEN 1 ELSE 0 END) as external_count,
          SUM(CASE WHEN condition = 'new' THEN 1 ELSE 0 END) as new_count,
          SUM(CASE WHEN condition = 'used' THEN 1 ELSE 0 END) as used_count,
          COALESCE(MIN(price_etb), 0) as min_price_etb,
          COALESCE(MAX(price_etb), 0) as max_price_etb,
          COALESCE(AVG(price_etb), 0) as avg_price_etb
         FROM mx_listings WHERE ${ACTIVE_PUB_SQL}`,
      )
      .get() as Record<string, number>;

    const brands = (
      motorExchangeDb
        .prepare(`SELECT DISTINCT brand FROM mx_listings WHERE ${ACTIVE_PUB_SQL} ORDER BY brand ASC`)
        .all() as Array<{ brand: string }>
    ).map((r) => r.brand);

    const models = (
      motorExchangeDb
        .prepare(`SELECT DISTINCT model FROM mx_listings WHERE ${ACTIVE_PUB_SQL} AND model != '' ORDER BY model ASC`)
        .all() as Array<{ model: string }>
    ).map((r) => r.model);

    const cities = motorExchangeDb
      .prepare(
        `SELECT city, COUNT(*) as count FROM mx_listings WHERE ${ACTIVE_PUB_SQL} GROUP BY city ORDER BY count DESC, city ASC`,
      )
      .all() as Array<{ city: string; count: number }>;

    const countries = motorExchangeDb
      .prepare(
        `SELECT COALESCE(NULLIF(country, ''), 'Ethiopia') as country, COUNT(*) as count FROM mx_listings WHERE ${ACTIVE_PUB_SQL} GROUP BY COALESCE(NULLIF(country, ''), 'Ethiopia') ORDER BY count DESC, country ASC`,
      )
      .all() as Array<{ country: string; count: number }>;

    const years = (
      motorExchangeDb
        .prepare(`SELECT DISTINCT year FROM mx_listings WHERE ${ACTIVE_PUB_SQL} ORDER BY year DESC`)
        .all() as Array<{ year: number }>
    ).map((r) => Number(r.year));

    const registrations = (
      motorExchangeDb
        .prepare(
          `SELECT DISTINCT registration_status FROM mx_listings WHERE ${ACTIVE_PUB_SQL} AND registration_status != '' ORDER BY registration_status ASC`,
        )
        .all() as Array<{ registration_status: string }>
    ).map((r) => r.registration_status);

    res.json({
      stats: {
        totalActive: Number(summary.total_active || 0),
        electricCount: Number(summary.electric_count || 0),
        verifiedCount: Number(summary.verified_count || 0),
        fresh7dCount: Number(summary.fresh7d_count || 0),
        externalCount: Number(summary.external_count || 0),
        newCount: Number(summary.new_count || 0),
        usedCount: Number(summary.used_count || 0),
        citiesCount: cities.length,
        minPriceEtb: Number(summary.min_price_etb || 0),
        maxPriceEtb: Number(summary.max_price_etb || 0),
        avgPriceEtb: Math.round(Number(summary.avg_price_etb || 0)),
        targetInventory: 100,
        missingFromTarget: Math.max(0, 100 - Number(summary.total_active || 0)),
      },
      facets: { brands, models, cities, countries, years, registrations },
    });
  });

  // 2b. Curated 10 Homepage Sections & 100-Listing Freshness Target Progress
  app.get('/api/motor-exchange/sections', (req: Request, res: Response) => {
    const requestedCity = String(req.query.city || 'Addis Ababa').trim() || 'Addis Ababa';
    const baseSelect = `SELECT l.*, c.name_en as category_name FROM mx_listings l LEFT JOIN mx_categories c ON c.slug = l.category_slug WHERE l.status = 'active' AND l.publication_status IN ('published', 'external_opportunity') AND (l.stock > 0 OR l.category_slug = 'services')`;

    const latest7d = (
      motorExchangeDb
        .prepare(`${baseSelect} ORDER BY COALESCE(NULLIF(l.original_posted_at, ''), l.created_at) DESC, l.id DESC LIMIT 6`)
        .all() as Array<Record<string, unknown>>
    ).map(formatListing);

    const bestDeals = (
      motorExchangeDb
        .prepare(`${baseSelect} AND l.category_slug NOT IN ('spare-parts','gear','services') ORDER BY l.opportunity_score DESC, l.est_roi_pct DESC LIMIT 6`)
        .all() as Array<Record<string, unknown>>
    ).map(formatListing);

    const verifiedDealer = (
      motorExchangeDb
        .prepare(`${baseSelect} AND l.seller_type IN ('dealer', 'importer') AND (l.verified = 1 OR l.verification_level >= 2) ORDER BY l.verification_level DESC, l.featured DESC, l.id DESC LIMIT 6`)
        .all() as Array<Record<string, unknown>>
    ).map(formatListing);

    const affordable = (
      motorExchangeDb
        .prepare(`${baseSelect} AND l.category_slug NOT IN ('spare-parts','gear','services') AND l.price_etb <= 360000 ORDER BY l.price_etb ASC LIMIT 6`)
        .all() as Array<Record<string, unknown>>
    ).map(formatListing);

    const sport = (
      motorExchangeDb
        .prepare(`${baseSelect} AND l.category_slug IN ('sport', 'street') ORDER BY l.opportunity_score DESC, l.engine_cc DESC LIMIT 6`)
        .all() as Array<Record<string, unknown>>
    ).map(formatListing);

    const electric = (
      motorExchangeDb
        .prepare(`${baseSelect} AND (l.powertrain = 'electric' OR l.category_slug = 'electric') ORDER BY l.opportunity_score DESC, l.id DESC LIMIT 6`)
        .all() as Array<Record<string, unknown>>
    ).map(formatListing);

    const bestResale = (
      motorExchangeDb
        .prepare(`${baseSelect} AND l.est_net_profit_etb > 0 ORDER BY l.est_roi_pct DESC, l.est_net_profit_etb DESC LIMIT 6`)
        .all() as Array<Record<string, unknown>>
    ).map(formatListing);

    let nearYouRows = motorExchangeDb
      .prepare(`${baseSelect} AND LOWER(l.city) = LOWER(?) ORDER BY l.opportunity_score DESC, l.id DESC LIMIT 6`)
      .all(requestedCity) as Array<Record<string, unknown>>;
    if (nearYouRows.length === 0) {
      nearYouRows = motorExchangeDb
        .prepare(`${baseSelect} ORDER BY l.opportunity_score DESC, l.id DESC LIMIT 6`)
        .all() as Array<Record<string, unknown>>;
    }
    const nearYou = nearYouRows.map(formatListing);

    let reducedRows = motorExchangeDb
      .prepare(`${baseSelect} AND l.previous_price_etb IS NOT NULL AND l.previous_price_etb > l.price_etb ORDER BY (l.previous_price_etb - l.price_etb) DESC LIMIT 6`)
      .all() as Array<Record<string, unknown>>;
    if (reducedRows.length === 0) {
      reducedRows = motorExchangeDb
        .prepare(`${baseSelect} AND l.estimated_market_price_etb > l.price_etb AND l.category_slug NOT IN ('spare-parts','gear','services') ORDER BY (l.estimated_market_price_etb - l.price_etb) DESC LIMIT 6`)
        .all() as Array<Record<string, unknown>>;
    }
    const reducedPrices = reducedRows.map(formatListing);

    const progressRow = motorExchangeDb
      .prepare(
        `SELECT COUNT(*) as total_active,
                SUM(CASE WHEN verified = 1 OR verification_level >= 2 THEN 1 ELSE 0 END) as verified_count,
                SUM(CASE WHEN is_external_attributed = 1 THEN 1 ELSE 0 END) as external_count,
                MAX(COALESCE(NULLIF(original_posted_at, ''), created_at)) as latest_posted_at
         FROM mx_listings WHERE ${ACTIVE_PUB_SQL}`,
      )
      .get() as Record<string, unknown>;

    const totalActive = Number(progressRow.total_active || 0);
    res.json({
      targetProgress: {
        totalActive,
        target: 100,
        missingGap: Math.max(0, 100 - totalActive),
        verifiedCount: Number(progressRow.verified_count || 0),
        externalPreviewCount: Number(progressRow.external_count || 0),
        latestPostedAt: String(progressRow.latest_posted_at || ''),
      },
      nearYouCity: requestedCity,
      sections: {
        latest7d,
        bestDeals,
        verifiedDealer,
        affordable,
        sport,
        electric,
        bestResale,
        nearYou,
        reducedPrices,
      },
    });
  });

  // 3. Multi-facet search & filtering
  app.get('/api/motor-exchange/listings', (req: Request, res: Response) => {
    const where: string[] = [
      `l.status = 'active'`,
      `l.publication_status IN ('published', 'external_opportunity')`,
      `(l.stock > 0 OR l.category_slug = 'services')`,
    ];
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

    const section = String(req.query.section || '').trim().toLowerCase();
    if (section === 'latest_7d') {
      where.push(`COALESCE(NULLIF(l.original_posted_at, ''), l.created_at) >= datetime('now', '-7 days')`);
    } else if (section === 'best_deals') {
      where.push(`l.opportunity_score >= 65 AND l.category_slug NOT IN ('spare-parts','gear','services')`);
    } else if (section === 'verified_dealer') {
      where.push(`l.seller_type IN ('dealer','importer') AND (l.verified = 1 OR l.verification_level >= 2)`);
    } else if (section === 'affordable') {
      where.push(`l.price_etb <= 360000 AND l.category_slug NOT IN ('spare-parts','gear','services')`);
    } else if (section === 'sport') {
      where.push(`l.category_slug IN ('sport','street')`);
    } else if (section === 'electric') {
      where.push(`(l.powertrain = 'electric' OR l.category_slug = 'electric')`);
    } else if (section === 'best_resale') {
      where.push(`l.est_net_profit_etb > 0`);
    } else if (section === 'price_reduced') {
      where.push(`((l.previous_price_etb IS NOT NULL AND l.previous_price_etb > l.price_etb) OR l.estimated_market_price_etb > l.price_etb)`);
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

    const country = String(req.query.country || '').trim();
    if (country && country.toLowerCase() !== 'all') {
      where.push(`LOWER(COALESCE(NULLIF(l.country, ''), 'Ethiopia')) = LOWER(?)`);
      params.push(country);
    }

    const brand = String(req.query.brand || '').trim();
    if (brand && brand !== 'all') {
      where.push(`LOWER(l.brand) = LOWER(?)`);
      params.push(brand);
    }

    const model = String(req.query.model || '').trim();
    if (model && model !== 'all') {
      where.push(`(LOWER(l.model) LIKE LOWER(?) OR LOWER(l.title) LIKE LOWER(?))`);
      params.push(`%${model}%`, `%${model}%`);
    }

    const registration = String(req.query.registration || '').trim();
    if (registration && registration !== 'all') {
      where.push(`LOWER(l.registration_status) LIKE LOWER(?)`);
      params.push(`%${registration}%`);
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
      where.push(`(l.verified = 1 AND l.verification_level >= 2)`);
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

    const oem = String(req.query.oem || '').trim();
    if (oem) {
      where.push(`LOWER(l.oem_part_number) LIKE LOWER(?)`);
      params.push(`%${oem}%`);
    }

    const compatibleModel = String(req.query.compatibleModel || '').trim();
    if (compatibleModel) {
      where.push(`(LOWER(l.compatible_models_json) LIKE LOWER(?) OR LOWER(l.model) LIKE LOWER(?) OR LOWER(l.title) LIKE LOWER(?))`);
      params.push(`%${compatibleModel}%`, `%${compatibleModel}%`, `%${compatibleModel}%`);
    }

    const q = String(req.query.q || '').trim().slice(0, 120);
    if (q) {
      const like = `%${q}%`;
      where.push(
        `(l.title LIKE ? OR l.brand LIKE ? OR l.model LIKE ? OR l.city LIKE ? OR l.district LIKE ? OR l.description LIKE ? OR l.oem_part_number LIKE ? OR l.compatible_models_json LIKE ?)`,
      );
      params.push(like, like, like, like, like, like, like, like);
    }

    const sortKey = String(req.query.sort || 'featured');
    let orderBy = `l.featured DESC, l.opportunity_score DESC, l.id DESC`;
    if (sortKey === 'newest') orderBy = `COALESCE(NULLIF(l.original_posted_at, ''), l.created_at) DESC, l.id DESC`;
    if (sortKey === 'opportunity_desc') orderBy = `l.opportunity_score DESC, l.id DESC`;
    if (sortKey === 'resale_desc') orderBy = `l.est_roi_pct DESC, l.est_net_profit_etb DESC`;
    if (sortKey === 'price_drop') orderBy = `(COALESCE(l.previous_price_etb, l.estimated_market_price_etb) - l.price_etb) DESC, l.opportunity_score DESC`;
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
         LIMIT 150`,
      )
      .all(...params) as Array<Record<string, unknown>>;

    res.json({ listings: rows.map(formatListing), total: rows.length });
  });

  // 3b. Compatibility & Multi-Supplier Comparison
  app.get('/api/motor-exchange/compatibility', (req: Request, res: Response) => {
    const model = String(req.query.model || '').trim();
    const oem = String(req.query.oem || '').trim();
    const q = String(req.query.q || '').trim();
    const category = String(req.query.category || '').trim().toLowerCase();

    const where: string[] = [
      `l.status = 'active'`,
      `l.publication_status IN ('published', 'external_opportunity')`,
      `(l.stock > 0 OR l.category_slug = 'services')`,
    ];
    const params: Array<string | number> = [];

    if (category && category !== 'all') {
      where.push(`l.category_slug = ?`);
      params.push(category);
    } else {
      where.push(`l.category_slug IN ('spare-parts', 'gear', 'services', 'commuter', 'sport', 'electric')`);
    }

    if (model) {
      where.push(`(LOWER(l.compatible_models_json) LIKE LOWER(?) OR LOWER(l.model) LIKE LOWER(?) OR LOWER(l.title) LIKE LOWER(?))`);
      params.push(`%${model}%`, `%${model}%`, `%${model}%`);
    }
    if (oem) {
      where.push(`LOWER(l.oem_part_number) LIKE LOWER(?)`);
      params.push(`%${oem}%`);
    }
    if (q) {
      const like = `%${q}%`;
      where.push(`(l.title LIKE ? OR l.brand LIKE ? OR l.model LIKE ? OR l.oem_part_number LIKE ? OR l.compatible_models_json LIKE ?)`);
      params.push(like, like, like, like, like);
    }

    const items = (
      motorExchangeDb
        .prepare(
          `SELECT l.*, c.name_en as category_name
           FROM mx_listings l
           LEFT JOIN mx_categories c ON c.slug = l.category_slug
           WHERE ${where.join(' AND ')}
           ORDER BY l.price_etb ASC, l.verified DESC
           LIMIT 80`,
        )
        .all(...params) as Array<Record<string, unknown>>
    ).map(formatListing);

    const bySupplierMap = new Map<string, {
      supplierName: string;
      city: string;
      verified: boolean;
      itemCount: number;
      minPriceEtb: number;
      avgPriceEtb: number;
      totalStock: number;
      items: ReturnType<typeof formatListing>[];
    }>();

    for (const item of items) {
      const key = `${item.seller_name.toLowerCase()}|${item.city.toLowerCase()}`;
      const existingGroup = bySupplierMap.get(key);
      if (existingGroup) {
        existingGroup.itemCount += 1;
        existingGroup.minPriceEtb = Math.min(existingGroup.minPriceEtb, item.price_etb);
        existingGroup.totalStock += item.stock;
        existingGroup.items.push(item);
        existingGroup.avgPriceEtb = Math.round(
          existingGroup.items.reduce((s, x) => s + x.price_etb, 0) / existingGroup.items.length,
        );
      } else {
        bySupplierMap.set(key, {
          supplierName: item.seller_name,
          city: item.city,
          verified: item.verified,
          itemCount: 1,
          minPriceEtb: item.price_etb,
          avgPriceEtb: Math.round(item.price_etb),
          totalStock: item.stock,
          items: [item],
        });
      }
    }

    res.json({
      items,
      suppliers: Array.from(bySupplierMap.values()).sort((a, b) => a.minPriceEtb - b.minPriceEtb),
    });
  });

  // 3c. Public Order Tracking (Order Number + Phone Verification, PII-safe)
  app.get('/api/motor-exchange/orders/track', (req: Request, res: Response) => {
    const orderNumber = String(req.query.orderNumber || '').trim();
    const phoneRaw = String(req.query.phone || '').replace(/\D+/g, '');
    if (!orderNumber || phoneRaw.length < 6) {
      res.status(400).json({ error: 'Order number and at least the last 6 digits of your phone number are required.' });
      return;
    }

    const order = marketplaceDb
      .prepare(
        `SELECT id, order_number, buyer_phone, delivery_city, delivery_address, shipping_method,
                shipping_fee_etb, subtotal_etb, total_etb, payment_method, payment_status,
                order_status, created_at
         FROM orders WHERE LOWER(order_number) = LOWER(?) LIMIT 1`,
      )
      .get(orderNumber) as Record<string, unknown> | undefined;

    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }

    const storedDigits = String(order.buyer_phone || '').replace(/\D+/g, '');
    const phoneNeedle = phoneRaw.slice(-6);
    if (!storedDigits.endsWith(phoneNeedle) && storedDigits !== phoneRaw) {
      res.status(403).json({ error: 'Phone number does not match this order.' });
      return;
    }

    const items = marketplaceDb
      .prepare(`SELECT product_title, quantity, unit_price_etb, (unit_price_etb * quantity) AS total_price_etb FROM order_items WHERE order_id = ?`)
      .all(Number(order.id));
    const sellerOrders = marketplaceDb
      .prepare(
        `SELECT seller_order_number, seller_name, fulfillment_status, tracking_note, accepted_at, completed_at
         FROM seller_orders WHERE master_order_id = ?`,
      )
      .all(Number(order.id));
    const delivery = marketplaceDb
      .prepare(`SELECT status, delivery_fee_etb, driver_name, estimated_delivery_time, delivered_at, created_at FROM deliveries WHERE order_id = ? LIMIT 1`)
      .get(Number(order.id));

    res.json({
      order: {
        order_number: order.order_number,
        delivery_city: order.delivery_city,
        shipping_method: order.shipping_method,
        subtotal_etb: order.subtotal_etb,
        shipping_fee_etb: order.shipping_fee_etb,
        total_etb: order.total_etb,
        payment_method: order.payment_method,
        payment_status: order.payment_status,
        order_status: order.order_status,
        created_at: order.created_at,
        items,
        seller_orders: sellerOrders,
        delivery: delivery || null,
      },
      items,
      sellerOrders,
      delivery: delivery || null,
    });
  });

  // 4. Single listing detail + view counter increment (respects admin review gate)
  app.get('/api/motor-exchange/listings/:idOrSlug', deps.attachUser, (req: AuthedReq, res: Response) => {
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

    const pub = String(row.publication_status || '');
    const isPubliclyVisible = ['published', 'external_opportunity'].includes(pub);
    const isAdmin = req.user?.role === 'admin';
    const isOwner = Boolean(req.user && row.owner_user_id && Number(row.owner_user_id) === req.user.id);
    if (!isPubliclyVisible && !isAdmin && !isOwner) {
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
         WHERE l.status = 'active' AND l.publication_status IN ('published', 'external_opportunity')
           AND (l.stock > 0 OR l.category_slug = 'services')
           AND l.category_slug = ? AND l.id != ?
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
      const isAdmin = req.user?.role === 'admin';
      const isVerified = isAdmin ? 1 : 0;
      const verLevel = isAdmin ? 2 : 1;
      const requireApprovalSetting =
        (
          marketplaceDb
            .prepare(`SELECT value FROM platform_settings WHERE key = 'motor_require_admin_approval'`)
            .get() as { value: string } | undefined
        )?.value !== '0';
      const pubStatus = isAdmin || !requireApprovalSetting ? 'published' : 'review_queue';
      const authStatus = isAdmin || !requireApprovalSetting ? 'authorized' : 'pending_admin_review';

      const stockQty = Math.max(0, Math.min(10000, Math.round(Number(body.stock ?? 1))));
      const oemPartNumber = String(body.oem_part_number || '').trim().slice(0, 80);
      const partCategory = String(body.part_category || '').trim().slice(0, 80);
      const compatModels: string[] = Array.isArray(body.compatible_models)
        ? body.compatible_models.map((x) => String(x).trim().slice(0, 80)).filter(Boolean).slice(0, 20)
        : typeof body.compatible_models === 'string'
          ? body.compatible_models.split(',').map((s) => s.trim()).filter(Boolean).slice(0, 20)
          : model
            ? [`${brand} ${model}`]
            : [];

      const regStatus = String(body.registration_status || 'Cleared / Plate Ready').trim().slice(0, 80);
      const warrantyInfo = String(body.warranty_info || '').trim().slice(0, 120);
      const engineType = String(body.engine_type || '').trim().slice(0, 80);
      const nowIso = new Date().toISOString();
      const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
      const dedupHash = crypto
        .createHash('sha256')
        .update(`${brand.toLowerCase()}|${model.toLowerCase()}|${year}|${city.toLowerCase()}|${Math.round(priceEtb / 5000)}|${slug}`)
        .digest('hex')
        .slice(0, 24);

      const intel = computeListingIntelligence({
        category_slug: categorySlug,
        condition: validCond,
        engine_cc: engineCc,
        powertrain: validPowertrain,
        price_etb: priceEtb,
        city,
        verification_level: verLevel,
        reliability_score: 90,
        registration_status: regStatus,
        brand,
      });
      const flags = scanAnomalyFlags({
        price_etb: priceEtb,
        estimated_market_price_etb: intel.estimated_market_price_etb,
        year,
        seller_phone: sellerPhone,
        seller_name: sellerName || 'FINDIT Seller',
        description,
        registration_status: regStatus,
      });

      const specsObj: Record<string, string> = {};
      if (body.specs && typeof body.specs === 'object' && !Array.isArray(body.specs)) {
        for (const [k, v] of Object.entries(body.specs as Record<string, unknown>).slice(0, 12)) {
          const cleanK = String(k).trim().slice(0, 40);
          const cleanV = String(v ?? '').trim().slice(0, 100);
          if (cleanK && cleanV) specsObj[cleanK] = cleanV;
        }
      }

      const country = String(body.country || 'Ethiopia').trim().slice(0, 60) || 'Ethiopia';
      const result = motorExchangeDb
        .prepare(
          `INSERT INTO mx_listings (
            slug, title, title_am, category_slug, condition, brand, model, year,
            engine_cc, powertrain, battery_range_km, mileage_km, transmission, color,
            price_etb, currency, city, country, district, seller_type, seller_name, seller_phone,
            owner_user_id, verified, featured, status, image_url, description, specs_json,
            stock, oem_part_number, compatible_models_json, part_category,
            source_key, source_name, original_posted_at, last_updated_at, discovered_at,
            last_availability_check_at, expires_at, image_permission, publication_status,
            authorization_status, verification_level, risk_flags_json, reliability_score,
            registration_status, warranty_info, engine_type,
            estimated_market_price_etb, comparable_count, max_recommended_buy_etb,
            est_repair_cost_etb, est_transport_cost_etb, est_docs_cost_etb,
            expected_resale_etb, est_net_profit_etb, est_roi_pct, opportunity_score,
            dedup_hash, is_external_attributed
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'ETB', ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?, ?, ?, ?, 'findit_seller', 'FINDIT Direct Verified Sellers', ?, ?, ?, ?, ?, 'authorized_seller_upload', ?, ?, ?, ?, 90, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`,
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
          country,
          district,
          validSellerType,
          sellerName || 'FINDIT Seller',
          sellerPhone,
          req.user!.id,
          isVerified,
          stockQty > 0 || categorySlug === 'services' ? 'active' : 'sold',
          imageUrl,
          description,
          JSON.stringify(specsObj),
          stockQty,
          oemPartNumber,
          JSON.stringify(compatModels),
          partCategory,
          nowIso,
          nowIso,
          nowIso,
          nowIso,
          expiresAt,
          pubStatus,
          authStatus,
          verLevel,
          JSON.stringify(flags),
          regStatus,
          warrantyInfo,
          engineType,
          intel.estimated_market_price_etb,
          intel.comparable_count,
          intel.max_recommended_buy_etb,
          intel.est_repair_cost_etb,
          intel.est_transport_cost_etb,
          intel.est_docs_cost_etb,
          intel.expected_resale_etb,
          intel.est_net_profit_etb,
          intel.est_roi_pct,
          intel.opportunity_score,
          dedupHash,
        );

      const createdId = Number(result.lastInsertRowid);
      syncMotorListingToProduct(createdId, req.user!.id);

      const created = motorExchangeDb
        .prepare(
          `SELECT l.*, c.name_en as category_name
           FROM mx_listings l
           LEFT JOIN mx_categories c ON c.slug = l.category_slug
           WHERE l.id = ?`,
        )
        .get(createdId) as Record<string, unknown>;

      res.status(201).json({ listing: formatListing(created), requiresApproval: pubStatus !== 'published' });
    },
  );

  // 6. Owner/Admin edit stock, price, details, or mark sold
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
      const prevStock = Number(existing.stock ?? 1);
      const nextStock =
        body.stock !== undefined && Number.isFinite(Number(body.stock))
          ? Math.max(0, Math.min(10000, Math.round(Number(body.stock))))
          : prevStock;

      let status =
        body.status && ['active', 'sold', 'pending', 'archived'].includes(String(body.status))
          ? String(body.status)
          : String(existing.status);
      if (nextStock <= 0 && String(existing.category_slug) !== 'services') {
        status = 'sold';
      } else if (nextStock > 0 && body.status === undefined && existing.status === 'sold') {
        status = 'active';
      }

      const priceEtb =
        body.price_etb !== undefined && Number.isFinite(Number(body.price_etb)) && Number(body.price_etb) > 0
          ? Number(body.price_etb)
          : Number(existing.price_etb);
      const verified = isAdmin && body.verified !== undefined ? (body.verified ? 1 : 0) : Number(existing.verified);
      const featured = isAdmin && body.featured !== undefined ? (body.featured ? 1 : 0) : Number(existing.featured);
      const title = body.title ? String(body.title).trim().slice(0, 140) : String(existing.title);
      const description =
        body.description !== undefined ? String(body.description).trim().slice(0, 1500) : String(existing.description || '');
      const city = body.city ? String(body.city).trim().slice(0, 60) : String(existing.city);
      const oemPartNumber =
        body.oem_part_number !== undefined
          ? String(body.oem_part_number).trim().slice(0, 80)
          : String(existing.oem_part_number || '');
      const partCategory =
        body.part_category !== undefined
          ? String(body.part_category).trim().slice(0, 80)
          : String(existing.part_category || '');
      const compatJson =
        body.compatible_models !== undefined
          ? JSON.stringify(
              Array.isArray(body.compatible_models)
                ? body.compatible_models.map((x) => String(x).trim()).filter(Boolean)
                : String(body.compatible_models)
                    .split(',')
                    .map((s) => s.trim())
                    .filter(Boolean),
            )
          : String(existing.compatible_models_json || '[]');

      const oldPrice = Number(existing.price_etb);
      const priceChanged = Math.abs(priceEtb - oldPrice) >= 1;
      const prevPrice = priceChanged ? oldPrice : (existing.previous_price_etb ?? null);

      motorExchangeDb
        .prepare(
          `UPDATE mx_listings
           SET title = ?, description = ?, city = ?, status = ?, stock = ?,
               price_etb = ?, previous_price_etb = ?, verified = ?, featured = ?,
               oem_part_number = ?, part_category = ?, compatible_models_json = ?,
               last_updated_at = datetime('now'), updated_at = datetime('now')
           WHERE id = ?`,
        )
        .run(
          title,
          description,
          city,
          status,
          nextStock,
          priceEtb,
          prevPrice,
          verified,
          featured,
          oemPartNumber,
          partCategory,
          compatJson,
          id,
        );

      if (priceChanged) {
        motorExchangeDb
          .prepare(
            `INSERT INTO mx_price_history (history_uid, listing_id, asking_price_etb, previous_price_etb, source_key, recorded_at)
             VALUES (?, ?, ?, ?, ?, ?)`,
          )
          .run(`ph_${id}_${Date.now().toString(36)}`, id, priceEtb, oldPrice, String(existing.source_key || 'findit_seller'), new Date().toISOString());
      }
      recomputeAllPriceIntelligence();
      syncMotorListingToProduct(id, req.user!.id);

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
