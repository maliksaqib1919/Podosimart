import { PRODUCTS } from '../data/seed';

const HINDI_NUMBER_WORDS: Record<string, number> = {
  ek: 1,
  aik: 1,
  one: 1,
  a: 1,
  do: 2,
  two: 2,
  double: 2,
  teen: 3,
  tin: 3,
  three: 3,
  char: 4,
  chaar: 4,
  four: 4,
  paanch: 5,
  panch: 5,
  five: 5,
  chhe: 6,
  cheh: 6,
  six: 6,
  saat: 7,
  seven: 7,
  aath: 8,
  eight: 8,
  nau: 9,
  nine: 9,
  das: 10,
  ten: 10,
};

const OUT_OF_STOCK_PATTERNS = [
  'khatam',
  'khtm',
  'khatm',
  'nahi hai',
  'nahin hai',
  'nhi hai',
  'out of stock',
  'out',
  'over',
  'empty',
  'band',
  'finished',
  'finish',
  'unavailable',
  'stock out',
  'nai hai',
  'खत्म',
  'नहीं',
];

const IN_STOCK_PATTERNS = [
  'aa gaya',
  'aagaya',
  'aa gya',
  'stock mein',
  'stock me',
  'in stock',
  'available',
  'restock',
  'restocked',
  'back',
  'chalu',
  'mil raha',
  'aa gayi',
  'aayi hai',
  'आ गया',
  'स्टॉक में',
];

export interface ParsedCartResult {
  items: Array<{ productId: string; quantity: number }>;
  summaryHinglish: string;
  engine: 'gemini' | 'local';
}

export interface ParsedStockResult {
  updates: Array<{ productId: string; inStock: boolean }>;
  confirmationText: string;
  engine: 'gemini' | 'local';
}

function normalizeText(input: string): string {
  return input
    .toLowerCase()
    .replace(/[,;+&|]+/g, ' , ')
    .replace(/\b(aur|and|or|plus|with|bhi)\b/g, ' , ')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractQuantityFromSegment(segment: string, matchedAlias: string): number {
  const withoutAlias = segment.replace(matchedAlias, ' ').trim();
  const tokens = withoutAlias.split(/\s+/);

  // Check digit numbers first (avoid treating "500ml", "5kg", "1kg", "4-pack", "6pc" as qty if attached to unit)
  const digitMatches = withoutAlias.match(/\b(\d+)\b(?!\s*(?:ml|g|gm|kg|l|ltr|pc|pcs))/g);
  if (digitMatches && digitMatches.length > 0) {
    const val = parseInt(digitMatches[0], 10);
    if (Number.isFinite(val) && val > 0 && val <= 20) {
      return val;
    }
  }

  for (const token of tokens) {
    const clean = token.replace(/[^a-z]/g, '');
    if (clean in HINDI_NUMBER_WORDS) {
      return HINDI_NUMBER_WORDS[clean];
    }
  }

  return 1;
}

export function parseHinglishCartLocal(transcript: string): ParsedCartResult {
  const normalized = normalizeText(transcript);
  if (!normalized) {
    return { items: [], summaryHinglish: '', engine: 'local' };
  }

  const segments = normalized
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  // Build sorted alias lookup (longest aliases first for exact matching like "amul butter" before "amul")
  const aliasPairs: Array<{ alias: string; productId: string }> = [];
  for (const product of PRODUCTS) {
    aliasPairs.push({ alias: product.name.toLowerCase(), productId: product.id });
    for (const alias of product.aliases) {
      aliasPairs.push({ alias: alias.toLowerCase(), productId: product.id });
    }
  }
  aliasPairs.sort((a, b) => b.alias.length - a.alias.length);

  const qtyByProduct = new Map<string, number>();

  for (const segment of segments) {
    let remaining = segment;
    let guard = 0;

    while (remaining.length > 0 && guard < 8) {
      guard += 1;
      let found: { alias: string; productId: string; index: number } | null = null;

      for (const pair of aliasPairs) {
        const escaped = pair.alias.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const regex = new RegExp(`(?:^|\\s)${escaped}(?:$|\\s)`);
        const match = regex.exec(remaining);
        if (match) {
          found = { alias: pair.alias, productId: pair.productId, index: match.index };
          break;
        }
      }

      if (!found) {
        break;
      }

      const qty = extractQuantityFromSegment(remaining, found.alias);
      qtyByProduct.set(found.productId, (qtyByProduct.get(found.productId) ?? 0) + qty);

      // Remove matched alias and nearby consumed quantity word to check if another product is in the same segment
      const escaped = found.alias.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      remaining = remaining.replace(new RegExp(`(?:\\b\\d+\\s*(?:packet|pack|packs|pkt|kg|bottle|piece|pcs)?\\s*)?${escaped}(?:\\s*\\d+\\s*(?:packet|pack|packs|pkt)?)?`), ' ').replace(/\s+/g, ' ').trim();
    }
  }

  const items = Array.from(qtyByProduct.entries()).map(([productId, quantity]) => ({
    productId,
    quantity: Math.min(20, Math.max(1, quantity)),
  }));

  const names = items
    .map((item) => {
      const p = PRODUCTS.find((prod) => prod.id === item.productId);
      return p ? `${item.quantity}× ${p.name}` : '';
    })
    .filter(Boolean);

  return {
    items,
    summaryHinglish:
      items.length > 0
        ? `Added to basket: ${names.join(', ')}`
        : 'Could not detect catalog items. Try "2 Amul milk, 1 bread aur 1 aata".',
    engine: 'local',
  };
}

export function parseHinglishStockLocal(transcript: string): ParsedStockResult {
  const lower = transcript.toLowerCase().trim();
  if (!lower) {
    return { updates: [], confirmationText: '', engine: 'local' };
  }

  const isOut = OUT_OF_STOCK_PATTERNS.some((p) => lower.includes(p));
  const isIn = IN_STOCK_PATTERNS.some((p) => lower.includes(p));
  const targetInStock = isIn && !isOut ? true : isOut ? false : true;

  const aliasPairs: Array<{ alias: string; productId: string }> = [];
  for (const product of PRODUCTS) {
    aliasPairs.push({ alias: product.name.toLowerCase(), productId: product.id });
    for (const alias of product.aliases) {
      aliasPairs.push({ alias: alias.toLowerCase(), productId: product.id });
    }
  }
  aliasPairs.sort((a, b) => b.alias.length - a.alias.length);

  const matchedIds = new Set<string>();
  let scanText = lower;

  for (const pair of aliasPairs) {
    const escaped = pair.alias.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`(?:^|\\s)${escaped}(?:$|\\s)`);
    if (regex.test(scanText)) {
      matchedIds.add(pair.productId);
      scanText = scanText.replace(new RegExp(escaped, 'g'), ' ');
    }
  }

  const updates = Array.from(matchedIds).map((productId) => ({
    productId,
    inStock: targetInStock,
  }));

  const labelNames = updates
    .map((u) => PRODUCTS.find((p) => p.id === u.productId)?.name)
    .filter(Boolean);

  return {
    updates,
    confirmationText:
      updates.length > 0
        ? `${labelNames.join(', ')} marked ${targetInStock ? 'IN STOCK' : 'OUT OF STOCK'} — Customer App auto-routing updated!`
        : 'Item not recognized. Try "Amul milk khatam ho gaya" or "Bread stock mein aa gaya".',
    engine: 'local',
  };
}

export function buildPoliteKhataReminderLocal(
  customerName: string,
  amount: number,
  storeName: string,
): string {
  return `Namaste ${customerName} ji 🙏 ${storeName} par aapka verified Smart Khata balance ₹${amount} pending hai. Jab bhi suvidha ho, UPI ya dukaan par cash se settle kar dijiyega. Dhanyawad — ${storeName} (via PadosiMart)`;
}

export interface SubstituteSuggestion {
  unavailableItemId: string;
  suggestedItemId: string;
  reason: string;
}

export interface SplitRouterAdvice {
  routingExplanation: string;
  substitutes: SubstituteSuggestion[];
  engine: 'gemini' | 'local';
}

const LOCAL_SUBSTITUTE_PREFERENCES: Record<string, { candidateIds: string[]; reason: string }> = {
  'amul-milk': {
    candidateIds: ['amul-butter', 'tata-tea', 'parle-g'],
    reason: 'Popular breakfast dairy/tea alternative available nearby',
  },
  'harvest-bread': {
    candidateIds: ['parle-g', 'amul-butter', 'maggi-4pack'],
    reason: 'Quick chai-time breakfast staple stocked within 500m',
  },
  'aashirvaad-atta': {
    candidateIds: ['basmati-rice', 'toor-dal'],
    reason: 'Essential daily meal staple available at your nearest Kirana',
  },
  'farm-eggs': {
    candidateIds: ['toor-dal', 'amul-butter', 'maggi-4pack'],
    reason: 'High-protein / quick meal alternative in stock nearby',
  },
  'maggi-4pack': {
    candidateIds: ['kurkure-masala', 'parle-g'],
    reason: 'Instant evening snack in stock at your nearby shop',
  },
  'basmati-rice': {
    candidateIds: ['aashirvaad-atta', 'toor-dal'],
    reason: 'Core kitchen staple ready for 500m walk delivery',
  },
  'amul-butter': {
    candidateIds: ['amul-milk', 'harvest-bread'],
    reason: 'Fresh dairy & breakfast pairing in stock nearby',
  },
  'toor-dal': {
    candidateIds: ['basmati-rice', 'aashirvaad-atta'],
    reason: 'Everyday pantry staple currently stocked nearby',
  },
};

export function buildLocalSplitAdvice(
  rerouted: Array<{
    productName: string;
    primaryStore: string;
    assignedStore: string;
    distanceMeters: number;
  }>,
  unavailable: Array<{ id: string; name: string; category: string }>,
  availableCatalog: Array<{
    id: string;
    name: string;
    category: string;
    price: number;
    nearestStore: string;
  }>,
): SplitRouterAdvice {
  const availableIds = new Set(availableCatalog.map((c) => c.id));
  const substitutes: SubstituteSuggestion[] = [];

  for (const unavail of unavailable) {
    const pref = LOCAL_SUBSTITUTE_PREFERENCES[unavail.id];
    let pickedId = pref?.candidateIds.find((id) => availableIds.has(id));
    let reason = pref?.reason ?? 'Closest in-stock neighborhood alternative';

    if (!pickedId) {
      const sameCategory = availableCatalog.find(
        (c) => c.category === unavail.category && c.id !== unavail.id,
      );
      const anyAvailable = sameCategory ?? availableCatalog[0];
      if (anyAvailable) {
        pickedId = anyAvailable.id;
        reason = `In stock in ${anyAvailable.category} at ${anyAvailable.nearestStore}`;
      }
    }

    if (pickedId) {
      substitutes.push({
        unavailableItemId: unavail.id,
        suggestedItemId: pickedId,
        reason,
      });
    }
  }

  let routingExplanation = '';
  if (rerouted.length > 0 && unavailable.length === 0) {
    const first = rerouted[0];
    routingExplanation = `${first.productName} is out of stock at ${first.primaryStore}, so PadosiMart auto-routed it to ${first.assignedStore} (${first.distanceMeters}m away) — 100% basket fulfilled with ₹0 extra delivery fee.`;
  } else if (rerouted.length > 0 && unavailable.length > 0) {
    routingExplanation = `Fulfilling available items via nearby stocked Kiranas with ₹0 delivery fee, and suggesting smart local substitutes for out-of-stock items below.`;
  } else if (unavailable.length > 0) {
    routingExplanation = `Currently out of stock across all 3 shops within 500m — pick a smart local substitute below for instant walk delivery.`;
  }

  return {
    routingExplanation,
    substitutes,
    engine: 'local',
  };
}

