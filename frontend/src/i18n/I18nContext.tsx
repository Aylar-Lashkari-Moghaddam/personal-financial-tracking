import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { messages, type Language, type Messages } from './messages';

const STORAGE_KEY = 'pft.language';

interface I18nValue {
  lang: Language;
  t: Messages;
  toggleLanguage: () => void;
}

const I18nContext = createContext<I18nValue | null>(null);

export function getStoredLanguage(): Language | null {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored === 'fa' || stored === 'en') {
      return stored;
    }
  } catch {
    // ignore storage errors (e.g., privacy mode)
  }
  return null;
}

function readInitialLanguage(): Language {
  return getStoredLanguage() ?? 'fa';
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLang] = useState<Language>(readInitialLanguage);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'fa' ? 'rtl' : 'ltr';
    document.title = messages[lang].appTitle;
    try {
      window.localStorage.setItem(STORAGE_KEY, lang);
    } catch {
      // ignore storage errors
    }
  }, [lang]);

  const toggleLanguage = useCallback(() => {
    setLang((current) => (current === 'fa' ? 'en' : 'fa'));
  }, []);

  const value = useMemo<I18nValue>(
    () => ({ lang, t: messages[lang], toggleLanguage }),
    [lang, toggleLanguage],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nValue {
  const value = useContext(I18nContext);
  if (!value) {
    throw new Error('useI18n must be used inside I18nProvider');
  }
  return value;
}
