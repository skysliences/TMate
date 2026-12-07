// Pure TypeScript domain helpers shared by client-side providers (Grafana direct mode).
// Mirrors server/domain.mjs, server/address-label.mjs, and server/drive-detail.mjs
// without any Node-only imports so it runs identically in browsers, Capacitor WebViews, and tests.

import type { TelemetrySource, VehicleStatus } from './data.ts';
import type { BatteryKey, DriveDetailData } from './drive-detail.ts';

const text = (value: unknown): string =>
  typeof value === 'string' ? value.trim() : '';

const chinese = (value: unknown): string =>
  /\p{Script=Han}/u.test(text(value)) ? text(value) : '';

const firstChinese = (values: unknown[]): string =>
  values.map(chinese).find(Boolean) || '';

const asRecord = (value: unknown): Record<string, unknown> =>
  value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};

export function addressLabel(value: unknown): string {
  if (typeof value === 'string') return text(value) || '未知地点';
  const place = asRecord(value);
  if (text(place.geofence)) return text(place.geofence);
  const address = asRecord(place.address);
  const raw = asRecord(address.raw);
  const names = asRecord(raw.namedetails);
  const parts = asRecord(raw.address);
  const name = firstChinese([
    names['name:zh-Hans'],
    names['name:zh-CN'],
    names['name:zh'],
    names['name:zh-Hant'],
    names['name:zh-TW'],
    names['name:zh-HK'],
    address.name,
    raw.name,
    names.name,
    names.official_name,
  ]);
  if (name) return name;

  const road = firstChinese([
    address.road,
    ...[
      'road',
      'footway',
      'street',
      'street_name',
      'residential',
      'path',
      'pedestrian',
      'square',
    ].map((key) => parts[key]),
  ]);
  const locality = firstChinese([
    ...[
      'hamlet',
      'village',
      'neighbourhood',
      'suburb',
      'quarter',
      'subdistrict',
      'township',
      'town',
      'city_district',
      'district',
    ].map((key) => parts[key]),
    address.neighbourhood,
    address.city,
    parts.city,
    parts.municipality,
    address.county,
    parts.county,
  ]);
  if (road) {
    const prefix = locality && !road.includes(locality) ? locality : '';
    const houseNumber = text(address.house_number) || text(parts.house_number);
    const number = /^\d+[A-Za-z]?(?:-\d+[A-Za-z]?)?$/.test(houseNumber)
      ? `${houseNumber}号`
      : chinese(houseNumber);
    return `${prefix}${road}${number}`;
  }
  if (locality) return `${locality}附近`;
  return (
    text(address.name) ||
    [text(address.city), text(address.road)].filter(Boolean).join(' ') ||
    text(address.display_name) ||
    '未知地点'
  );
}

export function positiveInt(
  value: unknown,
  max = Number.MAX_SAFE_INTEGER,
): number {
  if (!/^[1-9]\d*$/.test(String(value))) throw new Error('参数格式无效');
  const n = Number(value);
  if (!Number.isSafeInteger(n) || n > max) throw new Error('参数超出范围');
  return n;
}

export function getPeriod(days: string | number = 30, now = new Date()) {
  const n = positiveInt(days, 90);
  if (![7, 30, 90].includes(n)) throw new Error('时间范围仅支持 7、30 或 90 天');
  const today = new Date(now.getTime() + 8 * 3600000).toISOString().slice(0, 10);
  return {
    days: n as 7 | 30 | 90,
    since: new Date(
      new Date(`${today}T00:00:00+08:00`).getTime() - (n - 1) * 86400000,
    ),
    now,
  };
}

export function numberOrNull(value: unknown): number | null {
  if (value == null || value === '') return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function telemetryNumber(value: unknown): number | null {
  if (typeof value !== 'number' && typeof value !== 'string') return null;
  if (typeof value === 'string' && !value.trim()) return null;
  return numberOrNull(value);
}

export function coordinatesOrNull(
  value: unknown,
): { latitude: number; longitude: number } | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const record = value as Record<string, unknown>;
  const latitude = telemetryNumber(record.latitude);
  const longitude = telemetryNumber(record.longitude);
  return latitude !== null &&
    longitude !== null &&
    Math.abs(latitude) <= 90 &&
    Math.abs(longitude) <= 180
    ? { latitude, longitude }
    : null;
}

export function pressureOrNull(value: unknown): number | null {
  const pressure = telemetryNumber(value);
  return pressure !== null && pressure >= 0 && pressure <= 10 ? pressure : null;
}

export function recordedAt(value: unknown): string | null {
  if (value == null || value === '') return null;
  if (value instanceof Date)
    return Number.isFinite(value.getTime()) ? value.toISOString() : null;
  if (typeof value !== 'string' && typeof value !== 'number') return null;
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? date.toISOString() : null;
}

const NUMERIC_FIELDS = new Set([
  'id',
  'distance',
  'duration',
  'energy',
  'speedMax',
  'used',
  'cost',
  'startBattery',
  'endBattery',
  'range',
  'battery',
  'odometer',
  'insideTemp',
  'outsideTemp',
  'driveCount',
  'chargeCount',
  'missingCosts',
  'missingCostEnergy',
  'estimableCosts',
  'consumption',
  'consumptionDriveCount',
  'consumptionDistance',
  'consumptionExcludedDriveCount',
  'powerEstimatedDriveCount',
  'latitude',
  'longitude',
  'speed',
  'power',
]);

export function parsePlaceObject(value: unknown): Record<string, unknown> | null {
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (trimmed.startsWith('{')) {
      try {
        const parsed: unknown = JSON.parse(trimmed);
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed))
          return parsed as Record<string, unknown>;
      } catch {
        return null;
      }
    }
    return null;
  }
  if (value && typeof value === 'object' && !Array.isArray(value))
    return value as Record<string, unknown>;
  return null;
}

export function normalizeRecord(
  row: Record<string, unknown>,
): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(row).map(([key, value]) => {
      if (['start', 'end', 'location'].includes(key)) {
        const parsed = parsePlaceObject(value);
        return [key, addressLabel(parsed ?? value)];
      }
      if (NUMERIC_FIELDS.has(key)) return [key, numberOrNull(value)];
      return [key, value];
    }),
  );
}

export function mergeDatabaseStatus(
  position: Record<string, unknown> = {},
  charge: Record<string, unknown> = {},
  state: Record<string, unknown> = {},
  telemetry: Record<string, unknown> = {},
  software: {
    version?: string;
    recordedAt?: string | null;
    unavailable?: 'permission' | 'no-record' | 'no-table' | null;
  } = {},
): VehicleStatus {
  const chargeTime = recordedAt(charge.date);
  const positionTime = recordedAt(position.date);
  const latest: Record<string, unknown> =
    new Date(chargeTime ?? 0).getTime() > new Date(positionTime ?? 0).getTime()
      ? { ...charge, date: chargeTime }
      : { ...position, date: positionTime };
  const coordinates = coordinatesOrNull(telemetry);
  const wheels = ['fl', 'fr', 'rl', 'rr'] as const;
  const tires = wheels.map((wheel) =>
    pressureOrNull(telemetry[`tpms_pressure_${wheel}`]),
  );
  const tireSources: TelemetrySource[] = tires.map((value) =>
    value === null ? null : 'database',
  );
  const tiresRecordedAt = wheels.map((wheel, index) =>
    tires[index] === null
      ? null
      : recordedAt(telemetry[`tpms_pressure_${wheel}_date`]),
  );
  const version =
    typeof software.version === 'string' && software.version.trim()
      ? software.version.trim()
      : null;

  return {
    battery: numberOrNull(latest.battery),
    range: numberOrNull(latest.range),
    odometer: numberOrNull(position.odometer),
    insideTemp: numberOrNull(position.insideTemp),
    outsideTemp: numberOrNull(position.outsideTemp),
    location: null,
    coordinates,
    locationSource: coordinates ? 'database' : null,
    locationRecordedAt: coordinates ? recordedAt(telemetry.locationDate) : null,
    state: typeof state.state === 'string' && state.state ? state.state : 'unknown',
    updatedAt: typeof latest.date === 'string' ? latest.date : null,
    locked: null,
    sentry: null,
    version,
    versionSource: version ? 'database' : null,
    versionRecordedAt: version ? recordedAt(software.recordedAt) : null,
    versionReceivedAt: null,
    versionUnavailable: version ? null : (software.unavailable ?? null),
    sentrySource: null,
    sentryReceivedAt: null,
    tires,
    tireSources,
    tiresRecordedAt,
    live: false,
  };
}

export function buildDriveDetail(
  energyRow: Record<string, unknown> | undefined,
  batteryRows: Record<string, unknown>[],
): DriveDetailData | null {
  if (!energyRow) return null;
  const ratedNet = numberOrNull(energyRow.net);
  const distance = numberOrNull(energyRow.distance);
  const duration = numberOrNull(energyRow.duration);
  const coveredSeconds = numberOrNull(energyRow.seconds) ?? 0;
  const validIntervals = Number(energyRow.intervals) || 0;
  const powerNet = validIntervals > 0 ? numberOrNull(energyRow.power_net) : null;
  const net = ratedNet ?? powerNet;
  const netMethod =
    ratedNet !== null ? 'rated-range' : powerNet !== null ? 'power' : null;
  const powerComplete =
    duration !== null &&
    duration > 0 &&
    Math.abs(duration - coveredSeconds) <= 0.001;
  const netScope =
    net === null
      ? null
      : netMethod === 'power' && !powerComplete
        ? 'partial'
        : 'trip';
  const series: DriveDetailData['battery']['series'] = {
    battery: [],
    usableBattery: [],
    ratedRange: [],
    estimatedRange: [],
    heater: [],
  };
  const sampleCounts: DriveDetailData['battery']['sampleCounts'] = {
    battery: 0,
    usableBattery: 0,
    ratedRange: 0,
    estimatedRange: 0,
    heater: 0,
  };
  for (const point of batteryRows) {
    const key = typeof point.key === 'string' ? point.key : '';
    if (!(key in series)) continue;
    const sensor = key as BatteryKey;
    const value = numberOrNull(point.value);
    const iso = recordedAt(point.date);
    if (value === null || iso === null) continue;
    series[sensor].push({ date: iso, value });
    sampleCounts[sensor] = Number(point.total) || series[sensor].length;
  }
  const coefficient = numberOrNull(energyRow.coefficient);
  return {
    energy: {
      netKwh: net,
      netMethod,
      netScope,
      netUnavailable:
        net !== null
          ? null
          : coefficient !== null && coefficient > 0
            ? 'no-range'
            : 'no-efficiency',
      consumptionKwh100Km:
        net !== null && netScope === 'trip' && distance !== null && distance > 0
          ? (net / distance) * 100
          : null,
      recoveredKwh:
        validIntervals > 0 ? numberOrNull(energyRow.recovered) : null,
      recoveryCoverage:
        duration !== null && duration > 0
          ? Math.min(1, coveredSeconds / duration)
          : null,
      recoveryUnavailable:
        validIntervals > 0
          ? null
          : Number(energyRow.samples)
            ? 'sparse-power'
            : 'no-power',
    },
    battery: { series, sampleCounts },
  };
}
