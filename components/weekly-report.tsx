'use client';
import { harmony } from '@/lib/harmony-distribution';
import { useMemo, useState, type CSSProperties } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  Clock,
  Flame,
  Gauge,
  Leaf,
  MapPin,
  Route,
  Sparkles,
  Zap,
} from 'lucide-react';
import { api, type Connection } from '@/lib/api';
import type { Charge, Dashboard, Drive } from '@/lib/data';
import { useI18n, useLocaleFormat } from '@/lib/i18n';
import { formatPlaceName } from '@/lib/map-i18n';
import { formatCurrency, formatPercent } from '@/lib/locale-number';
import { formatCarModel, resolveVehicleArt } from '@/lib/vehicle-art';
import {
  buildWeeklyReport,
  formatShortDay,
  mergeUniqueById,
  type DailyMileagePoint,
} from '@/lib/weekly-report';

const WEEKDAY_KEYS = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'];

type PaginatedRecords<T> = {
  items: T[];
  hasMore: boolean;
  nextOffset: number;
};

async function fetchPaginatedHistory<T>(
  connection: Connection,
  carId: number,
  kind: 'drives' | 'charges',
  maxPages: number,
  signal?: AbortSignal,
): Promise<T[]> {
  const all: T[] = [];
  let offset = 0;
  for (let page = 0; page < maxPages; page++) {
    const res = await api<PaginatedRecords<T>>(
      connection,
      `/cars/${carId}/${kind}?days=90&offset=${offset}&limit=100`,
      signal,
    );
    if (!Array.isArray(res.items) || res.items.length === 0) break;
    all.push(...res.items);
    if (!res.hasMore || res.nextOffset <= offset) break;
    offset = res.nextOffset;
  }
  return all;
}

function niceScaleCeiling(maxValue: number): number {
  if (!Number.isFinite(maxValue) || maxValue <= 0) return 40;
  const magnitude = 10 ** Math.floor(Math.log10(maxValue));
  const normalized = maxValue / magnitude;
  let step: number;
  if (normalized <= 1.2) step = 1.2;
  else if (normalized <= 1.5) step = 1.5;
  else if (normalized <= 2) step = 2;
  else if (normalized <= 3) step = 3;
  else if (normalized <= 4) step = 4;
  else if (normalized <= 6) step = 6;
  else if (normalized <= 8) step = 8;
  else step = 10;
  const raw = step * magnitude;
  if (raw <= 15) return Math.ceil(raw / 3) * 3;
  if (raw <= 60) return Math.ceil(raw / 15) * 15;
  return Math.ceil(raw / 30) * 30;
}

function formatDurationDisplay(
  minutes: number,
  fmt: (n: number | null | undefined, digits?: number) => string,
  minuteUnit: string,
): { value: string; unit: string } {
  if (!Number.isFinite(minutes) || minutes <= 0) {
    return { value: '0', unit: 'h' };
  }
  if (minutes >= 60) {
    return { value: fmt(minutes / 60, 1), unit: 'h' };
  }
  return { value: fmt(Math.round(minutes), 0), unit: minuteUnit };
}

function VehicleStudioPhoto({ model }: { model: string }) {
  const art = resolveVehicleArt(model);
  return (
    /* oxlint-disable-next-line next/no-img-element -- Pre-optimized static WebP bundled for Capacitor native and web builds without a Next image optimizer. */
    <img
      className="weekly-car-photo"
      src={harmony ? '.' + art.src : art.src}
      alt={art.label}
      width={720}
      height={410}
      decoding="async"
      draggable={false}
    />
  );
}

function DeltaPill({
  pct,
  emptyLabel,
  invertGood = false,
}: {
  pct: number | null;
  emptyLabel: string;
  invertGood?: boolean;
}) {
  const { t, formatLocale } = useI18n();

  if (pct === null) {
    return <span className="weekly-delta-pill is-neutral">{emptyLabel}</span>;
  }
  if (Math.abs(pct) < 0.05) {
    return <span className="weekly-delta-pill is-neutral">{t('与上周持平')}</span>;
  }
  const positive = pct > 0;
  const formatted = formatPercent(pct, formatLocale, 1, 'always');
  const tone = invertGood
    ? positive
      ? 'is-warn'
      : 'is-good'
    : positive
      ? 'is-up'
      : 'is-down';

  return (
    <span className={`weekly-delta-pill ${tone}`}>
      {t('相较上周 {0}', formatted)}
    </span>
  );
}

export function WeeklyReportView({
  data,
  connection,
  currency,
  electricityPrice,
  onDrive,
}: {
  data: Dashboard;
  connection: Connection | null;
  currency: string;
  electricityPrice: number | null;
  onDrive: (drive: Drive) => void;
}) {
  const { language, formatLocale, t } = useI18n();
  const { fmt, dateLabel, countLabel } = useLocaleFormat();
  const shortDay = (dayKey: string) => formatShortDay(dayKey, formatLocale);
  const clock = new Intl.DateTimeFormat(formatLocale, {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'UTC',
  });
  const hourLabel = (hour: number) => clock.format(Date.UTC(2000, 0, 1, hour));
  const [weekOffset, setWeekOffset] = useState(0);
  const [selectedDayKey, setSelectedDayKey] = useState<string | null>(null);
  const demo = data.status.locationSource === 'demo';
  const translateDemo = demo ? t : undefined;

  // Hydrate full 90-day drive & charge history on demand so weekly comparisons
  // and browsing past ~12 weeks are complete even when dashboard period is 7 days.
  const historyQuery = useQuery({
    queryKey: ['weekly-report', connection?.base, connection?.session, data.car.id],
    enabled: Boolean(connection),
    queryFn: async ({ signal }) => {
      if (!connection) return { drives: [] as Drive[], charges: [] as Charge[] };
      const [drives, charges] = await Promise.all([
        fetchPaginatedHistory<Drive>(connection, data.car.id, 'drives', 6, signal),
        fetchPaginatedHistory<Charge>(connection, data.car.id, 'charges', 3, signal),
      ]);
      return { drives, charges };
    },
    staleTime: 60_000,
    retry: false,
  });

  const allDrives = useMemo(
    () =>
      connection && historyQuery.data
        ? mergeUniqueById(historyQuery.data.drives, data.drives)
        : data.drives,
    [connection, historyQuery.data, data.drives],
  );

  const allCharges = useMemo(
    () =>
      connection && historyQuery.data
        ? mergeUniqueById(historyQuery.data.charges, data.charges)
        : data.charges,
    [connection, historyQuery.data, data.charges],
  );

  const anchorDate = connection ? data.asOf || new Date().toISOString() : data.asOf;

  const report = useMemo(
    () =>
      buildWeeklyReport({
        drives: allDrives,
        charges: allCharges,
        anchorDate,
        weekOffset,
        electricityPrice,
      }),
    [allDrives, allCharges, anchorDate, weekOffset, electricityPrice],
  );

  // Pick selected day: explicit user selection if still inside this week, else peak active day
  const activeDay: DailyMileagePoint | null = useMemo(() => {
    if (selectedDayKey) {
      const match = report.dailySeries.find((d) => d.dayKey === selectedDayKey);
      if (match) return match;
    }
    return (
      report.dailySeries.find((d) => d.isPeak) ??
      [...report.dailySeries].reverse().find((d) => d.driveCount > 0) ??
      null
    );
  }, [report.dailySeries, selectedDayKey]);

  const ceiling = useMemo(
    () => niceScaleCeiling(report.maxDailyDistance),
    [report.maxDailyDistance],
  );
  const yTicks = useMemo(
    () => [ceiling, Math.round((ceiling * 2) / 3), Math.round(ceiling / 3), 0],
    [ceiling],
  );

  const durationHero = formatDurationDisplay(
    report.current.totalDurationMin,
    fmt,
    t('分钟'),
  );
  const longestDuration = formatDurationDisplay(
    report.current.longestDurationDrive?.duration ?? 0,
    fmt,
    t('分钟'),
  );

  const canGoPrev = report.weekOffset > report.minWeekOffset;
  const canGoNext = report.weekOffset < 0;

  const shiftWeek = (nextOffset: number) => {
    setSelectedDayKey(null);
    setWeekOffset(nextOffset);
  };

  const hasDrives = report.current.driveCount > 0;
  const totals = report.current;
  const highlights: {
    id: string;
    label: string;
    value: string;
    unit: string;
    drive: Drive;
    icon: typeof Route;
    accent: 'amber' | 'blue' | 'violet' | 'green';
  }[] = [];

  if (totals.longestDistanceDrive) {
    highlights.push({
      id: 'distance',
      label: t('单次最远行程'),
      value: fmt(totals.longestDistanceDrive.distance, 1),
      unit: 'km',
      drive: totals.longestDistanceDrive,
      icon: Route,
      accent: 'amber',
    });
  }
  if (
    totals.longestDurationDrive &&
    totals.longestDurationDrive.id !== totals.longestDistanceDrive?.id
  ) {
    const dur = formatDurationDisplay(
      totals.longestDurationDrive.duration,
      fmt,
      t('分钟'),
    );
    highlights.push({
      id: 'duration',
      label: t('单次最长时长'),
      value: dur.value,
      unit: dur.unit,
      drive: totals.longestDurationDrive,
      icon: Clock,
      accent: 'blue',
    });
  }
  if (totals.fastestDrive?.speedMax != null) {
    highlights.push({
      id: 'speed',
      label: t('最高车速记录'),
      value: fmt(totals.fastestDrive.speedMax, 0),
      unit: 'km/h',
      drive: totals.fastestDrive,
      icon: Gauge,
      accent: 'violet',
    });
  }
  if (
    totals.mostEfficientDrive &&
    totals.mostEfficientDrive.energy != null &&
    totals.mostEfficientDrive.distance > 0
  ) {
    const eff =
      (totals.mostEfficientDrive.energy / totals.mostEfficientDrive.distance) *
      100;
    highlights.push({
      id: 'efficiency',
      label: t('最省电行程'),
      value: fmt(eff, 1),
      unit: 'kWh/100km',
      drive: totals.mostEfficientDrive,
      icon: Leaf,
      accent: 'green',
    });
  }

  const activeDayTopDrive = useMemo(() => {
    if (!activeDay || activeDay.drives.length === 0) return null;
    return activeDay.drives.reduce((best, item) =>
      item.distance > best.distance ? item : best,
    );
  }, [activeDay]);

  return (
    <div className="weekly-report-shell">
      {/* Left column on wide/foldable screens: Week selector + Editorial Hero + Charging */}
      <div className="weekly-report-primary">
        <div className="weekly-switcher-bar">
          <div className="weekly-switcher-pill">
            <button
              type="button"
              className="weekly-nav-btn"
              disabled={!canGoPrev}
              onClick={() => shiftWeek(report.weekOffset - 1)}
              aria-label={t('上一周')}
            >
              <ChevronLeft size={16} />
            </button>
            <span className="weekly-range-label">
              <Calendar size={14} />
              <span>
                {shortDay(report.startKey)} – {shortDay(report.endKey)}
              </span>
              {report.isCurrentWeek && (
                <em className="weekly-current-chip">{t('本周')}</em>
              )}
            </span>
            <button
              type="button"
              className="weekly-nav-btn"
              disabled={!canGoNext}
              onClick={() => shiftWeek(report.weekOffset + 1)}
              aria-label={t('下一周')}
            >
              <ChevronRight size={16} />
            </button>
          </div>
          <div className="weekly-switcher-right">
            {historyQuery.isFetching && (
              <span className="weekly-sync-note">{t('同步历史中…')}</span>
            )}
            {!report.isCurrentWeek && (
              <button
                type="button"
                className="weekly-today-btn"
                onClick={() => shiftWeek(0)}
              >
                {t('回到本周')}
              </button>
            )}
          </div>
        </div>

        {/* Editorial Studio Hero */}
        <section
          className="weekly-hero"
          aria-label={t('{0}年 第{1}周 用车报告', report.isoYear, report.isoWeek)}
        >
          <div className="weekly-hero-header">
            <h2 className="weekly-hero-title">
              {t('{0}年 第{1}周 用车报告', report.isoYear, report.isoWeek)}
            </h2>
            <span className="weekly-hero-car-tag">
              {demo ? t(data.car.name) : data.car.name}
              {data.car.model ? ` · ${formatCarModel(data.car.model)}` : ''}
            </span>
          </div>

          <div className="weekly-hero-body">
            <div className="weekly-hero-metrics">
              {/* 1. Total Mileage */}
              <div className="weekly-hero-stat">
                <div className="weekly-hero-value">
                  <strong>{fmt(report.current.totalDistance, report.current.totalDistance >= 1000 ? 0 : 1)}</strong>
                  <span>km</span>
                </div>
                <p className="weekly-hero-caption">{t('行驶里程')}</p>
                <DeltaPill
                  pct={report.changes.distancePct}
                  emptyLabel={t('上周无行程')}
                />
              </div>

              {/* 2. Driving Duration */}
              <div className="weekly-hero-stat">
                <div className="weekly-hero-value">
                  <strong>{durationHero.value}</strong>
                  <span>{durationHero.unit}</span>
                </div>
                <p className="weekly-hero-caption">{t('用车时长')}</p>
                <DeltaPill
                  pct={report.changes.durationPct}
                  emptyLabel={t('上周无行程')}
                />
              </div>

              {/* 3. Average Consumption (or Active Days fallback) */}
              <div className="weekly-hero-stat is-compact">
                {report.current.avgConsumption !== null ? (
                  <>
                    <div className="weekly-hero-value">
                      <strong>{fmt(report.current.avgConsumption, 1)}</strong>
                      <span>kWh/100km</span>
                    </div>
                    <p className="weekly-hero-caption">{t('平均能耗')}</p>
                    <DeltaPill
                      pct={report.changes.consumptionPct}
                      emptyLabel={t('上周无能耗')}
                      invertGood
                    />
                  </>
                ) : (
                  <>
                    <div className="weekly-hero-value">
                      <strong>{report.current.activeDays}</strong>
                      <span>/ 7 {t('天')}</span>
                    </div>
                    <p className="weekly-hero-caption">{t('活跃出行天数')}</p>
                  </>
                )}
              </div>
            </div>

            <div className="weekly-hero-visual">
              <VehicleStudioPhoto model={data.car.model} />
            </div>
          </div>
        </section>

        {/* Weekly Charging Recap Card */}
        <section className="weekly-card panel weekly-charge-card">
          <div className="weekly-card-head">
            <h3>
              <Zap size={16} />
              {t('本周充电小计')}
            </h3>
            <span className="weekly-card-badge">
              {report.charges.count > 0
                ? countLabel('charges', report.charges.count)
                : t('本周未充电')}
            </span>
          </div>
          {report.charges.count > 0 ? (
            <div className="weekly-charge-grid">
              <div className="weekly-charge-cell">
                <small>{t('累计充入')}</small>
                <strong>
                  +{fmt(report.charges.energyAdded, 1)}
                  <span>kWh</span>
                </strong>
              </div>
              <div className="weekly-charge-cell">
                <small>{t('充电费用')}</small>
                <strong>
                  {report.charges.cost === null
                    ? t('未记录')
                    : formatCurrency(
                        report.charges.cost,
                        currency,
                        formatLocale,
                      )}
                </strong>
                {report.charges.estimatedCount > 0 && (
                  <small>
                    {t('含 {0} 次估算', fmt(report.charges.estimatedCount, 0))}
                  </small>
                )}
                {report.charges.cost !== null &&
                  report.charges.missingCostCount > 0 && (
                    <small>
                      {t('{0} 次缺失', fmt(report.charges.missingCostCount, 0))}
                    </small>
                  )}
              </div>
              <div className="weekly-charge-cell">
                <small>{t('快充 / 慢充')}</small>
                <strong>
                  {fmt(report.charges.dcCount, 0)} / {fmt(report.charges.acCount, 0)}
                </strong>
              </div>
            </div>
          ) : (
            <p className="weekly-muted-note">
              {t('本周暂无充电记录，切换其他周次可回顾历史补能情况。')}
            </p>
          )}
        </section>
      </div>

      {/* Right column on wide/foldable screens: Elevated "行驶统计" sheet + Insights */}
      <div className="weekly-report-secondary">
        {/* Elevated White Sheet Card matching reference screenshot */}
        <section className="weekly-sheet" aria-label={t('行驶统计')}>
          <div className="weekly-sheet-head">
            <h3>{t('行驶统计')}</h3>
            <span className="weekly-sheet-meta">
              {hasDrives
                ? t('活跃 {0}/7 天', report.current.activeDays)
                : t('本周暂无行程')}
            </span>
          </div>

          {!hasDrives ? (
            <div className="weekly-empty-box">
              <Sparkles size={22} className="weekly-empty-icon" />
              <strong>{t('本周暂无已完成行程')}</strong>
              <p>
                {t('当前所选周次（{0} – {1}）还没有记录到行程数据。', shortDay(report.startKey), shortDay(report.endKey))}
              </p>
              {report.latestActiveWeekOffset !== null &&
                report.latestActiveWeekOffset !== report.weekOffset && (
                  <button
                    type="button"
                    className="weekly-jump-btn"
                    onClick={() => shiftWeek(report.latestActiveWeekOffset!)}
                  >
                    {t('查看最近有行程的一周')}
                  </button>
                )}
            </div>
          ) : (
            <>
              {/* 3-Column KPI Strip */}
              <div className="weekly-kpi-strip">
                <div className="weekly-kpi-item">
                  <div className="weekly-kpi-num">
                    <strong>{fmt(report.current.driveCount, 0)}</strong>
                  </div>
                  <small>{t('出行次数')}</small>
                </div>

                <button
                  type="button"
                  className="weekly-kpi-item is-clickable"
                  disabled={!report.current.longestDistanceDrive}
                  onClick={() => {
                    if (report.current.longestDistanceDrive) {
                      onDrive(report.current.longestDistanceDrive);
                    }
                  }}
                >
                  <div className="weekly-kpi-num">
                    <strong>
                      {fmt(
                        report.current.longestDistanceDrive?.distance ?? 0,
                        (report.current.longestDistanceDrive?.distance ?? 0) >= 100
                          ? 0
                          : 1,
                      )}
                    </strong>
                    <span>km</span>
                  </div>
                  <small>{t('单次最远距离')}</small>
                </button>

                <button
                  type="button"
                  className="weekly-kpi-item is-clickable"
                  disabled={!report.current.longestDurationDrive}
                  onClick={() => {
                    if (report.current.longestDurationDrive) {
                      onDrive(report.current.longestDurationDrive);
                    }
                  }}
                >
                  <div className="weekly-kpi-num">
                    <strong>{longestDuration.value}</strong>
                    <span>{longestDuration.unit}</span>
                  </div>
                  <small>{t('单次最高时长')}</small>
                </button>
              </div>

              {/* 7-Day Mileage Distribution Bar Chart (Warm Editorial Amber) */}
              <div className="weekly-chart-block">
                <div className="weekly-chart-head">
                  <h4>{t('行驶里程分布 (km)')}</h4>
                  {report.current.avgSpeedKmh !== null && (
                    <span className="weekly-chart-sub">
                      {t('均速 {0} km/h', fmt(report.current.avgSpeedKmh, 0))}
                    </span>
                  )}
                </div>

                <section
                  className="weekly-bar-chart"
                  aria-label={t('每日行驶里程柱状图')}
                >
                  <div className="weekly-y-axis" aria-hidden="true">
                    {yTicks.map((tick) => (
                      <span key={tick}>{fmt(tick, 0)}</span>
                    ))}
                  </div>
                  <div className="weekly-plot-area">
                    <div className="weekly-grid-lines" aria-hidden="true">
                      {yTicks.map((tick) => (
                        <span key={tick} className="weekly-grid-line" />
                      ))}
                    </div>
                    <div className="weekly-bars-row">
                      {report.dailySeries.map((day) => {
                        const pct =
                          ceiling > 0 && day.distance > 0
                            ? Math.max(4, Math.min(100, (day.distance / ceiling) * 100))
                            : 0;
                        const isSelected = activeDay?.dayKey === day.dayKey;
                        const weekdayLabel = t(WEEKDAY_KEYS[day.weekdayIndex]);
                        return (
                          <button
                            key={day.dayKey}
                            type="button"
                            className={`weekly-bar-col${isSelected ? ' is-selected' : ''}${day.isPeak ? ' is-peak' : ''}`}
                            onClick={() => setSelectedDayKey(day.dayKey)}
                            aria-pressed={isSelected}
                            aria-label={`${weekdayLabel} ${shortDay(day.dayKey)} ${fmt(day.distance, 1)} km`}
                          >
                            <div
                              className="weekly-bar-track"
                              style={{ '--bar-pct': `${pct}%` } as CSSProperties}
                            >
                              {day.distance > 0 && (isSelected || day.isPeak) && (
                                <span className="weekly-bar-tip">
                                  {fmt(day.distance, day.distance >= 100 ? 0 : 1)}
                                </span>
                              )}
                              <span
                                className="weekly-bar-fill"
                                style={{ height: `${pct}%` }}
                              />
                            </div>
                            <span className="weekly-bar-label">{weekdayLabel}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </section>

                {/* Interactive Selected Day Summary Strip */}
                {activeDay && (
                  <div className="weekly-day-strip">
                    <div className="weekly-day-strip-info">
                      <strong>
                        {t(WEEKDAY_KEYS[activeDay.weekdayIndex])}{' '}
                        {shortDay(activeDay.dayKey)}
                      </strong>
                      <span>
                        {activeDay.driveCount > 0
                          ? [
                              `${fmt(activeDay.distance, 1)} km`,
                              countLabel('trips', activeDay.driveCount),
                              activeDay.durationMin >= 60
                                ? `${fmt(activeDay.durationMin / 60, 1)} h`
                                : `${fmt(Math.round(activeDay.durationMin), 0)} ${t('分钟')}`,
                            ].join(' · ')
                          : t('当天无行程')}
                      </span>
                    </div>
                    {activeDayTopDrive && (
                      <button
                        type="button"
                        className="weekly-day-open-btn"
                        onClick={() => onDrive(activeDayTopDrive)}
                      >
                        {t('查看详情')}
                        <ChevronRight size={14} />
                      </button>
                    )}
                  </div>
                )}
              </div>
            </>
          )}
        </section>

        {/* Weekly Highlights (Clickable to open Drive Detail) */}
        {highlights.length > 0 && (
          <section className="weekly-card panel weekly-highlights-card">
            <div className="weekly-card-head">
              <h3>
                <Flame size={16} />
                {t('本周之最')}
              </h3>
              <span className="weekly-card-badge">
                {t('点击查看轨迹')}
              </span>
            </div>
            <div className="weekly-highlights-list">
              {highlights.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    className="weekly-highlight-row interactive-row"
                    onClick={() => onDrive(item.drive)}
                  >
                    <span className={`weekly-highlight-icon is-${item.accent}`}>
                      <Icon size={16} />
                    </span>
                    <div className="weekly-highlight-main">
                      <span className="weekly-highlight-kicker">
                        {item.label}
                      </span>
                      <strong>
                        {formatPlaceName(item.drive.start, language, {
                          info: item.drive.startAddressInfo,
                          formatLocale,
                          translateDemo,
                        })}
                        <span className="route-arrow">→</span>
                        {formatPlaceName(item.drive.end, language, {
                          info: item.drive.endAddressInfo,
                          formatLocale,
                          translateDemo,
                        })}
                      </strong>
                      <small>
                        {dateLabel(item.drive.date, true)}
                      </small>
                    </div>
                    <div className="weekly-highlight-val">
                      <strong>{item.value}</strong>
                      <small>{item.unit}</small>
                    </div>
                    <ChevronRight size={15} className="faint" />
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* Time-of-Day Distribution & Frequent Destinations */}
        {hasDrives && (
          <div className="weekly-insights-grid">
            <section className="weekly-card panel">
              <div className="weekly-card-head">
                <h3>
                  <Clock size={16} />
                  {t('出行时段分布')}
                </h3>
              </div>
              <div className="weekly-time-list">
                {report.timeBuckets.map((bucket) => (
                  <div key={bucket.id} className="weekly-time-row">
                    <div className="weekly-time-label">
                      <strong>{t(bucket.label)}</strong>
                      <small>{hourLabel(bucket.startHour)} – {hourLabel(bucket.endHour)}</small>
                    </div>
                    <div className="weekly-time-track">
                      <span
                        className="weekly-time-fill"
                        style={{
                          width: `${bucket.driveCount > 0 ? Math.max(6, bucket.sharePct) : 0}%`,
                        }}
                      />
                    </div>
                    <span className="weekly-time-count">
                      {bucket.driveCount > 0
                        ? countLabel('trips', bucket.driveCount)
                        : '—'}
                    </span>
                  </div>
                ))}
              </div>
            </section>

            <section className="weekly-card panel">
              <div className="weekly-card-head">
                <h3>
                  <MapPin size={16} />
                  {t('常去目的地')}
                </h3>
              </div>
              {report.topDestinations.length > 0 ? (
                <div className="weekly-places-list">
                  {report.topDestinations.map((place, idx) => (
                    <div key={place.name} className="weekly-place-row">
                      <span className={`weekly-place-rank is-rank-${idx + 1}`}>
                        {idx + 1}
                      </span>
                      <div className="weekly-place-main">
                        <strong>
                          {formatPlaceName(place.name, language, {
                            info: place.addressInfo,
                            formatLocale,
                            translateDemo,
                          })}
                        </strong>
                        <small>{t('累计 {0} km', fmt(place.distance, 1))}</small>
                      </div>
                      <span className="weekly-place-count">
                        {countLabel('trips', place.count)}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="weekly-muted-note">
                  {t('本周行程暂无可归类的常去地点。')}
                </p>
              )}
            </section>
          </div>
        )}
      </div>
    </div>
  );
}
