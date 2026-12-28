import { validWgs84Points } from './map-client.ts';

export function huaweiMapName(language: string) {
  if (language === 'zh-CN') return '华为地图';
  if (language === 'zh-TW') return '華為地圖';
  return 'Huawei Map Kit';
}

// Keep the bridge payload bounded. Send coordinates only, including both ends.
export function harmonyRoute(points: readonly unknown[]) {
  const valid = validWgs84Points(points);
  const count = Math.min(valid.length, 2048);
  return Array.from({ length: count }, (_, i) => {
    const index = Math.round((i * (valid.length - 1)) / Math.max(1, count - 1));
    const { latitude, longitude } = valid[index];
    return { latitude, longitude };
  });
}
