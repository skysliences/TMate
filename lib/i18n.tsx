'use client';

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import { useDevicePreference } from './preferences';
import { english, translations } from './translations';
import { dateLabel, dateTimeRangeLabel, fmt, timeLabel } from './data';
import { formatCount, type CountKind } from './count-label';
import { preferredFormatLocale, resolveLanguage, type Language } from './language';

export { languages, type Language } from './language';
export type TranslateValue = string | number | boolean | null | undefined;
export type Translate = (message: string, ...values: TranslateValue[]) => string;

export function createTranslator(language: Language): Translate {
  return (message, ...values) => {
    const regional = translations[language];
    const pattern =
      language === 'zh-CN'
        ? message
        : regional && Object.hasOwn(regional, message)
          ? regional[message]
          : Object.hasOwn(english, message)
            ? english[message]
            : message;
    return pattern.replace(/\{(\d+)\}/g, (_, index) => {
      const value = values[Number(index)];
      return value == null ? '' : String(value);
    });
  };
}

type I18n = {
  language: Language;
  formatLocale: string;
  preference: Language | 'system';
  setPreference: (value: string) => boolean;
  t: Translate;
};
export const I18nContext = createContext<I18n>({
  language: 'en-US',
  formatLocale: 'en-US',
  preference: 'system',
  setPreference: (_value: string) => false,
  t: createTranslator('en-US'),
});

function subscribeToSystemLanguage(listener: () => void) {
  window.addEventListener('languagechange', listener);
  return () => window.removeEventListener('languagechange', listener);
}

function systemFormatLocale(): string {
  const preferred = navigator.languages?.length
    ? navigator.languages
    : [navigator.language];
  return preferredFormatLocale(preferred);
}

const serverLanguage = (): Language => 'en-US';

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [storedPreference, setPreference] = useDevicePreference(
    'tmate-language',
    'system',
  );
  const detected = useSyncExternalStore(
    subscribeToSystemLanguage,
    systemFormatLocale,
    serverLanguage,
  );
  const preference = resolveLanguage(storedPreference) ?? 'system';
  const formatLocale = preference === 'system' ? detected : preference;
  const language = resolveLanguage(formatLocale) ?? 'en-US';
  const t = useMemo(() => createTranslator(language), [language]);

  useEffect(() => {
    document.documentElement.lang = language;
    document.title = t('TMate · 车辆行程与能耗统计');
  }, [language, t]);

  return (
    <I18nContext.Provider value={{ language, formatLocale, preference, setPreference, t }}>
      {children}
    </I18nContext.Provider>
  );
}

export function useI18n() {
  return useContext(I18nContext);
}

export function useLocaleFormat() {
  const { language, formatLocale } = useI18n();
  return useMemo(
    () => ({
      fmt: (value: number | null | undefined, digits?: number) =>
        fmt(value, digits, formatLocale),
      dateLabel: (date: string, time?: boolean) =>
        dateLabel(date, time, formatLocale),
      timeLabel: (date: string) => timeLabel(date, formatLocale),
      dateTimeRangeLabel: (start: string, duration: number) =>
        dateTimeRangeLabel(start, duration, formatLocale),
      countLabel: (kind: CountKind, count: number) =>
        formatCount(kind, count, language, formatLocale),
    }),
    [language, formatLocale],
  );
}
