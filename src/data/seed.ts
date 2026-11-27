import type {
  CustomerProfile,
  InventoryMap,
  KhataCustomer,
  KiranaStore,
  LatLng,
  Product,
  ProductCategory,
  StockOutHistoryMap,
} from '../types';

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
    aliases: ['amul milk', 'amul taaza', 'milk', 'doodh', 'dudh', 'dood', 'taaza', 'amul doodh', 'dairy milk'],
  },
  {
    id: 'harvest-bread',
    name: 'Harvest Gold Bread',
    packSize: '400g',
    price: 45,
    category: 'Dairy & Bread',
    emoji: '🍞',
    aliases: ['harvest gold bread', 'harvest bread', 'bread', 'bred', 'double roti', 'pav', 'toast bread'],
  },
  {
    id: 'aashirvaad-atta',
    name: 'Aashirvaad Atta',
    packSize: '5kg',
    price: 240,
    category: 'Staples',
    emoji: '🌾',
    aliases: ['aashirvaad atta', 'aashirwad atta', 'atta', 'aata', 'ata', 'flour', 'gehu', 'wheat flour'],
  },
  {
    id: 'tata-salt',
    name: 'Tata Salt',
    packSize: '1kg',
    price: 28,
    category: 'Staples',
    emoji: '🧂',
    aliases: ['tata salt', 'salt', 'namak', 'namk', 'tata namak'],
  },
  {
    id: 'maggi-4pack',
    name: 'Maggi 4-Pack',
    packSize: '280g',
    price: 56,
    category: 'Snacks & Tea',
    emoji: '🍜',
    aliases: ['maggi', 'maggie', 'magi', 'noodles', 'noodle', 'maggi pack', 'maggi 4-pack'],
  },
  {
    id: 'fortune-oil',
    name: 'Fortune Mustard Oil',
    packSize: '1L',
    price: 155,
    category: 'Staples',
    emoji: '🫒',
    aliases: ['fortune mustard oil', 'mustard oil', 'sarson oil', 'sarson ka tel', 'sarso tel', 'tel', 'oil', 'fortune oil'],
  },
  {
    id: 'amul-butter',
    name: 'Amul Butter',
    packSize: '100g',
    price: 58,
    category: 'Dairy & Bread',
    emoji: '🧈',
    aliases: ['amul butter', 'butter', 'makkhan', 'makhan', 'maska'],
  },
  {
    id: 'tata-tea',
    name: 'Tata Tea Gold',
    packSize: '250g',
    price: 130,
    category: 'Snacks & Tea',
    emoji: '🍵',
    aliases: ['tata tea gold', 'tata tea', 'chai patti', 'chaipatti', 'chai', 'tea', 'tea powder', 'patti'],
  },
  {
    id: 'parle-g',
    name: 'Parle-G Family Pack',
    packSize: '250g',
    price: 25,
    category: 'Snacks & Tea',
    emoji: '🍪',
    aliases: ['parle-g', 'parle g', 'parleg', 'parle', 'biscuit', 'biskut', 'biscuits'],
  },
  {
    id: 'toor-dal',
    name: 'Toor Dal',
    packSize: '1kg',
    price: 165,
    category: 'Staples',
    emoji: '🫘',
    aliases: ['toor dal', 'tuvar dal', 'arhar dal', 'arhar', 'dal', 'daal'],
  },
  {
    id: 'farm-eggs',
    name: 'Farm Fresh Eggs',
    packSize: '6pc',
    price: 48,
    category: 'Dairy & Bread',
    emoji: '🥚',
    aliases: ['farm fresh eggs', 'eggs', 'egg', 'anda', 'ande', 'anday'],
  },
  {
    id: 'surf-excel',
    name: 'Surf Excel Detergent',
    packSize: '500g',
    price: 95,
    category: 'Daily Needs',
    emoji: '🧼',
    aliases: ['surf excel', 'surf', 'detergent', 'washing powder', 'kapde dhone ka powder', 'sabun', 'rin'],
  },
  {
    id: 'kurkure-masala',
    name: 'Kurkure Masala Munch',
    packSize: '75g',
    price: 20,
    category: 'Snacks & Tea',
    emoji: '🥨',
    aliases: ['kurkure', 'kurkure masala', 'chips', 'namkeen', 'snack', 'masala munch'],
  },
  {
    id: 'basmati-rice',
    name: 'Basmati Rice',
    packSize: '1kg',
    price: 115,
    category: 'Staples',
    emoji: '🍚',
    aliases: ['basmati rice', 'basmati', 'rice', 'chawal', 'chaval'],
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

