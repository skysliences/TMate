import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeDemo, type Charge, type Drive } from './data.ts';
import {
  buildWeeklyReport,
  chinaDayKey,
  chinaWeekStartKey,
  formatShortDay,
  isoWeekInfo,
  mergeUniqueById,
} from './weekly-report.ts';
import { formatCarModel, resolveVehicleArt } from './vehicle-art.ts';

void test('weekly date labels keep the calendar day while following locale order', () => {
  assert.equal(formatShortDay('2026-08-31', 'en-US'), '08/31');
  assert.equal(formatShortDay('2026-08-31', 'de-DE'), '31.08.');
  assert.equal(formatShortDay('2026-08-31', 'fr-FR'), '31/08');
  assert.equal(formatShortDay('', 'ja-JP'), '—');
});

function drive(
  id: number,
  date: string,
  distance: number,
  duration: number,
  overrides: Partial<Drive> = {},
): Drive {
  return {
    id,
    date,
    start: '家',
    end: '公司',
    distance,
    duration,
    energy: distance * 0.14,
    speedMax: 85,
    ...overrides,
  };
}

function charge(
  id: number,
  date: string,
  energy: number,
  overrides: Partial<Charge> = {},
): Charge {
  return {
    id,
    date,
    location: '家 · 壁挂式充电桩',
    energy,
    used: energy * 1.1,
    cost: 15,
    startBattery: 30,
    endBattery: 80,
    duration: 240,
    ...overrides,
  };
}

void test('buckets China timezone dates strictly by Monday 00:00 through Sunday 23:59 CST', () => {
  // 2026-12-14 is Monday; 2026-12-13T16:30:00Z is 2026-12-14 00:30 CST (Monday)
  assert.equal(chinaDayKey('2026-12-13T16:30:00Z'), '2026-12-14');
  assert.equal(chinaWeekStartKey('2026-12-13T16:30:00Z'), '2026-12-14');
  // 2026-12-13T15:59:00Z is 2026-12-13 23:59 CST (Sunday of previous week -> Monday 2026-12-07)
  assert.equal(chinaDayKey('2026-12-13T15:59:00Z'), '2026-12-13');
  assert.equal(chinaWeekStartKey('2026-12-13T15:59:00Z'), '2026-12-07');
  assert.deepEqual(isoWeekInfo('2026-12-14'), { year: 2026, week: 51 });
  // Cross-year ISO week boundary: Monday 2025-12-29 belongs to 2026 Week 1 (Thursday is Jan 1)
  assert.deepEqual(isoWeekInfo('2025-12-29'), { year: 2026, week: 1 });
});

void test('computes weekly totals, WoW percentages, daily bars, highlights, destinations, and charges', () => {
  const drives: Drive[] = [
    // Current week (Mon 2026-12-07 .. Sun 2026-12-13)
    drive(1, '2026-12-07T08:15:00+08:00', 20, 30, {
      end: '张江科技园',
      energy: 2.8,
      speedMax: 72,
    }),
    drive(2, '2026-12-07T18:45:00+08:00', 22, 36, {
      end: '家',
      endAddressInfo: { source: 'amap', precision: 'street' },
      energy: 3.3,
      speedMax: 68,
    }),
    drive(3, '2026-12-10T14:20:00+08:00', 110, 95, {
      end: '张江科技园',
      energy: 16.5,
      speedMax: 122,
    }),
    drive(4, '2026-12-12T22:10:00+08:00', 8, 14, {
      end: '未知终点',
      energy: 1.4,
      speedMax: 58,
    }),
    // Previous week (Mon 2026-11-30 .. Sun 2026-12-06)
    drive(10, '2026-12-01T09:00:00+08:00', 80, 100, {
      end: '公司',
      energy: 12.8,
    }),
  ];
  const charges: Charge[] = [
    charge(1, '2026-12-08T23:00:00+08:00', 30, { cost: 18, duration: 240 }),
    charge(2, '2026-12-11T16:00:00+08:00', 24, { cost: null, used: 26, duration: 30 }),
    // Previous week charge must not leak into current week
    charge(3, '2026-12-03T22:00:00+08:00', 40, { cost: 25, duration: 300 }),
  ];

  const report = buildWeeklyReport({
    drives,
    charges,
    anchorDate: '2026-12-13T20:00:00+08:00',
    weekOffset: 0,
    electricityPrice: 0.6,
  });

  assert.equal(report.startKey, '2026-12-07');
  assert.equal(report.endKey, '2026-12-13');
  assert.equal(report.isoYear, 2026);
  assert.equal(report.isoWeek, 50);
  assert.equal(report.isCurrentWeek, true);

  // Totals
  assert.equal(report.current.totalDistance, 160);
  assert.equal(report.current.totalDurationMin, 175);
  assert.equal(report.current.driveCount, 4);
  assert.equal(report.current.activeDays, 3);
  assert.equal(report.current.longestDistanceDrive?.id, 3);
  assert.equal(report.current.longestDurationDrive?.id, 3);
  assert.equal(report.current.fastestDrive?.id, 3);
  assert.equal(report.current.mostEfficientDrive?.id, 1);

  // WoW: 160 vs 80 => +100%; 175 vs 100 => +75%
  assert.equal(Math.round(report.changes.distancePct ?? 0), 100);
  assert.equal(Math.round(report.changes.durationPct ?? 0), 75);
  // Consumption: current = 24 / 160 * 100 = 15.0; previous = 12.8 / 80 * 100 = 16.0 => -6.25%
  assert.ok(Math.abs((report.current.avgConsumption ?? 0) - 15) < 0.01);
  assert.ok(Math.abs((report.changes.consumptionPct ?? 0) - -6.25) < 0.01);

  // 7-day series Mon..Sun
  assert.equal(report.dailySeries.length, 7);
  assert.equal(report.dailySeries[0].dayKey, '2026-12-07');
  assert.equal(report.dailySeries[0].distance, 42);
  assert.equal(report.dailySeries[0].driveCount, 2);
  assert.equal(report.dailySeries[3].dayKey, '2026-12-10');
  assert.equal(report.dailySeries[3].isPeak, true);
  assert.equal(report.maxDailyDistance, 110);

  // Top destinations exclude '未知终点'
  assert.deepEqual(
    report.topDestinations.map((d) => [d.name, d.count]),
    [
      ['张江科技园', 2],
      ['家', 1],
    ],
  );
  assert.deepEqual(report.topDestinations[1].addressInfo, {
    source: 'amap',
    precision: 'street',
  });

  // Time buckets sum to total drives
  const bucketTotal = report.timeBuckets.reduce((s, b) => s + b.driveCount, 0);
  assert.equal(bucketTotal, 4);
  assert.equal(report.timeBuckets.find((b) => b.id === 'early')?.driveCount, 1);
  assert.equal(report.timeBuckets.find((b) => b.id === 'afternoon')?.driveCount, 1);
  assert.equal(report.timeBuckets.find((b) => b.id === 'evening')?.driveCount, 2);

  // Charges: 1 AC recorded (18) + 1 DC estimated (26 * 0.6 = 15.6) => 33.6
  assert.equal(report.charges.count, 2);
  assert.equal(report.charges.acCount, 1);
  assert.equal(report.charges.dcCount, 1);
  assert.equal(report.charges.estimatedCount, 1);
  assert.ok(report.charges.cost !== null && Math.abs(report.charges.cost - 33.6) < 0.01);
});

void test('weekly charges distinguish known zero cost from all or some missing costs', () => {
  const date = '2026-12-08T10:00:00+08:00';
  const recordedFree = charge(1, date, 12, { cost: 0 });
  const unknown = charge(2, date, 12, { cost: null });
  const summarizeCharges = (charges: Charge[], electricityPrice: number | null = null) => {
    const summary = buildWeeklyReport({
      drives: [],
      charges,
      anchorDate: date,
      electricityPrice,
    }).charges;
    return [summary.cost, summary.missingCostCount, summary.estimatedCount];
  };

  assert.deepEqual(summarizeCharges([recordedFree]), [0, 0, 0]);
  assert.deepEqual(summarizeCharges([unknown], 0), [0, 0, 1]);
  assert.deepEqual(summarizeCharges([unknown]), [null, 1, 0]);
  assert.deepEqual(summarizeCharges([recordedFree, unknown]), [0, 1, 0]);
});

void test('handles empty week and zero previous week without NaN/Infinity and reports latestActiveWeekOffset', () => {
  const drives = [drive(1, '2026-12-02T10:00:00+08:00', 45, 50)];
  const report = buildWeeklyReport({
    drives,
    charges: [],
    anchorDate: '2026-12-14T08:00:00+08:00',
    weekOffset: 0,
  });

  assert.equal(report.current.driveCount, 0);
  assert.equal(report.current.totalDistance, 0);
  assert.equal(report.changes.distancePct, null);
  assert.equal(report.changes.durationPct, null);
  assert.equal(report.changes.consumptionPct, null);
  assert.equal(report.latestActiveWeekOffset, -2);

  // Navigating directly to latestActiveWeekOffset (-2) shows that drive with null WoW
  const activeWeek = buildWeeklyReport({
    drives,
    charges: [],
    anchorDate: '2026-12-14T08:00:00+08:00',
    weekOffset: report.latestActiveWeekOffset ?? 0,
  });
  assert.equal(activeWeek.current.driveCount, 1);
  assert.equal(activeWeek.current.totalDistance, 45);
  assert.equal(activeWeek.changes.distancePct, null);
});

void test('demo dataset produces rich populated current and previous weeks with unique merges', () => {
  const demo = makeDemo(1);
  const report = buildWeeklyReport({
    drives: mergeUniqueById(demo.drives, demo.drives.slice(0, 10)),
    charges: demo.charges,
    anchorDate: demo.asOf,
    weekOffset: 0,
  });

  assert.equal(report.dailySeries.length, 7);
  assert.ok(report.current.driveCount > 0, 'Demo current week should have drives');
  assert.ok(report.current.totalDistance > 0, 'Demo current week should have distance');
  assert.ok(report.previous.totalDistance > 0, 'Demo previous week should have distance');
  assert.ok(report.changes.distancePct !== null, 'Demo should compute WoW distance delta');
});

void test('maps Tesla model identifiers to matching studio vehicle renders and formatted titles', () => {
  assert.equal(resolveVehicleArt('3').src, '/vehicles/model-3.webp');
  assert.equal(resolveVehicleArt('Model 3').src, '/vehicles/model-3.webp');
  assert.equal(resolveVehicleArt('Y').src, '/vehicles/model-y.webp');
  assert.equal(resolveVehicleArt('Model Y').src, '/vehicles/model-y.webp');
  assert.equal(resolveVehicleArt('S').src, '/vehicles/model-s.webp');
  assert.equal(resolveVehicleArt('Model S Plaid').src, '/vehicles/model-s.webp');
  assert.equal(resolveVehicleArt('X').src, '/vehicles/model-x.webp');
  assert.equal(resolveVehicleArt('Model X').src, '/vehicles/model-x.webp');
  assert.equal(resolveVehicleArt('').src, '/vehicles/model-3.webp');

  assert.equal(formatCarModel('3'), 'Model 3');
  assert.equal(formatCarModel('Model Y'), 'Model Y');
  assert.equal(formatCarModel('Y'), 'Model Y');
});
