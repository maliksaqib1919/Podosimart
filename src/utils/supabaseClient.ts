import { createClient, type RealtimeChannel, type SupabaseClient } from '@supabase/supabase-js';
import { CUSTOMER_PROFILES, DARK_STORE_FEES, KIRANA_STORES } from '../data/seed';
import type {
  AppLanguage,
  KiranaStore,
  Order,
  OrderItemLine,
  OrderStepStatus,
} from '../types';

export type SupabaseOrderStatus =
  | 'Order Received'
  | 'Packing'
  | 'Out for Delivery'
  | 'Delivered';

export interface SupabaseOrderItem {
  productId?: string;
  name: string;
  packSize?: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
}

export interface SupabaseOrderRow {
  id: string;
  created_at: string;
  customer_name: string;
  store_name: string;
  items: SupabaseOrderItem[];
  total_amount: number;
  status: SupabaseOrderStatus;
  language: string;
  dukandar_message: string;
}

const ACTIVE_SUPABASE_ORDER_KEY = 'padosimart_active_supabase_order_id';

function isValidSupabaseUrl(url: string): boolean {
  if (!url) return false;
  if (url.includes('YAHAN_') || url.includes('YOUR_')) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' && parsed.hostname.endsWith('.supabase.co');
  } catch {
    return false;
  }
}

function isValidSupabaseKey(key: string): boolean {
  if (!key || key.length < 20) return false;
  if (key.startsWith('http://') || key.startsWith('https://')) return false;
  if (key.includes('YAHAN_') || key.includes('YOUR_')) return false;
  return true;
}

const SUPABASE_URL = (
  import.meta.env?.VITE_SUPABASE_URL ||
  'https://sbdupeitplpbzwfhcxbx.supabase.co'
).trim();

const RAW_ANON_KEY = (import.meta.env?.VITE_SUPABASE_ANON_KEY || '').trim();
const RAW_PUBLISHABLE_KEY = (import.meta.env?.VITE_SUPABASE_PUBLISHABLE_KEY || '').trim();

const SUPABASE_KEY = isValidSupabaseKey(RAW_ANON_KEY)
  ? RAW_ANON_KEY
  : isValidSupabaseKey(RAW_PUBLISHABLE_KEY)
    ? RAW_PUBLISHABLE_KEY
    : RAW_ANON_KEY || RAW_PUBLISHABLE_KEY || '';

export const supabaseConfigIssue: string | null = !isValidSupabaseUrl(SUPABASE_URL)
  ? 'Invalid VITE_SUPABASE_URL — expected https://<project-id>.supabase.co'
  : !SUPABASE_KEY
    ? 'Missing VITE_SUPABASE_ANON_KEY (or VITE_SUPABASE_PUBLISHABLE_KEY) in environment settings'
    : SUPABASE_KEY.startsWith('http://') || SUPABASE_KEY.startsWith('https://')
      ? 'VITE_SUPABASE_ANON_KEY is set to a URL instead of your Supabase anon/publishable key (sb_publishable_... or eyJ...)'
      : !isValidSupabaseKey(SUPABASE_KEY)
        ? 'Invalid VITE_SUPABASE_ANON_KEY format — paste your Supabase anon/publishable key'
        : null;

export const isSupabaseConfigured: boolean = supabaseConfigIssue === null;

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(SUPABASE_URL, SUPABASE_KEY, {
      realtime: {
        params: {
          eventsPerSecond: 10,
        },
      },
    })
  : null;

export function saveActiveSupabaseOrderId(orderId: string | number): void {
  try {
    localStorage.setItem(ACTIVE_SUPABASE_ORDER_KEY, String(orderId));
  } catch {
    // Ignore storage errors
  }
}

export function getActiveSupabaseOrderId(): string | null {
  try {
    const val = localStorage.getItem(ACTIVE_SUPABASE_ORDER_KEY);
    return val && val.trim().length > 0 ? val.trim() : null;
  } catch {
    return null;
  }
}

export function clearActiveSupabaseOrderId(): void {
  try {
    localStorage.removeItem(ACTIVE_SUPABASE_ORDER_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function mapLanguageToSupabaseLabel(language: AppLanguage): string {
  switch (language) {
    case 'en-IN':
      return 'English';
    case 'hi-IN':
      return 'Hindi';
    case 'mr-IN':
      return 'Marathi';
    case 'bn-IN':
      return 'Bengali';
    case 'hi-Latn':
    default:
      return 'Hinglish';
  }
}

export function mapSupabaseLanguageToApp(raw?: string | null): AppLanguage {
  const val = (raw ?? '').trim().toLowerCase();
  if (val === 'english' || val === 'en-in' || val === 'en') return 'en-IN';
  if (val === 'hindi' || val === 'hi-in' || val === 'hi') return 'hi-IN';
  if (val === 'marathi' || val === 'mr-in' || val === 'mr') return 'mr-IN';
  if (val === 'bengali' || val === 'bangla' || val === 'bn-in' || val === 'bn') return 'bn-IN';
  return 'hi-Latn';
}

export function normalizeSupabaseStatus(raw?: string | null): SupabaseOrderStatus {
  const val = (raw ?? '').trim().toLowerCase();
  if (val === 'delivered' || val === 'completed' || val === 'arrived') return 'Delivered';
  if (val === 'out for delivery' || val === 'walking' || val === 'dispatched' || val === 'on the way') {
    return 'Out for Delivery';
  }
  if (val === 'packing' || val === 'accepted' || val === 'packed') return 'Packing';
  return 'Order Received';
}

export function mapSupabaseStatusToStep(status?: string | null): OrderStepStatus {
  const normalized = normalizeSupabaseStatus(status);
  switch (normalized) {
    case 'Packing':
      return 'accepted';
    case 'Out for Delivery':
      return 'walking';
    case 'Delivered':
      return 'delivered';
    case 'Order Received':
    default:
      return 'placed';
  }
}

export function mapStepToSupabaseStatus(step: OrderStepStatus): SupabaseOrderStatus {
  switch (step) {
    case 'accepted':
      return 'Packing';
    case 'walking':
      return 'Out for Delivery';
    case 'delivered':
      return 'Delivered';
    case 'placed':
    default:
      return 'Order Received';
  }
}

function parseSupabaseItems(raw: unknown): SupabaseOrderItem[] {
  let list: unknown = raw;
  if (typeof raw === 'string') {
    try {
      list = JSON.parse(raw);
    } catch {
      return [];
    }
  }
  if (!Array.isArray(list)) return [];

  return list
    .filter((entry): entry is Record<string, unknown> => Boolean(entry && typeof entry === 'object'))
    .map((entry, idx) => {
      const qty = Math.max(1, Number(entry.quantity ?? entry.qty ?? 1) || 1);
      const unitPrice = Number(entry.unitPrice ?? entry.price ?? 0) || 0;
      const lineTotal =
        Number(entry.lineTotal ?? entry.total ?? unitPrice * qty) || unitPrice * qty;
      return {
        productId: typeof entry.productId === 'string' ? entry.productId : `item-${idx}`,
        name: typeof entry.name === 'string' ? entry.name : 'Kirana Item',
        packSize: typeof entry.packSize === 'string' ? entry.packSize : '',
        quantity: qty,
        unitPrice,
        lineTotal,
      };
    });
}

export function normalizeSupabaseOrderRow(raw: unknown): SupabaseOrderRow | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (r.id === undefined || r.id === null) return null;

  return {
    id: String(r.id),
    created_at:
      typeof r.created_at === 'string' && r.created_at
        ? r.created_at
        : new Date().toISOString(),
    customer_name:
      typeof r.customer_name === 'string' && r.customer_name.trim()
        ? r.customer_name.trim()
        : 'Neighbor Customer',
    store_name:
      typeof r.store_name === 'string' && r.store_name.trim()
        ? r.store_name.trim()
        : 'Sharma Kirana Store',
    items: parseSupabaseItems(r.items),
    total_amount: Number(r.total_amount ?? 0) || 0,
    status: normalizeSupabaseStatus(typeof r.status === 'string' ? r.status : undefined),
    language: typeof r.language === 'string' && r.language.trim() ? r.language.trim() : 'Hinglish',
    dukandar_message:
      typeof r.dukandar_message === 'string' ? r.dukandar_message.trim() : '',
  };
}

/**
 * Converts a Supabase `orders` cloud row into the app's rich local `Order` shape
 * so refreshing the page or tracking from another device renders full Leaflet map,
 * progress stepper, and delivery chat seamlessly.
 */
export function supabaseRowToLocalOrder(
  row: SupabaseOrderRow,
  availableStores: KiranaStore[] = KIRANA_STORES,
): Order {
  const stepStatus = mapSupabaseStatusToStep(row.status);
  const matchedStore =
    availableStores.find(
      (s) =>
        s.name.toLowerCase() === row.store_name.toLowerCase() ||
        row.store_name.toLowerCase().includes(s.shortName.toLowerCase()),
    ) ??
    availableStores[0] ??
    KIRANA_STORES[0];

  const matchedProfile =
    CUSTOMER_PROFILES.find(
      (p) => p.name.toLowerCase() === row.customer_name.toLowerCase(),
    ) ?? CUSTOMER_PROFILES[0];

  const items: OrderItemLine[] = row.items.map((item, idx) => ({
    productId: item.productId || `sb-item-${idx}`,
    name: item.name,
    packSize: item.packSize || '1 pack',
    quantity: item.quantity,
    unitPrice: item.unitPrice,
    lineTotal: item.lineTotal,
  }));

  return {
    id: `SB-${row.id.slice(0, 6).toUpperCase()}`,
    supabaseOrderId: row.id,
    createdAt: row.created_at,
    customerProfileId: matchedProfile.id,
    customerName: row.customer_name,
    customerVerified: matchedProfile.verified,
    customerAddress: matchedProfile.address,
    customerDistanceMeters: matchedProfile.distanceMeters,
    paymentMethod: 'COD',
    totalAmount: row.total_amount,
    savingsVsDarkStore: DARK_STORE_FEES.totalExtra,
    splits: [
      {
        storeId: matchedStore.id,
        storeName: row.store_name || matchedStore.name,
        helperName: matchedStore.helperName,
        distanceMeters: matchedStore.distanceMeters,
        items,
        subtotal: row.total_amount,
        status: stepStatus,
        wasReroutedFromPrimary: false,
      },
    ],
    isSplitRouted: false,
    routingSummary: [],
    verificationMethod: 'Voice PIN Verified',
    isVerifiedOrder: true,
    dukandarMessage: row.dukandar_message,
    orderLanguage: mapSupabaseLanguageToApp(row.language),
  };
}

export async function createSupabaseOrder(payload: {
  customer_name: string;
  store_name: string;
  items: SupabaseOrderItem[];
  total_amount: number;
  language: string;
  dukandar_message: string;
}): Promise<{ row: SupabaseOrderRow | null; error?: string }> {
  if (!supabase) {
    const issue = supabaseConfigIssue ?? 'Supabase client not configured';
    console.error('[PadosiMart Supabase] Order insert skipped:', issue);
    return { row: null, error: issue };
  }

  // Strictly match the exact 7 columns of public.orders — no custom id or extra undefined fields
  const exactRow = {
    customer_name: String(payload.customer_name || 'Neighbor Customer'),
    store_name: String(payload.store_name || 'Sharma Kirana Store'),
    items: Array.isArray(payload.items) ? payload.items : [],
    total_amount: Number(payload.total_amount) || 0,
    status: 'Order Received' as SupabaseOrderStatus,
    dukandar_message: String(payload.dukandar_message || ''),
    language: String(payload.language || 'Hinglish'),
  };

  try {
    const { data, error } = await supabase
      .from('orders')
      .insert([exactRow])
      .select()
      .single();

    if (error) {
      console.error('[PadosiMart Supabase] Failed to insert order into orders table:', error);
      return { row: null, error: error.message || 'Database insert failed' };
    }

    const row = normalizeSupabaseOrderRow(data);
    if (!row) {
      const msg = 'Supabase insert returned no order row (check RLS SELECT policy on orders)';
      console.error('[PadosiMart Supabase]', msg, data);
      return { row: null, error: msg };
    }

    saveActiveSupabaseOrderId(row.id);
    return { row };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error('[PadosiMart Supabase] Order insert exception:', err);
    return { row: null, error: msg };
  }
}

export async function fetchAllSupabaseOrders(limit = 50): Promise<{
  orders: SupabaseOrderRow[];
  error?: string;
}> {
  if (!supabase) {
    return { orders: [], error: 'Supabase not configured' };
  }

  try {
    const { data, error } = await supabase
      .from('orders')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(limit);

    if (error) {
      console.warn('[PadosiMart Supabase] Fetch orders error:', error.message);
      return { orders: [], error: error.message };
    }

    const rows = (data ?? [])
      .map((item) => normalizeSupabaseOrderRow(item))
      .filter((r): r is SupabaseOrderRow => Boolean(r));
    return { orders: rows };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Network error';
    console.warn('[PadosiMart Supabase] Fetch orders exception:', msg);
    return { orders: [], error: msg };
  }
}

export async function fetchSupabaseOrderById(
  orderId: string,
): Promise<SupabaseOrderRow | null> {
  if (!supabase || !orderId) return null;

  try {
    const { data, error } = await supabase
      .from('orders')
      .select('*')
      .eq('id', orderId)
      .maybeSingle();

    if (error) {
      console.warn('[PadosiMart Supabase] Fetch order by id error:', error.message);
      return null;
    }
    return normalizeSupabaseOrderRow(data);
  } catch (err) {
    console.warn(
      '[PadosiMart Supabase] Fetch order by id exception:',
      err instanceof Error ? err.message : err,
    );
    return null;
  }
}

export async function updateSupabaseOrderStatus(
  orderId: string,
  status: SupabaseOrderStatus,
  dukandarMessage: string,
): Promise<{ row: SupabaseOrderRow | null; error?: string }> {
  if (!supabase || !orderId) {
    return { row: null, error: 'Supabase not configured' };
  }

  try {
    const { data, error } = await supabase
      .from('orders')
      .update({
        status,
        dukandar_message: dukandarMessage,
      })
      .eq('id', orderId)
      .select()
      .single();

    if (error) {
      console.warn('[PadosiMart Supabase] Update order status error:', error.message);
      return { row: null, error: error.message };
    }
    return { row: normalizeSupabaseOrderRow(data) };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Update failed';
    console.warn('[PadosiMart Supabase] Update order status exception:', msg);
    return { row: null, error: msg };
  }
}

export function subscribeToAllSupabaseOrders(handlers: {
  onInsert?: (row: SupabaseOrderRow) => void;
  onUpdate?: (row: SupabaseOrderRow) => void;
  onStatusChange?: (status: string) => void;
}): () => void {
  if (!supabase) return () => {};

  const channelName = `padosimart-dukandar-orders-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const channel: RealtimeChannel = supabase
    .channel(channelName)
    .on(
      'postgres_changes',
      { event: 'INSERT', schema: 'public', table: 'orders' },
      (payload) => {
        const row = normalizeSupabaseOrderRow(payload.new);
        if (row) handlers.onInsert?.(row);
      },
    )
    .on(
      'postgres_changes',
      { event: 'UPDATE', schema: 'public', table: 'orders' },
      (payload) => {
        const row = normalizeSupabaseOrderRow(payload.new);
        if (row) handlers.onUpdate?.(row);
      },
    )
    .subscribe((status) => {
      handlers.onStatusChange?.(status);
    });

  return () => {
    void supabase.removeChannel(channel);
  };
}

export function subscribeToSupabaseOrderById(
  orderId: string,
  onUpdate: (row: SupabaseOrderRow) => void,
  onStatusChange?: (status: string) => void,
): () => void {
  if (!supabase || !orderId) return () => {};

  const channelName = `padosimart-order-${orderId}-${Date.now()}`;
  const channel: RealtimeChannel = supabase
    .channel(channelName)
    .on(
      'postgres_changes',
      {
        event: 'UPDATE',
        schema: 'public',
        table: 'orders',
        filter: `id=eq.${orderId}`,
      },
      (payload) => {
        const row = normalizeSupabaseOrderRow(payload.new);
        if (row) onUpdate(row);
      },
    )
    .subscribe((status) => {
      onStatusChange?.(status);
    });

  return () => {
    void supabase.removeChannel(channel);
  };
}
