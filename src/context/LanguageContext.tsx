import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  getSpeechLangForAppLanguage,
  LANGUAGE_OPTIONS,
  TRANSLATIONS,
  type AppTranslations,
  type LanguageOption,
} from '../i18n/translations';
import type { AppLanguage, SpeechLang } from '../types';

const LANGUAGE_STORAGE_KEY = 'padosimart_v1_language';

const VALID_LANGUAGES = new Set<AppLanguage>([
  'en-IN',
  'hi-Latn',
  'hi-IN',
  'bn-IN',
  'mr-IN',
]);

function loadInitialLanguage(): AppLanguage {
  try {
    const saved = localStorage.getItem(LANGUAGE_STORAGE_KEY) as AppLanguage | null;
    if (saved && VALID_LANGUAGES.has(saved)) {
      return saved;
    }
  } catch {
    // Ignore storage read errors
  }
  return 'en-IN';
}

interface LanguageContextValue {
  language: AppLanguage;
  setLanguage: (lang: AppLanguage) => void;
  t: AppTranslations;
  languageMeta: LanguageOption;
  speechLang: SpeechLang;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [language, setLanguageState] = useState<AppLanguage>(loadInitialLanguage);

  const setLanguage = useCallback((lang: AppLanguage) => {
    if (!VALID_LANGUAGES.has(lang)) return;
    setLanguageState(lang);
    try {
      localStorage.setItem(LANGUAGE_STORAGE_KEY, lang);
    } catch {
      // Ignore storage write errors
    }
  }, []);

  // Sync language across browser tabs
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key !== LANGUAGE_STORAGE_KEY || !e.newValue) return;
      const incoming = e.newValue as AppLanguage;
      if (VALID_LANGUAGES.has(incoming)) {
        setLanguageState(incoming);
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  // Keep <html lang="..."> updated for screen readers & typography
  useEffect(() => {
    try {
      document.documentElement.lang = language === 'hi-Latn' ? 'hi-Latn' : language;
    } catch {
      // Ignore SSR/headless errors
    }
  }, [language]);

  const value = useMemo<LanguageContextValue>(() => {
    const languageMeta =
      LANGUAGE_OPTIONS.find((l) => l.code === language) ?? LANGUAGE_OPTIONS[0];
    return {
      language,
      setLanguage,
      t: TRANSLATIONS[language],
      languageMeta,
      speechLang: getSpeechLangForAppLanguage(language),
    };
  }, [language, setLanguage]);

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error('useLanguage must be used inside LanguageProvider');
  }
  return ctx;
}
