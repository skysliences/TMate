// Client-side map geometry & provider helpers:
// 1. Default open-source raster tile layout (CARTO Voyager / OpenStreetMap, WGS-84, no key required)
// 2. Optional user-provided AMap Web Service Key (GCJ-02 static map + optional reverse geocoding)

import gcoord from 'gcoord';
import { readLegacyAmapAddress, type AmapAddress } from './map-i18n.ts';
import { isNativeApp, nativeHttpRequest } from './native-transport.ts';
import { coordinatesOrNull } from './teslamate-domain.ts';

export const MAP_WIDTH = 640;
export const MAP_HEIGHT = 360;
const OSM_TILE_SIZE = 256;
const AMAP_STATIC_WORLD_SIZE = 512;

export type MapProvider = 'osm' | 'amap';
export type OsmStyle = 'voyager' | 'osm';

export type GeoPoint = { latitude: number; longitude: number };

export type OsmTile = {
  key: string;
  url: string;
  leftPct: number;
  topPct: number;
  widthPct: number;
  heightPct: number;
};

export type OsmMapFrame = {
  width: number;
  height: number;
  zoom: number;
  minZoom: number;
  maxZoom: number;
  path: string;
  start: [number, number];
  end: [number, number];
  pointCount: number;
  tiles: OsmTile[];
  attribution: string;
};

export type AmapStaticFrame = {
  center: GeoPoint;
  zoom: number;
  width: number;
  height: number;
  path: string;
  start: [number, number];
  end: [number, number];
  pointCount: number;
  imageUrl: string;
};

export const AMAP_KEY_RE = /^[a-f\d]{32}$/i;

export function normalizeAmapKey(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) return '';
  if (!AMAP_KEY_RE.test(trimmed))
    throw new Error('高德 Web 服务 Key 应为 32 位字母与数字组合');
  return trimmed;
}

export function isValidAmapKey(value: string): boolean {
  return AMAP_KEY_RE.test(value.trim());
}

function projectMercator({ longitude, latitude }: GeoPoint): [number, number] {
  const clampedLat = Math.max(-85.0511, Math.min(85.0511, latitude));
  const sine = Math.sin((clampedLat * Math.PI) / 180);
  return [
    (longitude + 180) / 360,
    0.5 - Math.log((1 + sine) / (1 - sine)) / (4 * Math.PI),
  ];
}

function unprojectMercator([x, y]: [number, number]): GeoPoint {
  return {
    longitude: x * 360 - 180,
    latitude: (Math.atan(Math.sinh(Math.PI * (1 - 2 * y))) * 180) / Math.PI,
  };
}

export function validWgs84Points(points: readonly unknown[]): GeoPoint[] {
  const result: GeoPoint[] = [];
  for (const item of points) {
    const point = coordinatesOrNull(item);
    if (point && Math.abs(point.latitude) <= 85) result.push(point);
  }
  return result;
}

export function toGcj02(value: unknown): GeoPoint | null {
  const point = coordinatesOrNull(value);
  if (!point || Math.abs(point.latitude) > 85) return null;
  const [longitude, latitude] = gcoord.transform(
    [point.longitude, point.latitude],
    gcoord.WGS84,
    gcoord.GCJ02,
  );
  return { longitude, latitude };
}

function tileUrl(style: OsmStyle, z: number, x: number, y: number): string {
  if (style === 'osm') return `https://tile.openstreetmap.org/${z}/${x}/${y}.png`;
  const subdomains = ['a', 'b', 'c', 'd'];
  const sub = subdomains[Math.abs(x + y) % subdomains.length];
  return `https://${sub}.basemaps.cartocdn.com/rastertiles/voyager/${z}/${x}/${y}@2x.png`;
}

export function osmAttribution(style: OsmStyle): string {
  return style === 'osm'
    ? '© OpenStreetMap contributors'
    : '© OpenStreetMap contributors · © CARTO';
}

// Compute pixel-aligned open-source Web Mercator tiles and SVG polyline in a 640x360 canvas.
export function buildOsmMapFrame(
  points: readonly unknown[],
  focus: 'route' | 'start' | 'end' = 'route',
  zoomDelta = 0,
  style: OsmStyle = 'voyager',
  pan: { dx: number; dy: number } = { dx: 0, dy: 0 },
): OsmMapFrame | null {
  const valid = validWgs84Points(points);
  if (!valid.length) return null;
  const projected = valid.map(projectMercator);
  const xs = projected.map((p) => p[0]);
  const ys = projected.map((p) => p[1]);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);

  const fit = Math.floor(
    Math.log2(
      Math.min(
        (MAP_WIDTH - 96) / Math.max((maxX - minX) * OSM_TILE_SIZE, 0.0001),
        (MAP_HEIGHT - 96) / Math.max((maxY - minY) * OSM_TILE_SIZE, 0.0001),
      ),
    ),
  );
  const minZoom = 3;
  const maxZoom = 18;
  const baseZoom = focus === 'route' ? Math.min(16, fit) : 16;
  const zoom = Math.max(minZoom, Math.min(maxZoom, baseZoom + zoomDelta));
  const worldSize = OSM_TILE_SIZE * 2 ** zoom;
  const target: [number, number] =
    focus === 'start'
      ? projected[0]
      : focus === 'end'
        ? projected[projected.length - 1]
        : [(minX + maxX) / 2, (minY + maxY) / 2];

  // Positive pan.dx means dragging the map right, which shifts the viewport origin left.
  const centerPxX = target[0] * worldSize - pan.dx;
  const centerPxY = Math.max(
    MAP_HEIGHT / 2,
    Math.min(worldSize - MAP_HEIGHT / 2, target[1] * worldSize - pan.dy),
  );
  const originPxX = centerPxX - MAP_WIDTH / 2;
  const originPxY = centerPxY - MAP_HEIGHT / 2;

  const screen: [number, number][] = projected.map((p) => [
    Number((p[0] * worldSize - originPxX).toFixed(2)),
    Number((p[1] * worldSize - originPxY).toFixed(2)),
  ]);

  const tileCount = 2 ** zoom;
  const minTx = Math.floor(originPxX / OSM_TILE_SIZE);
  const maxTx = Math.floor((originPxX + MAP_WIDTH) / OSM_TILE_SIZE);
  const minTy = Math.max(0, Math.floor(originPxY / OSM_TILE_SIZE));
  const maxTy = Math.min(
    tileCount - 1,
    Math.floor((originPxY + MAP_HEIGHT) / OSM_TILE_SIZE),
  );

  const tiles: OsmTile[] = [];
  for (let ty = minTy; ty <= maxTy; ty++) {
    for (let tx = minTx; tx <= maxTx; tx++) {
      const wrappedX = ((tx % tileCount) + tileCount) % tileCount;
      const left = tx * OSM_TILE_SIZE - originPxX;
      const top = ty * OSM_TILE_SIZE - originPxY;
      tiles.push({
        key: `${style}-${zoom}-${tx}-${ty}`,
        url: tileUrl(style, zoom, wrappedX, ty),
        leftPct: (left / MAP_WIDTH) * 100,
        topPct: (top / MAP_HEIGHT) * 100,
        widthPct: (OSM_TILE_SIZE / MAP_WIDTH) * 100,
        heightPct: (OSM_TILE_SIZE / MAP_HEIGHT) * 100,
      });
    }
  }

  return {
    width: MAP_WIDTH,
    height: MAP_HEIGHT,
    zoom,
    minZoom,
    maxZoom,
    path: screen.map((p) => p.join(',')).join(' '),
    start: screen[0],
    end: screen[screen.length - 1],
    pointCount: valid.length,
    tiles,
    attribution: osmAttribution(style),
  };
}

// Compute GCJ-02 aligned frame for AMap staticmap (scale=1 uses 512 * 2^zoom world pixels).
export function buildAmapGeometry(
  points: readonly unknown[],
  focus: 'route' | 'start' | 'end' = 'route',
  zoomDelta = 0,
  viewport?: { center: GeoPoint; zoom: number },
): Omit<AmapStaticFrame, 'imageUrl'> | null {
  const valid = points.map(toGcj02).filter((p): p is GeoPoint => p !== null);
  if (!valid.length) return null;
  const projected = valid.map(projectMercator);
  const xs = projected.map((p) => p[0]);
  const ys = projected.map((p) => p[1]);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);

  const fit = Math.floor(
    Math.log2(
      Math.min(
        (MAP_WIDTH - 96) / Math.max((maxX - minX) * AMAP_STATIC_WORLD_SIZE, 0.0001),
        (MAP_HEIGHT - 96) /
          Math.max((maxY - minY) * AMAP_STATIC_WORLD_SIZE, 0.0001),
      ),
    ),
  );
  const zoom = Math.max(
    3,
    Math.min(17, viewport?.zoom ?? (focus === 'route' ? fit : 16) + zoomDelta),
  );
  const target: [number, number] =
    focus === 'start'
      ? projected[0]
      : focus === 'end'
        ? projected[projected.length - 1]
        : [(minX + maxX) / 2, (minY + maxY) / 2];
  const rawCenter = viewport?.center ?? unprojectMercator(target);
  const center: GeoPoint = {
    longitude: Number(rawCenter.longitude.toFixed(6)),
    latitude: Number(rawCenter.latitude.toFixed(6)),
  };
  const origin = projectMercator(center);
  const size = AMAP_STATIC_WORLD_SIZE * 2 ** zoom;
  const screen: [number, number][] = projected.map((p) => [
    Number((MAP_WIDTH / 2 + (p[0] - origin[0]) * size).toFixed(2)),
    Number((MAP_HEIGHT / 2 + (p[1] - origin[1]) * size).toFixed(2)),
  ]);

  return {
    center,
    zoom,
    width: MAP_WIDTH,
    height: MAP_HEIGHT,
    path: screen.map((p) => p.join(',')).join(' '),
    start: screen[0],
    end: screen[screen.length - 1],
    pointCount: valid.length,
  };
}

export function buildAmapStaticFrame(
  points: readonly unknown[],
  amapKey: string,
  focus: 'route' | 'start' | 'end' = 'route',
  zoomDelta = 0,
  viewport?: { center: GeoPoint; zoom: number },
): AmapStaticFrame | null {
  const key = amapKey.trim();
  if (!AMAP_KEY_RE.test(key)) return null;
  const geometry = buildAmapGeometry(points, focus, zoomDelta, viewport);
  if (!geometry) return null;
  const { center, zoom } = geometry;
  const params = new URLSearchParams({
    location: `${center.longitude.toFixed(6)},${center.latitude.toFixed(6)}`,
    zoom: String(zoom),
    size: `${MAP_WIDTH}*${MAP_HEIGHT}`,
    scale: '1',
    traffic: '0',
    key,
  });

  return {
    ...geometry,
    imageUrl: `https://restapi.amap.com/v3/staticmap?${params.toString()}`,
  };
}

// Optional client-side AMap reverse geocoding (used only when the user supplies their own key).
const text = (value: unknown) => (typeof value === 'string' ? value.trim() : '');
const han = (value: unknown) => /\p{Script=Han}/u.test(text(value));
const uniqueJoin = (values: unknown[]) =>
  [...new Set(values.map(text).filter(Boolean))].join('');

export function parseAmapRegeocode(
  raw: Record<string, unknown> | undefined,
): AmapAddress | null {
  if (!raw) return null;
  const component =
    raw.addressComponent && typeof raw.addressComponent === 'object'
      ? (raw.addressComponent as Record<string, unknown>)
      : {};
  const streetNumber =
    component.streetNumber && typeof component.streetNumber === 'object'
      ? (component.streetNumber as Record<string, unknown>)
      : {};
  const street = text(streetNumber.street);
  const formatted = text(raw.formatted_address);
  if (street && han(street)) {
    const prefix = uniqueJoin([
      component.province,
      component.city,
      component.district,
      component.township,
    ]);
    const number = text(streetNumber.number);
    return {
      label: formatted.includes(street)
        ? formatted
        : `${prefix}${street}${number}`,
    };
  }
  const roads = Array.isArray(raw.roads) ? raw.roads : [];
  const nearest = roads
    .filter((item): item is Record<string, unknown> => {
      if (!item || typeof item !== 'object') return false;
      const r = item as Record<string, unknown>;
      const dist = Number(r.distance);
      return han(r.name) && Number.isFinite(dist) && dist >= 0 && dist <= 1000;
    })
    .sort((a, b) => Number(a.distance) - Number(b.distance))[0];
  if (nearest) {
    const prefix = uniqueJoin([
      component.province,
      component.city,
      component.district,
      component.township,
    ]);
    return {
      label: `${prefix}${text(nearest.name)}`,
      distanceMeters: Math.round(Number(nearest.distance)),
    };
  }
  return formatted ? { label: formatted } : null;
}

const GEO_CACHE_KEY = 'tmate-amap-regeo-v1';
type StoredGeoAddress = {
  label: string;
  expires: number;
  distanceMeters?: number | null;
};
const memoryGeoCache = new Map<
  string,
  { address: AmapAddress; expires: number }
>();

function loadGeoCache(key: string): AmapAddress | null {
  const hit = memoryGeoCache.get(key);
  if (hit && hit.expires > Date.now()) return hit.address;
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(GEO_CACHE_KEY);
    if (!raw) return null;
    const saved = JSON.parse(raw) as Record<string, StoredGeoAddress>;
    const entry = saved[key];
    if (
      entry &&
      typeof entry.label === 'string' &&
      entry.expires > Date.now()
    ) {
      // Older entries include the generated distance in the Chinese label.
      const address =
        entry.distanceMeters === undefined
          ? readLegacyAmapAddress(entry.label)
          : {
              label: entry.label,
              distanceMeters: entry.distanceMeters ?? undefined,
            };
      memoryGeoCache.set(key, { address, expires: entry.expires });
      return address;
    }
  } catch {
    // Ignore cache read failures.
  }
  return null;
}

function saveGeoCache(key: string, address: AmapAddress) {
  const expires = Date.now() + 30 * 86400000;
  memoryGeoCache.set(key, { address, expires });
  if (typeof window === 'undefined') return;
  try {
    const raw = window.localStorage.getItem(GEO_CACHE_KEY);
    const saved = raw
      ? (JSON.parse(raw) as Record<string, StoredGeoAddress>)
      : {};
    saved[key] = {
      label: address.label,
      expires,
      distanceMeters: address.distanceMeters ?? null,
    };
    const entries = Object.entries(saved)
      .filter(([, v]) => v.expires > Date.now())
      .slice(-400);
    window.localStorage.setItem(
      GEO_CACHE_KEY,
      JSON.stringify(Object.fromEntries(entries)),
    );
  } catch {
    // Ignore storage quota errors.
  }
}

export async function reverseGeocodeAmap(
  point: GeoPoint,
  amapKey: string,
  signal?: AbortSignal,
): Promise<AmapAddress | null> {
  const key = amapKey.trim();
  if (!AMAP_KEY_RE.test(key)) return null;
  const gcj = toGcj02(point);
  if (!gcj) return null;
  const cacheId = `${gcj.longitude.toFixed(5)},${gcj.latitude.toFixed(5)}`;
  const cached = loadGeoCache(cacheId);
  if (cached) return cached;

  const controller = new AbortController();
  const abort = () => controller.abort();
  if (signal?.aborted) controller.abort();
  else signal?.addEventListener('abort', abort, { once: true });
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const url = new URL('https://restapi.amap.com/v3/geocode/regeo');
    url.search = new URLSearchParams({
      location: `${gcj.longitude.toFixed(6)},${gcj.latitude.toFixed(6)}`,
      extensions: 'all',
      radius: '1000',
      roadlevel: '0',
      output: 'JSON',
      key,
    }).toString();
    const response = isNativeApp()
      ? await nativeHttpRequest(
          { url: url.toString(), method: 'GET', responseType: 'json' },
          controller.signal,
        )
      : await fetch(url.toString(), {
          signal: controller.signal,
          cache: 'no-store',
        });
    if (!response.ok) return null;
    const data = (await response.json()) as {
      status?: string;
      regeocode?: Record<string, unknown>;
    };
    if (data.status !== '1') return null;
    const address = parseAmapRegeocode(data.regeocode);
    if (address) saveGeoCache(cacheId, address);
    return address;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', abort);
  }
}

// Drag distances are expressed in the unscaled static image's pixels.
export function panAmapCenter(center: GeoPoint, zoom: number, dx: number, dy: number) {
  const [x, y] = projectMercator(center);
  const size = AMAP_STATIC_WORLD_SIZE * 2 ** zoom;
  return unprojectMercator([
    Math.min(1, Math.max(0, x - dx / size)),
    Math.min(1, Math.max(0, y - dy / size)),
  ]);
}
