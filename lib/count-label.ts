import { fmt } from './data.ts';
import type { Language } from './language.ts';

export type CountKind = 'trips' | 'charges';
type PluralLabels = { other: string } & Partial<Record<Intl.LDMLPluralRule, string>>;

const labels: Record<Language, Record<CountKind, PluralLabels>> = {
  'en-US': {
    trips: { one: '{0} trip', other: '{0} trips' },
    charges: { one: '{0} charging session', other: '{0} charging sessions' },
  },
  'zh-CN': { trips: { other: '{0} 次行程' }, charges: { other: '{0} 次充电' } },
  'zh-TW': { trips: { other: '{0} 趟行程' }, charges: { other: '{0} 次充電' } },
  'es-419': {
    trips: { one: '{0} viaje', other: '{0} viajes' },
    charges: { one: '{0} sesión de carga', other: '{0} sesiones de carga' },
  },
  'pt-BR': {
    trips: { one: '{0} viagem', other: '{0} viagens' },
    charges: { one: '{0} sessão de recarga', other: '{0} sessões de recarga' },
  },
  'fr-FR': {
    trips: { one: '{0} trajet', other: '{0} trajets' },
    charges: { one: '{0} session de recharge', other: '{0} sessions de recharge' },
  },
  'de-DE': {
    trips: { one: '{0} Fahrt', other: '{0} Fahrten' },
    charges: { one: '{0} Ladevorgang', other: '{0} Ladevorgänge' },
  },
  'it-IT': {
    trips: { one: '{0} viaggio', other: '{0} viaggi' },
    charges: { one: '{0} sessione di ricarica', other: '{0} sessioni di ricarica' },
  },
  'ja-JP': { trips: { other: '走行 {0} 件' }, charges: { other: '充電 {0} 回' } },
  'ko-KR': { trips: { other: '주행 {0}회' }, charges: { other: '충전 {0}회' } },
  'id-ID': {
    trips: { other: '{0} perjalanan' },
    charges: { other: '{0} sesi pengisian' },
  },
  'vi-VN': {
    trips: { other: '{0} chuyến đi' },
    charges: { other: '{0} phiên sạc' },
  },
  'th-TH': {
    trips: { other: 'เดินทาง {0} ครั้ง' },
    charges: { other: 'ชาร์จ {0} ครั้ง' },
  },
  'tr-TR': {
    trips: { other: '{0} sürüş' },
    charges: { other: '{0} şarj oturumu' },
  },
  'pl-PL': {
    trips: {
      one: '{0} przejazd',
      few: '{0} przejazdy',
      other: '{0} przejazdów',
    },
    charges: {
      one: '{0} sesja ładowania',
      few: '{0} sesje ładowania',
      other: '{0} sesji ładowania',
    },
  },
  'nl-NL': {
    trips: { one: '{0} rit', other: '{0} ritten' },
    charges: { one: '{0} laadsessie', other: '{0} laadsessies' },
  },
};

export function formatCount(
  kind: CountKind,
  count: number,
  language: Language,
  formatLocale: string = language,
): string {
  const forms = labels[language][kind];
  const category = new Intl.PluralRules(formatLocale).select(count);
  return (forms[category] ?? forms.other).replace('{0}', fmt(count, 0, formatLocale));
}
