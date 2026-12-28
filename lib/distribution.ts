declare const __TMATE_DISTRIBUTION__: string;
const channel =
  typeof __TMATE_DISTRIBUTION__ === 'string' ? __TMATE_DISTRIBUTION__ : '';
export const vivoAmapTest = channel === 'vivoAmap';
export const vivo = channel === 'vivo' || vivoAmapTest;

export const customMapsDisabled = vivo;

export function clearLegacyMapSettings(storage: Pick<Storage, 'removeItem'>) {
  for (const key of [
    'tmate-map-provider',
    'tmate-osm-style',
    'tmate-amap-key',
    'tmate-amap-regeo-v1',
  ]) {
    storage.removeItem(key);
  }
}
