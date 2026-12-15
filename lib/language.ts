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

export function resolveLanguage(tag: string): Language | undefined {
  const parts = tag.toLowerCase().split('-');
  if (parts[0] === 'zh') {
    if (parts[1] === 'hans') return 'zh-CN';
    return parts.some((part) => ['hant', 'tw', 'hk', 'mo'].includes(part))
      ? 'zh-TW'
      : 'zh-CN';
  }
  return (Object.keys(languages) as Language[]).find(
    (language) => language.split('-')[0] === parts[0],
  );
}

export function preferredFormatLocale(preferred: readonly string[]): string {
  for (const tag of preferred) {
    if (!resolveLanguage(tag)) continue;
    try {
      const [canonical] = Intl.getCanonicalLocales(tag);
      if (canonical) return canonical;
    } catch {
      // Continue to the next browser preference if the tag is malformed.
    }
  }
  return 'en-US';
}
