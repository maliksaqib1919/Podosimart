import type {
  AssistantVoiceName,
  CustomerProfile,
  InventoryMap,
  KhataCustomer,
  KiranaStore,
  LatLng,
  Order,
  Product,
  ProductCategory,
  StockOutHistoryMap,
  StockQuantityMap,
} from '../types';

export const HERO_GROCERY_BANNER =
  '/src/assets/images/hero_padosimart_groceries_1795841402681.jpg';
const STUDIO_DAIRY_PHOTO =
  '/src/assets/images/studio_dairy_bakery_1795841404725.jpg';
const STUDIO_STAPLES_PHOTO =
  '/src/assets/images/studio_indian_staples_1795841406164.jpg';

// Default Tier-2 Indian neighborhood anchor (Sector 4, Vijay Nagar area, Indore, MP)
export const DEFAULT_NEIGHBORHOOD_CENTER: LatLng = {
  lat: 22.7533,
  lng: 75.8937,
};

export function offsetLatLng(
  origin: LatLng,
  northMeters: number,
  eastMeters: number,
): LatLng {
  const latDelta = northMeters / 111320;
  const lngDelta = eastMeters / (111320 * Math.cos((origin.lat * Math.PI) / 180));
  return {
    lat: Number((origin.lat + latDelta).toFixed(6)),
    lng: Number((origin.lng + lngDelta).toFixed(6)),
  };
}

export const PARTNER_SUBSCRIPTION_PLAN = '₹499/month Partner Plan';

export const STORE_IMAGE_POOL = [
  '/src/assets/images/store_sharma_kirana_1795841402906.jpg',
  '/src/assets/images/store_gupta_general_1795841404535.jpg',
  '/src/assets/images/store_patel_daily_1795841404447.jpg',
] as const;

export const KIRANA_STORES: KiranaStore[] = [
  {
    id: 'sharma',
    name: 'Sharma Kirana Store',
    shortName: 'Sharma Kirana',
    distanceMeters: 180,
    walkMinutes: 4,
    helperName: 'Raju',
    ownerName: 'Rameshwar Sharma',
    address: 'Main Bazaar Road, Lane 1',
    offsetMeters: { north: 135, east: 120 },
    imageSrc: '/src/assets/images/store_sharma_kirana_1795841402906.jpg',
    rating: 4.9,
    reviewCount: 128,
    tagline: 'Est. 1985 · Fresh Atta, Dal & Spices',
    category: 'Full Kirana & Staples',
    isSubscribed: true,
    subscriptionPlan: PARTNER_SUBSCRIPTION_PLAN,
    subscriptionStatus: 'ACTIVE',
    subscribedAt: new Date(Date.now() - 8 * 86400000).toISOString(),
    validUntil: new Date(Date.now() + 22 * 86400000).toISOString(),
    receiptId: 'PM-SUB-4812',
  },
  {
    id: 'gupta',
    name: 'Gupta General Store',
    shortName: 'Gupta General',
    distanceMeters: 310,
    walkMinutes: 6,
    helperName: 'Sonu',
    ownerName: 'Mahesh Gupta',
    address: 'Sector 4 Chowk, Near Post Office',
    offsetMeters: { north: -185, east: 248 },
    imageSrc: '/src/assets/images/store_gupta_general_1795841404535.jpg',
    rating: 4.8,
    reviewCount: 94,
    tagline: 'Morning Dairy, Bakery & Tea Counter',
    category: 'Dairy, Bakery & Tea',
    isSubscribed: true,
    subscriptionPlan: PARTNER_SUBSCRIPTION_PLAN,
    subscriptionStatus: 'ACTIVE',
    subscribedAt: new Date(Date.now() - 4 * 86400000).toISOString(),
    validUntil: new Date(Date.now() + 26 * 86400000).toISOString(),
    receiptId: 'PM-SUB-5190',
  },
  {
    id: 'patel',
    name: 'Patel Daily Needs',
    shortName: 'Patel Daily',
    distanceMeters: 440,
    walkMinutes: 8,
    helperName: 'Chotu',
    ownerName: 'Suresh Patel',
    address: 'Shanti Nagar Crossing',
    offsetMeters: { north: 220, east: -380 },
    imageSrc: '/src/assets/images/store_patel_daily_1795841404447.jpg',
    rating: 4.7,
    reviewCount: 76,
    tagline: 'Eggs, Snacks, Oils & Daily Essentials',
    category: 'Daily Essentials & Snacks',
    isSubscribed: false,
    subscriptionPlan: PARTNER_SUBSCRIPTION_PLAN,
    subscriptionStatus: 'PENDING_PAYMENT',
  },
];

export const PRODUCT_CATEGORIES: Array<'All' | ProductCategory> = [
  'All',
  'Dairy & Bread',
  'Staples',
  'Snacks & Tea',
  'Daily Needs',
];

export const PRODUCTS: Product[] = [
  {
    id: 'amul-milk',
    name: 'Amul Taaza Milk',
    packSize: '500ml',
    price: 28,
    category: 'Dairy & Bread',
    emoji: '🥛',
    imageSrc: STUDIO_DAIRY_PHOTO,
    imagePositionClass: 'object-[16%_42%] scale-[1.45]',
    aliases: ['amul milk', 'amul taaza', 'milk', 'doodh', 'dudh', 'dood', 'taaza', 'amul doodh', 'dairy milk', 'दूध', 'अमूल दूध', 'দুধ', 'আমুল দুধ'],
  },
  {
    id: 'harvest-bread',
    name: 'Harvest Gold Bread',
    packSize: '400g',
    price: 45,
    category: 'Dairy & Bread',
    emoji: '🍞',
    imageSrc: STUDIO_DAIRY_PHOTO,
    imagePositionClass: 'object-[52%_48%] scale-[1.45]',
    aliases: ['harvest gold bread', 'harvest bread', 'bread', 'bred', 'double roti', 'pav', 'toast bread', 'ब्रेड', 'डबल रोटी', 'पाव', 'পাউরুটি', 'ব্রেড'],
  },
  {
    id: 'aashirvaad-atta',
    name: 'Aashirvaad Atta',
    packSize: '5kg',
    price: 240,
    category: 'Staples',
    emoji: '🌾',
    imageSrc: STUDIO_STAPLES_PHOTO,
    imagePositionClass: 'object-[12%_50%] scale-[1.48]',
    aliases: ['aashirvaad atta', 'aashirwad atta', 'atta', 'aata', 'ata', 'flour', 'gehu', 'wheat flour', 'आटा', 'पीठ', 'कणीक', 'আটা'],
  },
  {
    id: 'tata-salt',
    name: 'Tata Salt',
    packSize: '1kg',
    price: 28,
    category: 'Staples',
    emoji: '🧂',
    aliases: ['tata salt', 'salt', 'namak', 'namk', 'tata namak', 'नमक', 'मीठ', 'टाटा नमक', 'टाटा मीठ', 'নুন', 'লবণ', 'টাটা নুন'],
  },
  {
    id: 'maggi-4pack',
    name: 'Maggi 4-Pack',
    packSize: '280g',
    price: 56,
    category: 'Snacks & Tea',
    emoji: '🍜',
    aliases: ['maggi', 'maggie', 'magi', 'noodles', 'noodle', 'maggi pack', 'maggi 4-pack', 'मैगी', 'मॅगी', 'ম্যাগি'],
  },
  {
    id: 'fortune-oil',
    name: 'Fortune Mustard Oil',
    packSize: '1L',
    price: 155,
    category: 'Staples',
    emoji: '🫒',
    imageSrc: STUDIO_STAPLES_PHOTO,
    imagePositionClass: 'object-[90%_46%] scale-[1.52]',
    aliases: ['fortune mustard oil', 'mustard oil', 'sarson oil', 'sarson ka tel', 'sarso tel', 'tel', 'oil', 'fortune oil', 'तेल', 'सरसों का तेल', 'मोहरीचे तेल', 'তেল', 'সরষের তেল'],
  },
  {
    id: 'amul-butter',
    name: 'Amul Butter',
    packSize: '100g',
    price: 58,
    category: 'Dairy & Bread',
    emoji: '🧈',
    imageSrc: STUDIO_DAIRY_PHOTO,
    imagePositionClass: 'object-[16%_86%] scale-[1.72]',
    aliases: ['amul butter', 'butter', 'makkhan', 'makhan', 'maska', 'मक्खन', 'लोणी', 'बटर', 'মাখন', 'আমুল মাখন'],
  },
  {
    id: 'tata-tea',
    name: 'Tata Tea Gold',
    packSize: '250g',
    price: 130,
    category: 'Snacks & Tea',
    emoji: '🍵',
    imageSrc: HERO_GROCERY_BANNER,
    imagePositionClass: 'object-[68%_84%] scale-[1.78]',
    aliases: ['tata tea gold', 'tata tea', 'chai patti', 'chaipatti', 'chai', 'tea', 'tea powder', 'patti', 'चाय', 'चाय पत्ती', 'चहा', 'चहा पावडर', 'চা', 'চা পাতা'],
  },
  {
    id: 'parle-g',
    name: 'Parle-G Family Pack',
    packSize: '250g',
    price: 25,
    category: 'Snacks & Tea',
    emoji: '🍪',
    aliases: ['parle-g', 'parle g', 'parleg', 'parle', 'biscuit', 'biskut', 'biscuits', 'पार्ले-जी', 'बिस्कुट', 'बिस्कीट', 'পার্ল-জি', 'পার্লে-জি', 'বিস্কুট'],
  },
  {
    id: 'toor-dal',
    name: 'Toor Dal',
    packSize: '1kg',
    price: 165,
    category: 'Staples',
    emoji: '🫘',
    imageSrc: STUDIO_STAPLES_PHOTO,
    imagePositionClass: 'object-[62%_60%] scale-[1.72]',
    aliases: ['toor dal', 'tuvar dal', 'arhar dal', 'arhar', 'dal', 'daal', 'दाल', 'डाळ', 'तूर डाळ', 'ডাল'],
  },
  {
    id: 'farm-eggs',
    name: 'Farm Fresh Eggs',
    packSize: '6pc',
    price: 48,
    category: 'Dairy & Bread',
    emoji: '🥚',
    imageSrc: STUDIO_DAIRY_PHOTO,
    imagePositionClass: 'object-[84%_66%] scale-[1.48]',
    aliases: ['farm fresh eggs', 'eggs', 'egg', 'anda', 'ande', 'anday', 'अंडा', 'अंडे', 'अंडी', 'ডিম'],
  },
  {
    id: 'surf-excel',
    name: 'Surf Excel Detergent',
    packSize: '500g',
    price: 95,
    category: 'Daily Needs',
    emoji: '🧼',
    aliases: ['surf excel', 'surf', 'detergent', 'washing powder', 'kapde dhone ka powder', 'sabun', 'rin', 'सर्फ', 'डिटर्जेंट', 'साबण', 'সার্ফ'],
  },
  {
    id: 'kurkure-masala',
    name: 'Kurkure Masala Munch',
    packSize: '75g',
    price: 20,
    category: 'Snacks & Tea',
    emoji: '🥨',
    aliases: ['kurkure', 'kurkure masala', 'chips', 'namkeen', 'snack', 'masala munch', 'कुरकुरे', 'चिप्स', 'नमकीन', 'কুরকুরে'],
  },
  {
    id: 'basmati-rice',
    name: 'Basmati Rice',
    packSize: '1kg',
    price: 115,
    category: 'Staples',
    emoji: '🍚',
    imageSrc: STUDIO_STAPLES_PHOTO,
    imagePositionClass: 'object-[36%_76%] scale-[1.72]',
    aliases: ['basmati rice', 'basmati', 'rice', 'chawal', 'chaval', 'चावल', 'तांदूळ', 'बासमती', 'চাল', 'বাসমতী চাল'],
  },
];

export const INITIAL_INVENTORY: InventoryMap = {
  sharma: {
    'amul-milk': false, // OUT OF STOCK at Sharma Kirana
    'harvest-bread': false, // OUT OF STOCK at Sharma Kirana
    'aashirvaad-atta': true,
    'tata-salt': true,
    'maggi-4pack': true,
    'fortune-oil': true,
    'amul-butter': true,
    'tata-tea': true,
    'parle-g': true,
    'toor-dal': true,
    'farm-eggs': false, // IN STOCK at Gupta & Patel
    'surf-excel': true,
    'kurkure-masala': true,
    'basmati-rice': true,
  },
  gupta: {
    'amul-milk': true,
    'harvest-bread': true,
    'aashirvaad-atta': true,
    'tata-salt': true,
    'maggi-4pack': false, // IN STOCK at Sharma & Patel
    'fortune-oil': true,
    'amul-butter': true,
    'tata-tea': true,
    'parle-g': true,
    'toor-dal': true,
    'farm-eggs': true,
    'surf-excel': true,
    'kurkure-masala': true,
    'basmati-rice': false, // IN STOCK at Sharma & Patel
  },
  patel: {
    'amul-milk': true,
    'harvest-bread': false, // IN STOCK at Gupta General Store
    'aashirvaad-atta': true,
    'tata-salt': true,
    'maggi-4pack': true,
    'fortune-oil': true,
    'amul-butter': false, // IN STOCK at Sharma & Gupta
    'tata-tea': true,
    'parle-g': true,
    'toor-dal': false, // IN STOCK at Sharma & Gupta
    'farm-eggs': true,
    'surf-excel': true,
    'kurkure-masala': true,
    'basmati-rice': true,
  },
};

export const INITIAL_STOCK_QUANTITIES: StockQuantityMap = {
  sharma: {
    'amul-milk': 0,
    'harvest-bread': 0,
    'aashirvaad-atta': 14,
    'tata-salt': 26,
    'maggi-4pack': 18,
    'fortune-oil': 11,
    'amul-butter': 15,
    'tata-tea': 19,
    'parle-g': 32,
    'toor-dal': 16,
    'farm-eggs': 0,
    'surf-excel': 12,
    'kurkure-masala': 28,
    'basmati-rice': 14,
  },
  gupta: {
    'amul-milk': 22,
    'harvest-bread': 14,
    'aashirvaad-atta': 10,
    'tata-salt': 20,
    'maggi-4pack': 0,
    'fortune-oil': 9,
    'amul-butter': 12,
    'tata-tea': 16,
    'parle-g': 24,
    'toor-dal': 11,
    'farm-eggs': 18,
    'surf-excel': 14,
    'kurkure-masala': 22,
    'basmati-rice': 0,
  },
  patel: {
    'amul-milk': 18,
    'harvest-bread': 0,
    'aashirvaad-atta': 12,
    'tata-salt': 24,
    'maggi-4pack': 20,
    'fortune-oil': 15,
    'amul-butter': 0,
    'tata-tea': 14,
    'parle-g': 30,
    'toor-dal': 0,
    'farm-eggs': 21,
    'surf-excel': 17,
    'kurkure-masala': 26,
    'basmati-rice': 15,
  },
};

export const CUSTOMER_PROFILES: CustomerProfile[] = [
  {
    id: 'verified_ramesh',
    name: 'Ramesh Verma',
    label: 'Ramesh Verma (Verified Neighbor ✓)',
    verified: true,
    distanceMeters: 220,
    address: 'House 14-B, Sector 4, Near Old Park',
    phone: '9876543210',
    offsetMeters: { north: 0, east: 0 },
  },
  {
    id: 'guest_unverified',
    name: 'Guest Shopper',
    label: 'Guest / New User (Unverified)',
    verified: false,
    distanceMeters: 340,
    address: 'Flat 202, Ganga Residency',
    phone: '9988776655',
    offsetMeters: { north: -95, east: -115 },
  },
];

export const INITIAL_KHATA_CUSTOMERS: KhataCustomer[] = [
  {
    id: 'khata-ramesh',
    name: 'Ramesh Verma',
    address: 'House 14-B, Sector 4',
    distanceMeters: 220,
    phone: '9876543210',
    balance: 420,
    lastOrderNote: 'Aashirvaad Atta, Toor Dal & Amul Butter',
    updatedAt: 'Yesterday, 6:40 PM',
    storeId: 'sharma',
  },
  {
    id: 'khata-sunita',
    name: 'Sunita Devi',
    address: 'Shanti Kunj, Gali 2',
    distanceMeters: 160,
    phone: '9811223344',
    balance: 185,
    lastOrderNote: 'Tata Tea Gold, Parle-G & Tata Salt',
    updatedAt: '2 days ago, 10:15 AM',
    storeId: 'sharma',
  },
  {
    id: 'khata-manoj',
    name: 'Manoj Ji',
    address: 'Near Shiv Mandir Chowk',
    distanceMeters: 290,
    phone: '9717001122',
    balance: 310,
    lastOrderNote: 'Fortune Mustard Oil & Basmati Rice',
    updatedAt: '3 days ago, 8:05 PM',
    storeId: 'sharma',
  },
];

export const VOICE_DEMO_CHIPS: string[] = [
  '2 Amul milk, 1 bread aur 1 aata bhej do',
  'Chai patti, 2 Parle-G aur 1 Amul butter',
  'Maggi 2 pack, eggs aur mustard oil',
];

export const MERCHANT_VOICE_STOCK_CHIPS: string[] = [
  'Amul milk khatam ho gaya',
  'Bread stock mein aa gaya',
  'Amul milk stock mein aa gaya',
];

export const DARK_STORE_FEES = {
  handling: 15,
  delivery: 25,
  surge: 20,
  totalExtra: 60,
};

const hoursAgoIso = (hours: number) =>
  new Date(Date.now() - hours * 60 * 60 * 1000).toISOString();

export const INITIAL_STOCKOUT_HISTORY: StockOutHistoryMap = {
  sharma: {
    'amul-milk': {
      sellOutCountLast7d: 6,
      avgHoursToSellOut: 7,
      lastSoldOutAt: hoursAgoIso(3),
    },
    'harvest-bread': {
      sellOutCountLast7d: 5,
      avgHoursToSellOut: 10,
      lastSoldOutAt: hoursAgoIso(5),
    },
    'farm-eggs': {
      sellOutCountLast7d: 4,
      avgHoursToSellOut: 14,
      lastSoldOutAt: hoursAgoIso(8),
    },
    'aashirvaad-atta': {
      sellOutCountLast7d: 2,
      avgHoursToSellOut: 22,
      lastSoldOutAt: hoursAgoIso(19),
    },
  },
  gupta: {
    'maggi-4pack': {
      sellOutCountLast7d: 5,
      avgHoursToSellOut: 12,
      lastSoldOutAt: hoursAgoIso(4),
    },
    'basmati-rice': {
      sellOutCountLast7d: 3,
      avgHoursToSellOut: 19,
      lastSoldOutAt: hoursAgoIso(11),
    },
    'amul-milk': {
      sellOutCountLast7d: 3,
      avgHoursToSellOut: 16,
      lastSoldOutAt: hoursAgoIso(18),
    },
  },
  patel: {
    'amul-butter': {
      sellOutCountLast7d: 4,
      avgHoursToSellOut: 11,
      lastSoldOutAt: hoursAgoIso(6),
    },
    'harvest-bread': {
      sellOutCountLast7d: 4,
      avgHoursToSellOut: 13,
      lastSoldOutAt: hoursAgoIso(7),
    },
    'toor-dal': {
      sellOutCountLast7d: 3,
      avgHoursToSellOut: 20,
      lastSoldOutAt: hoursAgoIso(15),
    },
  },
};

export interface OrderHotspotSeed {
  id: string;
  label: string;
  landmark: string;
  primaryStoreId: 'sharma' | 'gupta' | 'patel';
  offsetMeters: { north: number; east: number };
  baseOrders7d: number;
  peakWindow: string;
  topItem: string;
  /** Sub-points around this pocket to create realistic Gaussian heat density */
  clusterScatterMeters: Array<{ north: number; east: number; weight: number }>;
}

export const NEIGHBORHOOD_ORDER_HOTSPOTS: OrderHotspotSeed[] = [
  {
    id: 'hs-sector4-park',
    label: 'Sector 4 Old Park Lanes',
    landmark: 'House 14-B & Park Row',
    primaryStoreId: 'sharma',
    offsetMeters: { north: 12, east: 14 },
    baseOrders7d: 26,
    peakWindow: '7:00 – 9:30 AM',
    topItem: 'Amul Taaza Milk & Bread',
    clusterScatterMeters: [
      { north: 0, east: 0, weight: 8 },
      { north: 22, east: 18, weight: 6 },
      { north: -16, east: 24, weight: 5 },
      { north: 18, east: -20, weight: 4 },
      { north: -14, east: -12, weight: 3 },
    ],
  },
  {
    id: 'hs-shanti-kunj',
    label: 'Shanti Kunj Gali 2',
    landmark: 'Near Main Bazaar Corner',
    primaryStoreId: 'sharma',
    offsetMeters: { north: 118, east: 46 },
    baseOrders7d: 21,
    peakWindow: '6:00 – 8:30 PM',
    topItem: 'Tata Tea Gold & Parle-G',
    clusterScatterMeters: [
      { north: 0, east: 0, weight: 7 },
      { north: 20, east: -15, weight: 5 },
      { north: -18, east: 22, weight: 5 },
      { north: 14, east: 26, weight: 4 },
    ],
  },
  {
    id: 'hs-ganga-residency',
    label: 'Ganga Residency Flats',
    landmark: 'Block A & B Apartments',
    primaryStoreId: 'patel',
    offsetMeters: { north: -95, east: -115 },
    baseOrders7d: 18,
    peakWindow: '8:00 – 10:00 PM',
    topItem: 'Maggi 4-Pack & Farm Eggs',
    clusterScatterMeters: [
      { north: 0, east: 0, weight: 6 },
      { north: -24, east: -18, weight: 5 },
      { north: 16, east: -22, weight: 4 },
      { north: -12, east: 20, weight: 3 },
    ],
  },
  {
    id: 'hs-post-office',
    label: 'Post Office Enclave',
    landmark: 'Sector 4 Chowk East',
    primaryStoreId: 'gupta',
    offsetMeters: { north: -142, east: 195 },
    baseOrders7d: 16,
    peakWindow: '5:30 – 8:00 PM',
    topItem: 'Aashirvaad Atta & Mustard Oil',
    clusterScatterMeters: [
      { north: 0, east: 0, weight: 6 },
      { north: -22, east: 18, weight: 4 },
      { north: 18, east: 14, weight: 3 },
      { north: -15, east: -20, weight: 3 },
    ],
  },
  {
    id: 'hs-shiv-mandir',
    label: 'Shiv Mandir Chowk',
    landmark: 'Temple Lane & Colony Gate',
    primaryStoreId: 'sharma',
    offsetMeters: { north: 196, east: -135 },
    baseOrders7d: 12,
    peakWindow: '7:30 – 9:00 AM',
    topItem: 'Amul Butter & Toor Dal',
    clusterScatterMeters: [
      { north: 0, east: 0, weight: 5 },
      { north: 18, east: -16, weight: 4 },
      { north: -16, east: 18, weight: 3 },
    ],
  },
  {
    id: 'hs-shanti-crossing',
    label: 'Shanti Nagar Crossing',
    landmark: 'West Corner Duplexes',
    primaryStoreId: 'patel',
    offsetMeters: { north: 165, east: -310 },
    baseOrders7d: 9,
    peakWindow: '6:30 – 9:00 PM',
    topItem: 'Basmati Rice & Surf Excel',
    clusterScatterMeters: [
      { north: 0, east: 0, weight: 4 },
      { north: -18, east: -15, weight: 3 },
      { north: 16, east: 14, weight: 2 },
    ],
  },
];

export interface AssistantVoiceProfile {
  voiceName: AssistantVoiceName;
  personaName: string;
  gender: 'Female' | 'Male';
  toneLabel: string;
  stylePrompt: string;
  sampleGreeting: string;
}

export const ASSISTANT_VOICE_PROFILES: AssistantVoiceProfile[] = [
  {
    voiceName: 'Puck',
    personaName: 'Nayan',
    gender: 'Male',
    toneLabel: 'Friendly & Fast',
    stylePrompt:
      'Friendly, approachable real-human young Indian assistant speaking lively, natural conversational speech like a helpful neighborhood friend, relaxed cadence, natural warmth, never robotic.',
    sampleGreeting:
      'Namaste ji! <breath> Main Nayan bol raha hoon PadosiMart se. Boliye, aaj doodh, bread ya rashan mein kya bhejna hai?',
  },
  {
    voiceName: 'Zephyr',
    personaName: 'Meera',
    gender: 'Female',
    toneLabel: 'Soft & Polite',
    stylePrompt:
      'Gentle, calm, soft-spoken real-human Indian woman speaking polite, warm conversational speech with clear diction, natural human pauses, and genuine care.',
    sampleGreeting:
      'Namaste ji, main Meera hoon. <breath> Aap aaram se boliye, main aapki PadosiMart list abhi taiyaar kar deti hoon.',
  },
  {
    voiceName: 'Charon',
    personaName: 'Vikram',
    gender: 'Male',
    toneLabel: 'Calm & Trustworthy',
    stylePrompt:
      'Deep, grounded, trustworthy real-human Indian man speaking warm conversational speech like an experienced local Kirana advisor, steady human rhythm, natural breaths, reassuring tone.',
    sampleGreeting:
      'Namaste ji! <breath> Main Vikram bol raha hoon. Aapki dukan aur pados ke orders ka poora hisaab main sambhal loonga.',
  },
];

function daysAgoIso(daysAgo: number, hour: number, minute: number): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  d.setHours(hour, minute, 0, 0);
  return d.toISOString();
}

export const HISTORICAL_COMPLETED_ORDERS: Order[] = [
  {
    id: 'PM-4891',
    createdAt: daysAgoIso(0, 9, 15),
    customerProfileId: 'verified_ramesh',
    customerName: 'Ramesh Verma',
    customerVerified: true,
    customerAddress: 'House 14-B, Sector 4, Near Old Park',
    customerDistanceMeters: 220,
    paymentMethod: 'KHATA',
    totalAmount: 369,
    savingsVsDarkStore: 60,
    isSplitRouted: true,
    routingSummary: ['Amul Taaza Milk routed to Gupta General Store (310m)'],
    splits: [
      {
        storeId: 'sharma',
        storeName: 'Sharma Kirana Store',
        helperName: 'Raju',
        distanceMeters: 180,
        subtotal: 268,
        status: 'delivered',
        wasReroutedFromPrimary: false,
        items: [
          { productId: 'aashirvaad-atta', name: 'Aashirvaad Atta', packSize: '5kg', quantity: 1, unitPrice: 240, lineTotal: 240 },
          { productId: 'tata-salt', name: 'Tata Salt', packSize: '1kg', quantity: 1, unitPrice: 28, lineTotal: 28 },
        ],
      },
      {
        storeId: 'gupta',
        storeName: 'Gupta General Store',
        helperName: 'Sonu',
        distanceMeters: 310,
        subtotal: 101,
        status: 'delivered',
        wasReroutedFromPrimary: true,
        items: [
          { productId: 'amul-milk', name: 'Amul Taaza Milk', packSize: '500ml', quantity: 2, unitPrice: 28, lineTotal: 56 },
          { productId: 'harvest-bread', name: 'Harvest Gold Bread', packSize: '400g', quantity: 1, unitPrice: 45, lineTotal: 45 },
        ],
      },
    ],
    feedback: {
      rating: 5,
      comment: 'Raju delivered fresh atta in 4 minutes! Zero delivery fee.',
      submittedAt: daysAgoIso(0, 9, 32),
    },
  },
  {
    id: 'PM-4874',
    createdAt: daysAgoIso(1, 18, 40),
    customerProfileId: 'verified_ramesh',
    customerName: 'Sunita Devi',
    customerVerified: true,
    customerAddress: 'Shanti Kunj, Gali 2',
    customerDistanceMeters: 160,
    paymentMethod: 'COD',
    totalAmount: 353,
    savingsVsDarkStore: 60,
    isSplitRouted: false,
    routingSummary: [],
    splits: [
      {
        storeId: 'sharma',
        storeName: 'Sharma Kirana Store',
        helperName: 'Raju',
        distanceMeters: 180,
        subtotal: 353,
        status: 'delivered',
        wasReroutedFromPrimary: false,
        items: [
          { productId: 'toor-dal', name: 'Toor Dal', packSize: '1kg', quantity: 1, unitPrice: 165, lineTotal: 165 },
          { productId: 'tata-tea', name: 'Tata Tea Gold', packSize: '250g', quantity: 1, unitPrice: 130, lineTotal: 130 },
          { productId: 'amul-butter', name: 'Amul Butter', packSize: '100g', quantity: 1, unitPrice: 58, lineTotal: 58 },
        ],
      },
    ],
    feedback: {
      rating: 5,
      comment: 'Exact MRP billing and polite delivery.',
      submittedAt: daysAgoIso(1, 19, 5),
    },
  },
  {
    id: 'PM-4862',
    createdAt: daysAgoIso(1, 11, 20),
    customerProfileId: 'guest_unverified',
    customerName: 'Kavita Tiwari',
    customerVerified: true,
    customerAddress: 'Block A, Ganga Residency',
    customerDistanceMeters: 320,
    paymentMethod: 'COD',
    totalAmount: 247,
    savingsVsDarkStore: 60,
    isSplitRouted: false,
    routingSummary: [],
    splits: [
      {
        storeId: 'patel',
        storeName: 'Patel Daily Needs',
        helperName: 'Chotu',
        distanceMeters: 440,
        subtotal: 247,
        status: 'delivered',
        wasReroutedFromPrimary: false,
        items: [
          { productId: 'basmati-rice', name: 'Basmati Rice', packSize: '1kg', quantity: 1, unitPrice: 115, lineTotal: 115 },
          { productId: 'amul-milk', name: 'Amul Taaza Milk', packSize: '500ml', quantity: 3, unitPrice: 28, lineTotal: 84 },
          { productId: 'farm-eggs', name: 'Farm Fresh Eggs', packSize: '6pc', quantity: 1, unitPrice: 48, lineTotal: 48 },
        ],
      },
    ],
    feedback: {
      rating: 4,
      comment: 'Fresh eggs and milk arrived safely.',
      submittedAt: daysAgoIso(1, 11, 45),
    },
  },
  {
    id: 'PM-4849',
    createdAt: daysAgoIso(2, 19, 10),
    customerProfileId: 'verified_ramesh',
    customerName: 'Manoj Ji',
    customerVerified: true,
    customerAddress: 'Near Shiv Mandir Chowk',
    customerDistanceMeters: 290,
    paymentMethod: 'KHATA',
    totalAmount: 425,
    savingsVsDarkStore: 60,
    isSplitRouted: false,
    routingSummary: [],
    splits: [
      {
        storeId: 'sharma',
        storeName: 'Sharma Kirana Store',
        helperName: 'Raju',
        distanceMeters: 180,
        subtotal: 425,
        status: 'delivered',
        wasReroutedFromPrimary: false,
        items: [
          { productId: 'fortune-oil', name: 'Fortune Mustard Oil', packSize: '1L', quantity: 2, unitPrice: 155, lineTotal: 310 },
          { productId: 'basmati-rice', name: 'Basmati Rice', packSize: '1kg', quantity: 1, unitPrice: 115, lineTotal: 115 },
        ],
      },
    ],
    feedback: {
      rating: 5,
      comment: 'Smart Khata entry updated cleanly, very convenient.',
      submittedAt: daysAgoIso(2, 19, 30),
    },
  },
  {
    id: 'PM-4835',
    createdAt: daysAgoIso(2, 8, 50),
    customerProfileId: 'verified_ramesh',
    customerName: 'Anil Joshi',
    customerVerified: true,
    customerAddress: 'Post Office Enclave, Lane 3',
    customerDistanceMeters: 280,
    paymentMethod: 'COD',
    totalAmount: 299,
    savingsVsDarkStore: 60,
    isSplitRouted: false,
    routingSummary: [],
    splits: [
      {
        storeId: 'gupta',
        storeName: 'Gupta General Store',
        helperName: 'Sonu',
        distanceMeters: 310,
        subtotal: 299,
        status: 'delivered',
        wasReroutedFromPrimary: false,
        items: [
          { productId: 'amul-milk', name: 'Amul Taaza Milk', packSize: '500ml', quantity: 2, unitPrice: 28, lineTotal: 56 },
          { productId: 'harvest-bread', name: 'Harvest Gold Bread', packSize: '400g', quantity: 2, unitPrice: 45, lineTotal: 90 },
          { productId: 'amul-butter', name: 'Amul Butter', packSize: '100g', quantity: 1, unitPrice: 58, lineTotal: 58 },
          { productId: 'surf-excel', name: 'Surf Excel Detergent', packSize: '500g', quantity: 1, unitPrice: 95, lineTotal: 95 },
        ],
      },
    ],
    feedback: {
      rating: 5,
      comment: 'Morning breakfast delivered before 9 AM.',
      submittedAt: daysAgoIso(2, 9, 15),
    },
  },
  {
    id: 'PM-4818',
    createdAt: daysAgoIso(3, 17, 25),
    customerProfileId: 'verified_ramesh',
    customerName: 'Ramesh Verma',
    customerVerified: true,
    customerAddress: 'House 14-B, Sector 4, Near Old Park',
    customerDistanceMeters: 220,
    paymentMethod: 'KHATA',
    totalAmount: 387,
    savingsVsDarkStore: 60,
    isSplitRouted: false,
    routingSummary: [],
    splits: [
      {
        storeId: 'sharma',
        storeName: 'Sharma Kirana Store',
        helperName: 'Raju',
        distanceMeters: 180,
        subtotal: 387,
        status: 'delivered',
        wasReroutedFromPrimary: false,
        items: [
          { productId: 'aashirvaad-atta', name: 'Aashirvaad Atta', packSize: '5kg', quantity: 1, unitPrice: 240, lineTotal: 240 },
          { productId: 'maggi-4pack', name: 'Maggi 4-Pack', packSize: '280g', quantity: 2, unitPrice: 56, lineTotal: 112 },
          { productId: 'parle-g', name: 'Parle-G Family Pack', packSize: '250g', quantity: 1, unitPrice: 25, lineTotal: 25 },
        ],
      },
    ],
    feedback: {
      rating: 5,
      comment: 'Hinglish voice order got every item right.',
      submittedAt: daysAgoIso(3, 17, 50),
    },
  },
  {
    id: 'PM-4802',
    createdAt: daysAgoIso(3, 20, 5),
    customerProfileId: 'guest_unverified',
    customerName: 'Priya Nair',
    customerVerified: false,
    customerAddress: 'Flat 202, Ganga Residency',
    customerDistanceMeters: 340,
    paymentMethod: 'COD',
    totalAmount: 228,
    savingsVsDarkStore: 60,
    isSplitRouted: false,
    routingSummary: [],
    splits: [
      {
        storeId: 'patel',
        storeName: 'Patel Daily Needs',
        helperName: 'Chotu',
        distanceMeters: 440,
        subtotal: 228,
        status: 'delivered',
        wasReroutedFromPrimary: false,
        items: [
          { productId: 'maggi-4pack', name: 'Maggi 4-Pack', packSize: '280g', quantity: 2, unitPrice: 56, lineTotal: 112 },
          { productId: 'farm-eggs', name: 'Farm Fresh Eggs', packSize: '6pc', quantity: 2, unitPrice: 48, lineTotal: 96 },
          { productId: 'kurkure-masala', name: 'Kurkure Masala Munch', packSize: '75g', quantity: 1, unitPrice: 20, lineTotal: 20 },
        ],
      },
    ],
  },
  {
    id: 'PM-4786',
    createdAt: daysAgoIso(4, 10, 30),
    customerProfileId: 'verified_ramesh',
    customerName: 'Sunita Devi',
    customerVerified: true,
    customerAddress: 'Shanti Kunj, Gali 2',
    customerDistanceMeters: 160,
    paymentMethod: 'COD',
    totalAmount: 505,
    savingsVsDarkStore: 60,
    isSplitRouted: true,
    routingSummary: ['Farm Fresh Eggs routed to Gupta General Store (310m)'],
    splits: [
      {
        storeId: 'sharma',
        storeName: 'Sharma Kirana Store',
        helperName: 'Raju',
        distanceMeters: 180,
        subtotal: 409,
        status: 'delivered',
        wasReroutedFromPrimary: false,
        items: [
          { productId: 'aashirvaad-atta', name: 'Aashirvaad Atta', packSize: '5kg', quantity: 1, unitPrice: 240, lineTotal: 240 },
          { productId: 'toor-dal', name: 'Toor Dal', packSize: '1kg', quantity: 1, unitPrice: 165, lineTotal: 165 },
        ],
      },
      {
        storeId: 'gupta',
        storeName: 'Gupta General Store',
        helperName: 'Sonu',
        distanceMeters: 310,
        subtotal: 96,
        status: 'delivered',
        wasReroutedFromPrimary: true,
        items: [
          { productId: 'farm-eggs', name: 'Farm Fresh Eggs', packSize: '6pc', quantity: 2, unitPrice: 48, lineTotal: 96 },
        ],
      },
    ],
    feedback: {
      rating: 5,
      comment: 'Loved the split-routing — full monthly basket fulfilled.',
      submittedAt: daysAgoIso(4, 11, 0),
    },
  },
  {
    id: 'PM-4769',
    createdAt: daysAgoIso(5, 16, 45),
    customerProfileId: 'verified_ramesh',
    customerName: 'Manoj Ji',
    customerVerified: true,
    customerAddress: 'Near Shiv Mandir Chowk',
    customerDistanceMeters: 290,
    paymentMethod: 'KHATA',
    totalAmount: 310,
    savingsVsDarkStore: 60,
    isSplitRouted: false,
    routingSummary: [],
    splits: [
      {
        storeId: 'sharma',
        storeName: 'Sharma Kirana Store',
        helperName: 'Raju',
        distanceMeters: 180,
        subtotal: 310,
        status: 'delivered',
        wasReroutedFromPrimary: false,
        items: [
          { productId: 'tata-tea', name: 'Tata Tea Gold', packSize: '250g', quantity: 1, unitPrice: 130, lineTotal: 130 },
          { productId: 'surf-excel', name: 'Surf Excel Detergent', packSize: '500g', quantity: 1, unitPrice: 95, lineTotal: 95 },
          { productId: 'parle-g', name: 'Parle-G Family Pack', packSize: '250g', quantity: 2, unitPrice: 25, lineTotal: 50 },
          { productId: 'kurkure-masala', name: 'Kurkure Masala Munch', packSize: '75g', quantity: 1, unitPrice: 20, lineTotal: 20 },
        ],
      },
    ],
    feedback: {
      rating: 4,
      comment: 'Quick delivery by Raju.',
      submittedAt: daysAgoIso(5, 17, 15),
    },
  },
  {
    id: 'PM-4751',
    createdAt: daysAgoIso(5, 9, 10),
    customerProfileId: 'verified_ramesh',
    customerName: 'Deepak Saxena',
    customerVerified: true,
    customerAddress: 'Post Office Enclave, House 7',
    customerDistanceMeters: 300,
    paymentMethod: 'COD',
    totalAmount: 395,
    savingsVsDarkStore: 60,
    isSplitRouted: false,
    routingSummary: [],
    splits: [
      {
        storeId: 'gupta',
        storeName: 'Gupta General Store',
        helperName: 'Sonu',
        distanceMeters: 310,
        subtotal: 395,
        status: 'delivered',
        wasReroutedFromPrimary: false,
        items: [
          { productId: 'aashirvaad-atta', name: 'Aashirvaad Atta', packSize: '5kg', quantity: 1, unitPrice: 240, lineTotal: 240 },
          { productId: 'fortune-oil', name: 'Fortune Mustard Oil', packSize: '1L', quantity: 1, unitPrice: 155, lineTotal: 155 },
        ],
      },
    ],
    feedback: {
      rating: 5,
      comment: 'Saved ₹60 compared to quick-commerce apps.',
      submittedAt: daysAgoIso(5, 9, 40),
    },
  },
  {
    id: 'PM-4728',
    createdAt: daysAgoIso(6, 18, 15),
    customerProfileId: 'verified_ramesh',
    customerName: 'Ramesh Verma',
    customerVerified: true,
    customerAddress: 'House 14-B, Sector 4, Near Old Park',
    customerDistanceMeters: 220,
    paymentMethod: 'COD',
    totalAmount: 342,
    savingsVsDarkStore: 60,
    isSplitRouted: false,
    routingSummary: [],
    splits: [
      {
        storeId: 'sharma',
        storeName: 'Sharma Kirana Store',
        helperName: 'Raju',
        distanceMeters: 180,
        subtotal: 342,
        status: 'delivered',
        wasReroutedFromPrimary: false,
        items: [
          { productId: 'fortune-oil', name: 'Fortune Mustard Oil', packSize: '1L', quantity: 1, unitPrice: 155, lineTotal: 155 },
          { productId: 'tata-tea', name: 'Tata Tea Gold', packSize: '250g', quantity: 1, unitPrice: 130, lineTotal: 130 },
          { productId: 'amul-butter', name: 'Amul Butter', packSize: '100g', quantity: 1, unitPrice: 58, lineTotal: 58 },
        ],
      },
    ],
    feedback: {
      rating: 5,
      comment: 'Always fresh stock from Sharma ji.',
      submittedAt: daysAgoIso(6, 18, 45),
    },
  },
  {
    id: 'PM-4712',
    createdAt: daysAgoIso(6, 12, 30),
    customerProfileId: 'guest_unverified',
    customerName: 'Neha Verma',
    customerVerified: true,
    customerAddress: 'Shanti Nagar Crossing, Plot 12',
    customerDistanceMeters: 410,
    paymentMethod: 'COD',
    totalAmount: 294,
    savingsVsDarkStore: 60,
    isSplitRouted: false,
    routingSummary: [],
    splits: [
      {
        storeId: 'patel',
        storeName: 'Patel Daily Needs',
        helperName: 'Chotu',
        distanceMeters: 440,
        subtotal: 294,
        status: 'delivered',
        wasReroutedFromPrimary: false,
        items: [
          { productId: 'basmati-rice', name: 'Basmati Rice', packSize: '1kg', quantity: 1, unitPrice: 115, lineTotal: 115 },
          { productId: 'surf-excel', name: 'Surf Excel Detergent', packSize: '500g', quantity: 1, unitPrice: 95, lineTotal: 95 },
          { productId: 'amul-milk', name: 'Amul Taaza Milk', packSize: '500ml', quantity: 3, unitPrice: 28, lineTotal: 84 },
        ],
      },
    ],
  },
];


