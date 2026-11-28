import React, { createContext, useContext, useEffect, useState } from 'react';
import ar from '../messages/ar.json';
import fr from '../messages/fr.json';
import en from '../messages/en.json';
import type { Locale } from '../types/forssati';

type Messages = typeof ar;

const DICTIONARIES: Record<Locale, Messages> = { ar, fr, en };

interface I18nContextValue {
  locale: Locale;
  dir: 'rtl' | 'ltr';
  setLocale: (next: Locale) => void;
  t: (path: string) => string;
  pickLocalized: (obj: { ar?: string; fr?: string; en?: string }) => string;
}

const I18nContext = createContext<I18nContextValue | null>(null);

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(() => {
    if (typeof window !== 'undefined') {
      const urlParam = new URLSearchParams(window.location.search).get('lang');
      if (urlParam === 'ar' || urlParam === 'fr' || urlParam === 'en') {
        return urlParam;
      }
      const saved = window.localStorage.getItem('forssati_locale');
      if (saved === 'ar' || saved === 'fr' || saved === 'en') {
        return saved;
      }
    }
    return 'ar';
  });

  const dir: 'rtl' | 'ltr' = locale === 'ar' ? 'rtl' : 'ltr';

  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = dir;
    window.localStorage.setItem('forssati_locale', locale);
  }, [locale, dir]);

  const setLocale = (next: Locale) => {
    setLocaleState(next);
  };

  const t = (dotPath: string): string => {
    const parts = dotPath.split('.');
    let cursor: unknown = DICTIONARIES[locale];
    for (const part of parts) {
      if (cursor && typeof cursor === 'object' && part in (cursor as Record<string, unknown>)) {
        cursor = (cursor as Record<string, unknown>)[part];
      } else {
        return dotPath;
      }
    }
    return typeof cursor === 'string' ? cursor : dotPath;
  };

  const pickLocalized = (obj: { ar?: string; fr?: string; en?: string }): string => {
    return obj[locale] || obj.fr || obj.en || obj.ar || '';
  };

  return (
    <I18nContext.Provider value={{ locale, dir, setLocale, t, pickLocalized }}>
      {children}
    </I18nContext.Provider>
  );
}

export function useI18n() {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useI18n must be used inside I18nProvider');
  return ctx;
}
