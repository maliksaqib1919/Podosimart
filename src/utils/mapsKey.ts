import { useEffect, useState } from 'react';

let cachedMapsApiKey: string | null = null;
let inflightKeyPromise: Promise<string> | null = null;

function fetchMapsKeyOnce(): Promise<string> {
  if (cachedMapsApiKey !== null) {
    return Promise.resolve(cachedMapsApiKey);
  }
  if (!inflightKeyPromise) {
    inflightKeyPromise = fetch('/api/maps/key')
      .then((res) => (res.ok ? res.json() : { apiKey: '' }))
      .then((data: { apiKey?: string }) => {
        const resolved = (data.apiKey ?? '').trim();
        cachedMapsApiKey = resolved;
        return resolved;
      })
      .catch(() => {
        cachedMapsApiKey = '';
        return '';
      })
      .finally(() => {
        inflightKeyPromise = null;
      });
  }
  return inflightKeyPromise;
}

export function useMapsApiKey(): { apiKey: string; loading: boolean } {
  const envKey = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined)?.trim() ?? '';
  const validEnvKey = envKey && envKey !== 'MY_GOOGLE_MAPS_API_KEY' ? envKey : '';

  const [apiKey, setApiKey] = useState<string>(validEnvKey || cachedMapsApiKey || '');
  const [loading, setLoading] = useState<boolean>(!validEnvKey && cachedMapsApiKey === null);

  useEffect(() => {
    if (validEnvKey) {
      cachedMapsApiKey = validEnvKey;
      setApiKey(validEnvKey);
      setLoading(false);
      return;
    }
    if (cachedMapsApiKey !== null) {
      setApiKey(cachedMapsApiKey);
      setLoading(false);
      return;
    }

    let cancelled = false;
    fetchMapsKeyOnce().then((resolved) => {
      if (cancelled) return;
      setApiKey(resolved);
      setLoading(false);
    });

    return () => {
      cancelled = true;
    };
  }, [validEnvKey]);

  return { apiKey, loading };
}
