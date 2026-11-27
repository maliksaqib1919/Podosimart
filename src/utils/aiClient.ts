import { PRODUCTS } from '../data/seed';
import type { AIEngineMode } from '../types';
import {
  buildLocalSplitAdvice,
  buildPoliteKhataReminderLocal,
  parseHinglishCartLocal,
  parseHinglishStockLocal,
  type ParsedCartResult,
  type ParsedStockResult,
  type SplitRouterAdvice,
} from './hinglishParser';

export interface ServerAIStatus {
  configured: boolean;
  model: string;
  checked: boolean;
}

export async function fetchServerAIStatus(): Promise<ServerAIStatus> {
  try {
    const res = await fetch('/api/ai/status');
    if (!res.ok) {
      return { configured: false, model: 'gemini-4-hydrogen', checked: true };
    }
    const data = (await res.json()) as { configured?: boolean; model?: string };
    return {
      configured: Boolean(data.configured),
      model: data.model ?? 'gemini-4-hydrogen',
      checked: true,
    };
  } catch {
    return { configured: false, model: 'gemini-4-hydrogen', checked: true };
  }
}

export async function parseHinglishCartWithAI(
  transcript: string,
  mode: AIEngineMode,
): Promise<ParsedCartResult> {
  if (mode === 'local') {
    return parseHinglishCartLocal(transcript);
  }

  try {
    const res = await fetch('/api/ai/parse-cart', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        transcript,
        catalog: PRODUCTS.map((p) => ({
          id: p.id,
          name: `${p.name} ${p.packSize}`,
          aliases: p.aliases,
        })),
      }),
    });

    if (!res.ok) {
      return parseHinglishCartLocal(transcript);
    }

    const data = (await res.json()) as {
      items?: Array<{ productId: string; quantity: number }>;
      summaryHinglish?: string;
    };

    if (!Array.isArray(data.items) || data.items.length === 0) {
      const localFallback = parseHinglishCartLocal(transcript);
      if (localFallback.items.length > 0) {
        return localFallback;
      }
    }

    return {
      items: data.items ?? [],
      summaryHinglish: data.summaryHinglish ?? '',
      engine: 'gemini',
    };
  } catch {
    return parseHinglishCartLocal(transcript);
  }
}

export async function fetchSplitRouterAdvice(
  payload: {
    rerouted: Array<{
      productName: string;
      primaryStore: string;
      assignedStore: string;
      distanceMeters: number;
    }>;
    unavailable: Array<{ id: string; name: string; category: string }>;
    availableCatalog: Array<{
      id: string;
      name: string;
      category: string;
      price: number;
      nearestStore: string;
    }>;
  },
  mode: AIEngineMode,
): Promise<SplitRouterAdvice> {
  if (mode === 'local') {
    return buildLocalSplitAdvice(
      payload.rerouted,
      payload.unavailable,
      payload.availableCatalog,
    );
  }

  try {
    const res = await fetch('/api/ai/split-advisor', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      return buildLocalSplitAdvice(
        payload.rerouted,
        payload.unavailable,
        payload.availableCatalog,
      );
    }

    const data = (await res.json()) as {
      routingExplanation?: string;
      substitutes?: Array<{
        unavailableItemId: string;
        suggestedItemId: string;
        reason: string;
      }>;
    };

    const localDefault = buildLocalSplitAdvice(
      payload.rerouted,
      payload.unavailable,
      payload.availableCatalog,
    );

    return {
      routingExplanation:
        data.routingExplanation?.trim() || localDefault.routingExplanation,
      substitutes:
        Array.isArray(data.substitutes) && data.substitutes.length > 0
          ? data.substitutes
          : localDefault.substitutes,
      engine: 'gemini',
    };
  } catch {
    return buildLocalSplitAdvice(
      payload.rerouted,
      payload.unavailable,
      payload.availableCatalog,
    );
  }
}

export async function parseHinglishStockWithAI(
  transcript: string,
  mode: AIEngineMode,
): Promise<ParsedStockResult> {
  if (mode === 'local') {
    return parseHinglishStockLocal(transcript);
  }

  try {
    const res = await fetch('/api/ai/parse-stock', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        transcript,
        catalog: PRODUCTS.map((p) => ({
          id: p.id,
          name: `${p.name} ${p.packSize}`,
          aliases: p.aliases,
        })),
      }),
    });

    if (!res.ok) {
      return parseHinglishStockLocal(transcript);
    }

    const data = (await res.json()) as {
      updates?: Array<{ productId: string; inStock: boolean }>;
      confirmationText?: string;
    };

    if (!Array.isArray(data.updates) || data.updates.length === 0) {
      const localFallback = parseHinglishStockLocal(transcript);
      if (localFallback.updates.length > 0) {
        return localFallback;
      }
    }

    return {
      updates: data.updates ?? [],
      confirmationText: data.confirmationText ?? '',
      engine: 'gemini',
    };
  } catch {
    return parseHinglishStockLocal(transcript);
  }
}

export async function generatePoliteKhataReminder(
  customerName: string,
  amount: number,
  storeName: string,
  mode: AIEngineMode,
  lastItems?: string,
): Promise<{ message: string; engine: 'gemini' | 'local' }> {
  if (mode === 'local') {
    return {
      message: buildPoliteKhataReminderLocal(customerName, amount, storeName),
      engine: 'local',
    };
  }

  try {
    const res = await fetch('/api/ai/khata-reminder', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ customerName, amount, storeName, lastItems }),
    });

    if (!res.ok) {
      return {
        message: buildPoliteKhataReminderLocal(customerName, amount, storeName),
        engine: 'local',
      };
    }

    const data = (await res.json()) as { message?: string };
    if (!data.message?.trim()) {
      return {
        message: buildPoliteKhataReminderLocal(customerName, amount, storeName),
        engine: 'local',
      };
    }

    return { message: data.message.trim(), engine: 'gemini' };
  } catch {
    return {
      message: buildPoliteKhataReminderLocal(customerName, amount, storeName),
      engine: 'local',
    };
  }
}
