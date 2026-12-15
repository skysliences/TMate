import type { Language } from './language.ts';

const mapMessages = {
  'en-US': [
    'Unknown location',
    'Unknown start',
    'Unknown destination',
    ' (about {0} m from the road)',
    'Amap is unavailable on TMate Cloud. You can use the open-source basemap.',
  ],
  'zh-CN': [
    '未知地点',
    '未知起点',
    '未知终点',
    '（距道路约 {0} 米）',
    'TMate 云服务未启用高德底图，可改用开源底图。',
  ],
  'zh-TW': [
    '未知地點',
    '未知起點',
    '未知終點',
    '（距道路約 {0} 公尺）',
    'TMate 雲端服務未啟用高德底圖，可改用開源底圖。',
  ],
  'es-419': [
    'Ubicación desconocida',
    'Origen desconocido',
    'Destino desconocido',
    ' (a unos {0} m de la vía)',
    'Amap no está disponible en TMate Cloud. Puedes usar el mapa base de código abierto.',
  ],
  'pt-BR': [
    'Local desconhecido',
    'Origem desconhecida',
    'Destino desconhecido',
    ' (a cerca de {0} m da via)',
    'O Amap está indisponível no TMate Cloud. Você pode usar o mapa base de código aberto.',
  ],
  'fr-FR': [
    'Lieu inconnu',
    'Départ inconnu',
    'Destination inconnue',
    ' (à environ {0} m de la route)',
    'Amap est indisponible sur TMate Cloud. Vous pouvez utiliser le fond de carte open source.',
  ],
  'de-DE': [
    'Unbekannter Ort',
    'Unbekannter Startpunkt',
    'Unbekanntes Ziel',
    ' (ca. {0} m von der Straße entfernt)',
    'Amap ist in TMate Cloud nicht verfügbar. Du kannst die Open-Source-Grundkarte verwenden.',
  ],
  'it-IT': [
    'Luogo sconosciuto',
    'Partenza sconosciuta',
    'Destinazione sconosciuta',
    ' (a circa {0} m dalla strada)',
    'Amap non è disponibile su TMate Cloud. Puoi usare la mappa di base open source.',
  ],
  'ja-JP': [
    '場所不明',
    '出発地不明',
    '目的地不明',
    '（道路から約 {0} m）',
    'TMate Cloud では Amap を利用できません。オープンソースのベースマップを使用できます。',
  ],
  'ko-KR': [
    '알 수 없는 위치',
    '알 수 없는 출발지',
    '알 수 없는 목적지',
    ' (도로에서 약 {0}m)',
    'TMate Cloud에서 Amap을 사용할 수 없습니다. 오픈 소스 베이스맵을 사용할 수 있습니다.',
  ],
  'id-ID': [
    'Lokasi tidak diketahui',
    'Titik awal tidak diketahui',
    'Tujuan tidak diketahui',
    ' (sekitar {0} m dari jalan)',
    'Amap tidak tersedia di TMate Cloud. Anda dapat menggunakan peta dasar sumber terbuka.',
  ],
  'vi-VN': [
    'Địa điểm không xác định',
    'Điểm đi không xác định',
    'Điểm đến không xác định',
    ' (cách đường khoảng {0} m)',
    'Amap không khả dụng trên TMate Cloud. Bạn có thể dùng bản đồ nền mã nguồn mở.',
  ],
  'th-TH': [
    'ไม่ทราบตำแหน่ง',
    'ไม่ทราบจุดเริ่มต้น',
    'ไม่ทราบจุดหมาย',
    ' (ห่างจากถนนประมาณ {0} ม.)',
    'Amap ไม่พร้อมใช้งานบน TMate Cloud คุณสามารถใช้แผนที่ฐานโอเพนซอร์สได้',
  ],
  'tr-TR': [
    'Bilinmeyen konum',
    'Bilinmeyen başlangıç',
    'Bilinmeyen varış noktası',
    ' (yola yaklaşık {0} m uzaklıkta)',
    'Amap, TMate Cloud’da kullanılamıyor. Açık kaynaklı altlık haritayı kullanabilirsiniz.',
  ],
  'pl-PL': [
    'Nieznana lokalizacja',
    'Nieznany punkt początkowy',
    'Nieznany cel',
    ' (około {0} m od drogi)',
    'Amap jest niedostępny w TMate Cloud. Możesz użyć mapy bazowej o otwartym kodzie źródłowym.',
  ],
  'nl-NL': [
    'Onbekende locatie',
    'Onbekend vertrekpunt',
    'Onbekende bestemming',
    ' (ongeveer {0} m van de weg)',
    'Amap is niet beschikbaar in TMate Cloud. Je kunt de opensource-basiskaart gebruiken.',
  ],
} satisfies Record<
  Language,
  [
    unknownPlace: string,
    unknownStart: string,
    unknownEnd: string,
    nearRoad: string,
    cloudMapUnavailable: string,
  ]
>;

export type AmapAddress = { label: string; distanceMeters?: number };

export function readLegacyAmapAddress(label: string): AmapAddress {
  const match = /^(.+)（距道路约 (\d{1,4}) 米）$/u.exec(label);
  if (match && Number(match[2]) <= 1000) {
    return { label: match[1], distanceMeters: Number(match[2]) };
  }
  return { label };
}

export function formatAmapAddress(
  address: AmapAddress,
  language: Language,
  formatLocale: string = language,
): string {
  if (address.distanceMeters === undefined) return address.label;
  const distance = new Intl.NumberFormat(formatLocale).format(
    address.distanceMeters,
  );
  return address.label + mapMessages[language][3].replace('{0}', distance);
}

export type AddressInfo = { source?: string; precision?: string };

export function formatPlaceName(
  label: string,
  language: Language,
  options?: {
    info?: AddressInfo;
    formatLocale?: string;
    translateDemo?: (label: string) => string;
  },
): string {
  const [unknownPlace, unknownStart, unknownEnd] = mapMessages[language];
  if (label === '未知地点') return unknownPlace;
  if (label === '未知起点') return unknownStart;
  if (label === '未知终点') return unknownEnd;
  if (
    options?.info?.source === 'amap' &&
    options.info.precision === 'nearest-road'
  ) {
    return formatAmapAddress(
      readLegacyAmapAddress(label),
      language,
      options.formatLocale,
    );
  }
  return options?.translateDemo?.(label) ?? label;
}

export const LEGACY_CLOUD_MAP_UNAVAILABLE =
  '云服务未启用服务端高德底图，客户端将自动使用开源底图';

export class CloudMapUnavailableError extends Error {
  constructor() {
    super(LEGACY_CLOUD_MAP_UNAVAILABLE);
  }
}

export function cloudMapUnavailableMessage(language: Language): string {
  return mapMessages[language][4];
}
