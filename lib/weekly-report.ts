import type { Charge, Drive } from './data.ts';
import { chargeCost } from './electricity.ts';

const CHINA_OFFSET_MS = 8 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

const UNKNOWN_PLACE_LABELS = new Set([
  '',
  '-',
  '—',
  '未知',
  '未知起点',
  '未知终点',
  '未知地点',
  'Unknown',
  'Unknown start',
  'Unknown end',
  'Unknown location',
]);

export type DailyMileagePoint = {
  dayKey: string;
  weekdayIndex: number; // 0 = Monday .. 6 = Sunday
  distance: number;
  durationMin: number;
  driveCount: number;
  energyKwh: number;
  isPeak: boolean;
  drives: Drive[];
};

export type TimeOfDayBucketId =
  | 'early'
  | 'morning'
  | 'afternoon'
  | 'evening'
  | 'night';

export type TimeOfDayBucket = {
  id: TimeOfDayBucketId;
  label: string;
  startHour: number;
  endHour: number;
  driveCount: number;
  distance: number;
  sharePct: number;
};

export type TopDestination = {
  name: string;
  addressInfo?: Drive['endAddressInfo'];
  count: number;
  distance: number;
};

export type WeeklyChargeSummary = {
  count: number;
  energyAdded: number;
  gridUsed: number;
  cost: number | null;
  estimatedCount: number;
  missingCostCount: number;
  dcCount: number;
  acCount: number;
};

export type WeeklyTotals = {
  totalDistance: number;
  totalDurationMin: number;
  totalEnergyKwh: number;
  avgConsumption: number | null;
  consumptionDriveCount: number;
  driveCount: number;
  activeDays: number;
  avgDistancePerDrive: number | null;
  avgSpeedKmh: number | null;
  longestDistanceDrive: Drive | null;
  longestDurationDrive: Drive | null;
  fastestDrive: Drive | null;
  mostEfficientDrive: Drive | null;
};

export type WeeklyReport = {
  weekOffset: number;
  startKey: string;
  endKey: string;
  isoYear: number;
  isoWeek: number;
  isCurrentWeek: boolean;
  current: WeeklyTotals;
  previous: WeeklyTotals;
  changes: {
    distancePct: number | null;
    durationPct: number | null;
    consumptionPct: number | null;
    driveCountDiff: number;
  };
  dailySeries: DailyMileagePoint[];
  timeBuckets: TimeOfDayBucket[];
  topDestinations: TopDestination[];
  charges: WeeklyChargeSummary;
  drives: Drive[];
  maxDailyDistance: number;
  minWeekOffset: number;
  latestActiveWeekOffset: number | null;
};

function pad2(n: number) {
  return String(n).padStart(2, '0');
}

function toTimestamp(value: string | Date | number): number {
  if (typeof value === 'number') return value;
  if (value instanceof Date) return value.getTime();
  return Date.parse(value);
}

/**
 * Extract Asia/Shanghai (UTC+8, no DST) calendar components deterministically
 * regardless of the device or runtime timezone.
 */
export function chinaDateParts(value: string | Date | number) {
  const ms = toTimestamp(value);
  const shifted = new Date((Number.isFinite(ms) ? ms : Date.now()) + CHINA_OFFSET_MS);
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth() + 1,
    day: shifted.getUTCDate(),
    dayOfWeek: shifted.getUTCDay(), // 0 = Sun, 1 = Mon .. 6 = Sat
    hour: shifted.getUTCHours(),
  };
}

export function chinaDayKey(value: string | Date | number): string {
  const { year, month, day } = chinaDateParts(value);
  return `${year}-${pad2(month)}-${pad2(day)}`;
}

function parseDayKeyUtc(dayKey: string): number {
  const [y, m, d] = dayKey.split('-').map(Number);
  return Date.UTC(y, (m || 1) - 1, d || 1);
}

export function addDaysToKey(dayKey: string, deltaDays: number): string {
  const utc = new Date(parseDayKeyUtc(dayKey) + deltaDays * DAY_MS);
  return `${utc.getUTCFullYear()}-${pad2(utc.getUTCMonth() + 1)}-${pad2(utc.getUTCDate())}`;
}

/**
 * Monday ('YYYY-MM-DD') of the Asia/Shanghai calendar week containing `value`.
 */
export function chinaWeekStartKey(value: string | Date | number): string {
  const parts = chinaDateParts(value);
  const mondayOffset = (parts.dayOfWeek + 6) % 7;
  const key = `${parts.year}-${pad2(parts.month)}-${pad2(parts.day)}`;
  return addDaysToKey(key, -mondayOffset);
}

/**
 * ISO-8601 week year and week number for a Monday `YYYY-MM-DD` key.
 */
export function isoWeekInfo(mondayKey: string): { year: number; week: number } {
  const thursdayMs = parseDayKeyUtc(mondayKey) + 3 * DAY_MS;
  const thursday = new Date(thursdayMs);
  const isoYear = thursday.getUTCFullYear();
  const jan4 = new Date(Date.UTC(isoYear, 0, 4));
  const jan4MondayOffset = (jan4.getUTCDay() + 6) % 7;
  const week1MondayMs = jan4.getTime() - jan4MondayOffset * DAY_MS;
  const week = Math.floor((parseDayKeyUtc(mondayKey) - week1MondayMs) / (7 * DAY_MS)) + 1;
  return { year: isoYear, week };
}

export function weekDiffFromMonday(targetMondayKey: string, anchorMondayKey: string): number {
  return Math.round(
    (parseDayKeyUtc(targetMondayKey) - parseDayKeyUtc(anchorMondayKey)) /
      (7 * DAY_MS),
  );
}

export function formatShortDay(dayKey: string, locale = 'zh-CN'): string {
  const date = new Date(`${dayKey}T00:00:00Z`);
  if (!Number.isFinite(date.getTime())) return '—';
  return date.toLocaleDateString(locale, {
    month: '2-digit',
    day: '2-digit',
    timeZone: 'UTC',
  });
}

export function mergeUniqueById<T extends { id: number }>(
  primary: T[],
  secondary: T[],
): T[] {
  const seen = new Set<number>();
  const merged: T[] = [];
  for (const item of primary) {
    if (seen.has(item.id)) continue;
    seen.add(item.id);
    merged.push(item);
  }
  for (const item of secondary) {
    if (seen.has(item.id)) continue;
    seen.add(item.id);
    merged.push(item);
  }
  return merged;
}

function pctChange(current: number | null, previous: number | null): number | null {
  if (
    current == null ||
    previous == null ||
    !Number.isFinite(current) ||
    !Number.isFinite(previous) ||
    previous <= 0
  ) {
    return null;
  }
  return ((current - previous) / previous) * 100;
}

function computeWeeklyTotals(drives: Drive[]): WeeklyTotals {
  let totalDistance = 0;
  let totalDurationMin = 0;
  let totalEnergyKwh = 0;
  let validEnergyDistance = 0;
  let consumptionDriveCount = 0;
  const activeDaySet = new Set<string>();

  let longestDistanceDrive: Drive | null = null;
  let longestDurationDrive: Drive | null = null;
  let fastestDrive: Drive | null = null;
  let mostEfficientDrive: Drive | null = null;
  let bestEfficiency = Number.POSITIVE_INFINITY;

  for (const d of drives) {
    const dist = Number.isFinite(d.distance) && d.distance > 0 ? d.distance : 0;
    const dur = Number.isFinite(d.duration) && d.duration > 0 ? d.duration : 0;
    totalDistance += dist;
    totalDurationMin += dur;
    activeDaySet.add(chinaDayKey(d.date));

    if (d.energy != null && Number.isFinite(d.energy) && d.energy > 0 && dist > 0) {
      totalEnergyKwh += d.energy;
      validEnergyDistance += dist;
      consumptionDriveCount += 1;

      if (dist >= 3) {
        const eff = (d.energy / dist) * 100;
        if (eff < bestEfficiency) {
          bestEfficiency = eff;
          mostEfficientDrive = d;
        }
      }
    }

    if (
      dist > 0 &&
      (!longestDistanceDrive || dist > longestDistanceDrive.distance)
    ) {
      longestDistanceDrive = d;
    }

    if (
      dur > 0 &&
      (!longestDurationDrive || dur > longestDurationDrive.duration)
    ) {
      longestDurationDrive = d;
    }

    if (
      d.speedMax != null &&
      Number.isFinite(d.speedMax) &&
      d.speedMax > 0 &&
      (!fastestDrive || d.speedMax > (fastestDrive.speedMax ?? 0))
    ) {
      fastestDrive = d;
    }
  }

  const avgConsumption =
    validEnergyDistance > 0 && totalEnergyKwh > 0
      ? (totalEnergyKwh / validEnergyDistance) * 100
      : null;

  const avgDistancePerDrive =
    drives.length > 0 ? totalDistance / drives.length : null;

  const avgSpeedKmh =
    totalDurationMin > 0 && totalDistance > 0
      ? totalDistance / (totalDurationMin / 60)
      : null;

  return {
    totalDistance,
    totalDurationMin,
    totalEnergyKwh,
    avgConsumption,
    consumptionDriveCount,
    driveCount: drives.length,
    activeDays: activeDaySet.size,
    avgDistancePerDrive,
    avgSpeedKmh,
    longestDistanceDrive,
    longestDurationDrive,
    fastestDrive,
    mostEfficientDrive,
  };
}

function classifyTimeBucket(hour: number): TimeOfDayBucketId {
  if (hour >= 5 && hour < 9) return 'early';
  if (hour >= 9 && hour < 12) return 'morning';
  if (hour >= 12 && hour < 18) return 'afternoon';
  if (hour >= 18 && hour < 24) return 'evening';
  return 'night';
}

const TIME_BUCKET_META: {
  id: TimeOfDayBucketId;
  label: string;
  startHour: number;
  endHour: number;
}[] = [
  { id: 'early', label: '清晨', startHour: 5, endHour: 9 },
  { id: 'morning', label: '上午', startHour: 9, endHour: 12 },
  { id: 'afternoon', label: '下午', startHour: 12, endHour: 18 },
  { id: 'evening', label: '晚间', startHour: 18, endHour: 24 },
  { id: 'night', label: '深夜', startHour: 0, endHour: 5 },
];

function computeTimeBuckets(drives: Drive[]): TimeOfDayBucket[] {
  const counts = new Map<TimeOfDayBucketId, { count: number; distance: number }>();
  for (const meta of TIME_BUCKET_META) {
    counts.set(meta.id, { count: 0, distance: 0 });
  }
  for (const d of drives) {
    const { hour } = chinaDateParts(d.date);
    const id = classifyTimeBucket(hour);
    const entry = counts.get(id)!;
    entry.count += 1;
    entry.distance += Number.isFinite(d.distance) && d.distance > 0 ? d.distance : 0;
  }
  const total = drives.length;
  return TIME_BUCKET_META.map((meta) => {
    const entry = counts.get(meta.id)!;
    return {
      ...meta,
      driveCount: entry.count,
      distance: entry.distance,
      sharePct: total > 0 ? Math.round((entry.count / total) * 100) : 0,
    };
  });
}

function computeTopDestinations(drives: Drive[]): TopDestination[] {
  const map = new Map<string, Omit<TopDestination, 'name'>>();
  for (const d of drives) {
    const raw = (d.end ?? '').trim();
    if (!raw || UNKNOWN_PLACE_LABELS.has(raw)) continue;
    const prev = map.get(raw) ?? {
      count: 0,
      distance: 0,
      ...(d.endAddressInfo && { addressInfo: d.endAddressInfo }),
    };
    prev.count += 1;
    prev.distance += Number.isFinite(d.distance) && d.distance > 0 ? d.distance : 0;
    map.set(raw, prev);
  }
  return [...map.entries()]
    .map(([name, stats]) => ({ name, ...stats }))
    .sort((a, b) => b.count - a.count || b.distance - a.distance)
    .slice(0, 3);
}

function computeWeeklyCharges(
  charges: Charge[],
  electricityPrice: number | null,
): WeeklyChargeSummary {
  let energyAdded = 0;
  let gridUsed = 0;
  let cost: number | null = null;
  let estimatedCount = 0;
  let missingCostCount = 0;
  let dcCount = 0;
  let acCount = 0;

  for (const c of charges) {
    const energy = Number.isFinite(c.energy) && c.energy > 0 ? c.energy : 0;
    energyAdded += energy;
    if (c.used != null && Number.isFinite(c.used) && c.used > 0) {
      gridUsed += c.used;
    }
    const avgKw = c.duration > 0 && energy > 0 ? energy / (c.duration / 60) : 0;
    if (avgKw >= 22) dcCount += 1;
    else acCount += 1;

    const resolved = chargeCost(c, electricityPrice);
    if (resolved.value != null) {
      cost = (cost ?? 0) + resolved.value;
      if (resolved.estimated) estimatedCount += 1;
    } else {
      missingCostCount += 1;
    }
  }

  return {
    count: charges.length,
    energyAdded,
    gridUsed,
    cost,
    estimatedCount,
    missingCostCount,
    dcCount,
    acCount,
  };
}

export function buildWeeklyReport({
  drives,
  charges,
  anchorDate,
  weekOffset = 0,
  electricityPrice = null,
}: {
  drives: Drive[];
  charges: Charge[];
  anchorDate: string | Date | number;
  weekOffset?: number;
  electricityPrice?: number | null;
}): WeeklyReport {
  const anchorMonday = chinaWeekStartKey(anchorDate);

  // Determine earliest available week offset (at least -12, bounded at -26)
  let earliestOffset = -12;
  let latestActiveWeekOffset: number | null = null;
  for (const d of drives) {
    const offset = weekDiffFromMonday(chinaWeekStartKey(d.date), anchorMonday);
    if (offset < earliestOffset) earliestOffset = offset;
    if (offset <= 0 && (latestActiveWeekOffset === null || offset > latestActiveWeekOffset)) {
      latestActiveWeekOffset = offset;
    }
  }
  const minWeekOffset = Math.max(-26, earliestOffset);
  const clampedOffset = Math.min(0, Math.max(minWeekOffset, Math.trunc(weekOffset)));

  const startKey = addDaysToKey(anchorMonday, clampedOffset * 7);
  const endKey = addDaysToKey(startKey, 6);
  const prevStartKey = addDaysToKey(startKey, -7);
  const prevEndKey = addDaysToKey(startKey, -1);

  const currentDrives: Drive[] = [];
  const previousDrives: Drive[] = [];
  for (const d of drives) {
    const key = chinaDayKey(d.date);
    if (key >= startKey && key <= endKey) {
      currentDrives.push(d);
    } else if (key >= prevStartKey && key <= prevEndKey) {
      previousDrives.push(d);
    }
  }

  // Sort current week drives newest first
  currentDrives.sort((a, b) => Date.parse(b.date) - Date.parse(a.date));

  const currentCharges = charges.filter((c) => {
    const key = chinaDayKey(c.date);
    return key >= startKey && key <= endKey;
  });

  const current = computeWeeklyTotals(currentDrives);
  const previous = computeWeeklyTotals(previousDrives);

  // Build 7-day Monday..Sunday series
  const dayBuckets = new Map<string, DailyMileagePoint>();
  for (let i = 0; i < 7; i++) {
    const dayKey = addDaysToKey(startKey, i);
    dayBuckets.set(dayKey, {
      dayKey,
      weekdayIndex: i,
      distance: 0,
      durationMin: 0,
      driveCount: 0,
      energyKwh: 0,
      isPeak: false,
      drives: [],
    });
  }

  for (const d of currentDrives) {
    const key = chinaDayKey(d.date);
    const slot = dayBuckets.get(key);
    if (!slot) continue;
    slot.distance += Number.isFinite(d.distance) && d.distance > 0 ? d.distance : 0;
    slot.durationMin += Number.isFinite(d.duration) && d.duration > 0 ? d.duration : 0;
    slot.driveCount += 1;
    if (d.energy != null && Number.isFinite(d.energy) && d.energy > 0) {
      slot.energyKwh += d.energy;
    }
    slot.drives.push(d);
  }

  const dailySeries = [...dayBuckets.values()];
  let maxDailyDistance = 0;
  for (const day of dailySeries) {
    if (day.distance > maxDailyDistance) maxDailyDistance = day.distance;
  }
  if (maxDailyDistance > 0) {
    const peakDay = dailySeries.find((day) => day.distance === maxDailyDistance);
    if (peakDay) peakDay.isPeak = true;
  }

  const { year: isoYear, week: isoWeek } = isoWeekInfo(startKey);

  return {
    weekOffset: clampedOffset,
    startKey,
    endKey,
    isoYear,
    isoWeek,
    isCurrentWeek: clampedOffset === 0,
    current,
    previous,
    changes: {
      distancePct: pctChange(current.totalDistance, previous.totalDistance),
      durationPct: pctChange(current.totalDurationMin, previous.totalDurationMin),
      consumptionPct: pctChange(current.avgConsumption, previous.avgConsumption),
      driveCountDiff: current.driveCount - previous.driveCount,
    },
    dailySeries,
    timeBuckets: computeTimeBuckets(currentDrives),
    topDestinations: computeTopDestinations(currentDrives),
    charges: computeWeeklyCharges(currentCharges, electricityPrice),
    drives: currentDrives,
    maxDailyDistance,
    minWeekOffset,
    latestActiveWeekOffset,
  };
}
