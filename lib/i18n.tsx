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
import { dateLabel, fmt, timeLabel } from './data';

export const languages = {
  'en-US': 'English',
  'zh-CN': '简体中文',
  'zh-TW': '繁體中文',
  'es-419': 'Español',
  'pt-BR': 'Português (Brasil)',
  'fr-FR': 'Français',
  'de-DE': 'Deutsch',
  'it-IT': 'Italiano',
  'ja-JP': '日本語',
  'ko-KR': '한국어',
  'id-ID': 'Bahasa Indonesia',
  'vi-VN': 'Tiếng Việt',
  'th-TH': 'ไทย',
  'tr-TR': 'Türkçe',
  'pl-PL': 'Polski',
  'nl-NL': 'Nederlands',
} as const;

export type Language = keyof typeof languages;
export type TranslateValue = string | number | boolean | null | undefined;
export type Translate = (message: string, ...values: TranslateValue[]) => string;

function resolveLanguage(tag: string): Language | undefined {
  const parts = tag.toLowerCase().split('-');
  if (parts[0] === 'zh') {
    return parts.some((part) => ['hant', 'tw', 'hk', 'mo'].includes(part))
      ? 'zh-TW'
      : 'zh-CN';
  }
  return (Object.keys(languages) as Language[]).find(
    (language) => language.toLowerCase().split('-')[0] === parts[0],
  );
}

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
  preference: Language | 'system';
  setPreference: (value: string) => boolean;
  t: Translate;
};
export const I18nContext = createContext<I18n>({
  language: 'en-US',
  preference: 'system',
  setPreference: (_value: string) => false,
  t: createTranslator('en-US'),
});

function subscribeToSystemLanguage(listener: () => void) {
  window.addEventListener('languagechange', listener);
  return () => window.removeEventListener('languagechange', listener);
}

function systemLanguage(): Language {
  const preferred = navigator.languages?.length
    ? navigator.languages
    : [navigator.language];
  for (const tag of preferred) {
    const language = resolveLanguage(tag);
    if (language) return language;
  }
  return 'en-US';
}

const serverLanguage = (): Language => 'en-US';

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [storedPreference, setPreference] = useDevicePreference(
    'tmate-language',
    'system',
  );
  const detected = useSyncExternalStore(
    subscribeToSystemLanguage,
    systemLanguage,
    serverLanguage,
  );
  const preference = resolveLanguage(storedPreference) ?? 'system';
  const language = preference === 'system' ? detected : preference;
  const t = useMemo(() => createTranslator(language), [language]);

  useEffect(() => {
    document.documentElement.lang = language;
    document.title = t('TMate · 车辆行程与能耗统计');
  }, [language, t]);

  return (
    <I18nContext.Provider value={{ language, preference, setPreference, t }}>
      {children}
    </I18nContext.Provider>
  );
}

export function useI18n() {
  return useContext(I18nContext);
}

export function useLocaleFormat() {
  const { language } = useI18n();
  return useMemo(
    () => ({
      fmt: (value: number | null | undefined, digits?: number) =>
        fmt(value, digits, language),
      dateLabel: (date: string, time?: boolean) =>
        dateLabel(date, time, language),
      timeLabel: (date: string) => timeLabel(date, language),
    }),
    [language],
  );
}
