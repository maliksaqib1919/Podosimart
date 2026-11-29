export type StoreId = string;

export type SubscriptionStatus = 'ACTIVE' | 'PENDING_PAYMENT';

export type ProductCategory =
  | 'Dairy & Bread'
  | 'Staples'
  | 'Snacks & Tea'
  | 'Daily Needs';

export interface LatLng {
  lat: number;
  lng: number;
}

export interface KiranaStore {
  id: StoreId;
  name: string;
  shortName: string;
  distanceMeters: number;
  walkMinutes: number;
  helperName: string;
  ownerName: string;
  address: string;
  offsetMeters: { north: number; east: number };
  imageSrc: string;
  rating: number;
  reviewCount: number;
  tagline: string;
  category?: string;
  isSubscribed: boolean;
  subscriptionPlan: string;
  subscriptionStatus: SubscriptionStatus;
  subscribedAt?: string;
  validUntil?: string;
  receiptId?: string;
}

export interface Product {
  id: string;
  name: string;
  packSize: string;
  price: number;
  category: ProductCategory;
  emoji: string;
  aliases: string[];
  imageSrc?: string;
  imagePositionClass?: string;
}

export type InventoryMap = Record<StoreId, Record<string, boolean>>;

export type StockQuantityMap = Record<StoreId, Record<string, number>>;

export interface ReviewResponseRecord {
  status: 'thanked' | 'resolved';
  respondedAt: string;
}

export type ReviewResponseMap = Record<string, ReviewResponseRecord>;

export interface StockOutStats {
  sellOutCountLast7d: number;
  avgHoursToSellOut: number;
  lastSoldOutAt: string;
}

export type StockOutHistoryMap = Record<StoreId, Record<string, StockOutStats>>;

export interface RestockSuggestion {
  product: Product;
  inStockNow: boolean;
  sellOutCountLast7d: number;
  avgHoursToSellOut: number;
  recent24hOrderQty: number;
  missedReroutedQty24h: number;
  recommendedQty: number;
  reason: string;
}

export interface CartItem {
  productId: string;
  quantity: number;
}

export interface RoutedCartLine {
  product: Product;
  quantity: number;
  lineTotal: number;
  assignedStore: KiranaStore | null;
  wasRerouted: boolean;
  rerouteReason?: string;
}

export interface ShopRoutingGroup {
  store: KiranaStore;
  lines: RoutedCartLine[];
  subtotal: number;
}

export type CustomerProfileId = 'verified_ramesh' | 'guest_unverified';

export interface CustomerProfile {
  id: CustomerProfileId;
  name: string;
  label: string;
  verified: boolean;
  distanceMeters: number;
  address: string;
  phone: string;
  offsetMeters: { north: number; east: number };
}

export type PaymentMethod = 'COD' | 'KHATA';

export type OrderStepStatus = 'placed' | 'accepted' | 'walking' | 'delivered';

export interface OrderItemLine {
  productId: string;
  name: string;
  packSize: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
}

export interface ShopSplitOrder {
  storeId: StoreId;
  storeName: string;
  helperName: string;
  distanceMeters: number;
  items: OrderItemLine[];
  subtotal: number;
  status: OrderStepStatus;
  wasReroutedFromPrimary: boolean;
}

export interface OrderFeedback {
  rating: number;
  comment: string;
  submittedAt: string;
}

export type OrderVerificationMethod = 'Voice PIN Verified' | 'Standard Checkout';

export type VoiceCallState =
  | 'TAKING_ORDER'
  | 'AWAITING_VERIFICATION'
  | 'CONFIRMED_LOCKED';

export interface CustomerTrustRecord {
  score: number;
  cancellations: number;
  lastCancelReason?: string;
  lastCancelledAt?: string;
}

export type CustomerTrustMap = Record<CustomerProfileId, CustomerTrustRecord>;

export interface Order {
  id: string;
  createdAt: string;
  customerProfileId: CustomerProfileId;
  customerName: string;
  customerVerified: boolean;
  customerAddress: string;
  customerDistanceMeters: number;
  paymentMethod: PaymentMethod;
  totalAmount: number;
  savingsVsDarkStore: number;
  splits: ShopSplitOrder[];
  isSplitRouted: boolean;
  routingSummary: string[];
  feedback?: OrderFeedback;
  verificationMethod?: OrderVerificationMethod;
  isVerifiedOrder?: boolean;
  voicePinUsed?: string;
  isCancelled?: boolean;
  cancelledAt?: string;
  cancelReason?: string;
  cancelledWithinUndoWindow?: boolean;
  supabaseOrderId?: string;
  dukandarMessage?: string;
  orderLanguage?: AppLanguage;
}

export interface KhataCustomer {
  id: string;
  name: string;
  address: string;
  distanceMeters: number;
  phone: string;
  balance: number;
  lastOrderNote: string;
  updatedAt: string;
  storeId: StoreId;
}

export type AIEngineMode = 'auto' | 'local';
export type AppLanguage = 'en-IN' | 'hi-Latn' | 'hi-IN' | 'bn-IN' | 'mr-IN';
export type SpeechLang = 'en-IN' | 'hi-IN' | 'bn-IN' | 'mr-IN';
export type AssistantVoiceName = 'Kore' | 'Aoede' | 'Puck' | 'Zephyr' | 'Charon' | 'Fenrir';
export type ActiveTab =
  | 'customer'
  | 'orders'
  | 'dukandar'
  | 'merchant'
  | 'economics'
  | 'settings'
  | 'about'
  | 'help';

export interface AppSettings {
  aiMode: AIEngineMode;
  speechLang: SpeechLang;
  voiceAlertsEnabled: boolean;
  defaultProfileId: CustomerProfileId;
  autoSplitRouter: boolean;
  soundEffectsEnabled: boolean;
  assistantVoice: AssistantVoiceName;
}
