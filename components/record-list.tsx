'use client';
import { useI18n, useLocaleFormat } from '@/lib/i18n';
import { translateDisplayError } from '@/lib/localized-errors';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useInfiniteQuery } from '@tanstack/react-query';
import { ChevronRight, Clock, Flame, Gauge, Route, Zap } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { NoData } from './data-views';
import { api, type Connection } from '@/lib/api';
import { summarize, type Charge, type Dashboard, type Drive } from '@/lib/data';
import { chargeCost, chargingCostSummary } from '@/lib/electricity';
import { formatCurrency, formatPercent } from '@/lib/locale-number';
import { formatPlaceName } from '@/lib/map-i18n';
import type { Detail } from './record-detail';

type DriveSort = 'recent' | 'distance' | 'consumption';
type ChargeFilter = 'all' | 'fast' | 'ac';

function chinaDayKey(iso: string): string {
  const date = new Date(Date.parse(iso) + 8 * 3600000);
  return Number.isFinite(date.getTime()) ? date.toISOString().slice(0, 10) : '';
}

function chinaDayHeading(
  dayKey: string,
  locale: string,
  unknownDate: string,
): string {
  if (!dayKey) return unknownDate;
  const date = new Date(`${dayKey}T12:00:00+08:00`);
  return date.toLocaleDateString(locale, {
    month: 'short',
    day: 'numeric',
    weekday: 'short',
    timeZone: 'Asia/Shanghai',
  });
}

function driveConsumption(d: Drive): number | null {
  if (d.energy == null || !Number.isFinite(d.energy) || d.distance <= 0)
    return null;
  return (d.energy / d.distance) * 100;
}

function chargeAvgPowerKw(c: Charge): number | null {
  if (c.duration <= 0 || c.energy <= 0) return null;
  return c.energy / (c.duration / 60);
}

function isFastCharge(c: Charge): boolean {
  const avg = chargeAvgPowerKw(c);
  return avg !== null && avg >= 25;
}

function DriveCard({
  drive: d,
  demo,
  selected = false,
  onClick,
}: {
  drive: Drive;
  demo: boolean;
  selected?: boolean;
  onClick: () => void;
}) {
  const { t, language, formatLocale } = useI18n();
  const { fmt, timeLabel } = useLocaleFormat();
  const translateDemo = demo ? t : undefined;
  const consumption = driveConsumption(d);
  return (
    <button
      type="button"
      className={`record-card drive-card panel${selected ? ' is-selected' : ''}`}
      aria-current={selected ? 'true' : undefined}
      onClick={onClick}
    >
      <div className="record-card-top">
        <div className="drive-route-stack">
          <div className="drive-stop">
            <span className="stop-dot is-start" aria-hidden="true" />
            <span className="stop-name">
              {formatPlaceName(d.start, language, {
                info: d.startAddressInfo,
                formatLocale,
                translateDemo,
              })}
            </span>
          </div>
          <div className="drive-stop">
            <span className="stop-dot is-end" aria-hidden="true" />
            <span className="stop-name">
              {formatPlaceName(d.end, language, {
                info: d.endAddressInfo,
                formatLocale,
                translateDemo,
              })}
            </span>
          </div>
        </div>
        <div className="record-card-hero">
          <strong>
            {fmt(d.distance)}
            <span>km</span>
          </strong>
          <ChevronRight size={16} className="faint" />
        </div>
      </div>

      <div className="record-card-chips">
        <span className="record-chip">
          <Clock size={12} />
          {timeLabel(d.date)} · {fmt(d.duration, 0)} {t('分钟')}{' '}
        </span>
        {consumption !== null && (
          <span className="record-chip is-accent">
            <Gauge size={12} />
            {fmt(consumption, 1)} kWh/100km
          </span>
        )}
        {d.speedMax != null && d.speedMax > 0 && (
          <span className="record-chip">
            {t('最高')} {fmt(d.speedMax, 0)} km/h
          </span>
        )}
        {d.energy != null && (
          <span className="record-chip">{fmt(d.energy, 1)} kWh</span>
        )}
      </div>
    </button>
  );
}

function ChargeCard({
  charge: c,
  demo,
  currency,
  electricityPrice,
  selected = false,
  onClick,
}: {
  charge: Charge;
  demo: boolean;
  currency: string;
  electricityPrice: number | null;
  selected?: boolean;
  onClick: () => void;
}) {
  const { t, language, formatLocale } = useI18n();
  const { fmt, timeLabel } = useLocaleFormat();
  const cost = chargeCost(c, electricityPrice);
  const avgKw = chargeAvgPowerKw(c);
  const fast = isFastCharge(c);
  const startPct = Math.max(0, Math.min(100, c.startBattery ?? 0));
  const endPct = Math.max(startPct, Math.min(100, c.endBattery ?? startPct));
  const gainedPct =
    c.startBattery != null && c.endBattery != null
      ? Math.max(0, Math.round(c.endBattery - c.startBattery))
      : null;
  const efficiency =
    c.used != null && c.used > 0 && c.energy > 0
      ? Math.min(100, Math.round((c.energy / c.used) * 100))
      : null;

  return (
    <button
      type="button"
      className={`record-card charge-card panel${selected ? ' is-selected' : ''}`}
      aria-current={selected ? 'true' : undefined}
      onClick={onClick}
    >
      <div className="record-card-top">
        <div className="charge-card-head">
          <span className={`charge-badge-icon${fast ? ' is-fast' : ''}`}>
            {fast ? <Flame size={16} /> : <Zap size={16} />}
          </span>
          <div className="charge-card-title">
            <div className="charge-title-row">
              <strong>
                {formatPlaceName(c.location, language, {
                  info: c.locationAddressInfo,
                  formatLocale,
                  translateDemo: demo ? t : undefined,
                })}
              </strong>
              <span className={`charge-speed-pill${fast ? ' is-fast' : ''}`}>
                {fast ? t('直流快充') : t('交流慢充')}
              </span>
            </div>
            <small>
              {timeLabel(c.date)} · {fmt(c.duration, 0)} {t('分钟')}{' '}
            </small>
          </div>
        </div>
        <div className="record-card-hero is-charge">
          <div>
            <strong>
              +{fmt(c.energy)}
              <span>kWh</span>
            </strong>
            <small className="charge-cost-line">
              {cost.value == null
                ? t('费用未记录')
                : `${cost.estimated ? t('估算 ') : ''}${formatCurrency(cost.value, currency, formatLocale)}`}
            </small>
          </div>
          <ChevronRight size={16} className="faint" />
        </div>
      </div>

      {c.startBattery != null && c.endBattery != null && (
        <div className="charge-soc-bar-row">
          <span className="soc-num">
            {formatPercent(c.startBattery, formatLocale)}
          </span>
          <div className="soc-track" aria-hidden="true">
            <div className="soc-base" style={{ width: `${startPct}%` }} />
            <div
              className={`soc-gain${fast ? ' is-fast' : ''}`}
              style={{
                left: `${startPct}%`,
                width: `${Math.max(2, endPct - startPct)}%`,
              }}
            />
          </div>
          <span className="soc-num is-end">
            {formatPercent(c.endBattery, formatLocale)}
          </span>
          {gainedPct !== null && (
            <span className="soc-delta">
              {formatPercent(gainedPct, formatLocale, 0, 'always')}
            </span>
          )}
        </div>
      )}

      <div className="record-card-chips">
        {avgKw !== null && (
          <span className={`record-chip${fast ? ' is-fast' : ' is-charge'}`}>
            <Zap size={12} />
            {t('均')} {fmt(avgKw, 1)} kW
          </span>
        )}
        {c.used != null && (
          <span className="record-chip">
            {t('电网')} {fmt(c.used, 1)} kWh
          </span>
        )}
        {efficiency !== null && (
          <span className="record-chip">
            {t('效率 {0}', formatPercent(efficiency, formatLocale))}
          </span>
        )}
      </div>
    </button>
  );
}

export function RecordList({
  kind,
  data,
  days,
  connection,
  currency,
  electricityPrice,
  onDetail,
  splitDetail = false,
  selectedDetail = null,
  renderDetailPane,
}: {
  kind: 'drives' | 'charges';
  data: Dashboard;
  days: number;
  connection: Connection | null;
  currency: string;
  electricityPrice: number | null;
  onDetail: (d: Detail) => void;
  splitDetail?: boolean;
  selectedDetail?: Detail | null;
  renderDetailPane?: (detail: Detail | null) => ReactNode;
}) {
  const { t, language, formatLocale } = useI18n();
  const { fmt, countLabel } = useLocaleFormat();
  const [driveSort, setDriveSort] = useState<DriveSort>('recent');
  const [chargeFilter, setChargeFilter] = useState<ChargeFilter>('all');

  const stats = summarize(data, days);
  const chargeCosts = chargingCostSummary(data, days, electricityPrice);
  const avgChargePrice =
    !chargeCosts.needsServerUpdate && chargeCosts.value > 0 && stats.energy > 0
      ? chargeCosts.value / stats.energy
      : null;

  const query = useInfiniteQuery({
    queryKey: ['records', connection?.session, data.car.id, kind, days],
    initialPageParam: 0,
    queryFn: async ({ pageParam, signal }) => {
      if (connection)
        return api<{
          items: (Drive | Charge)[];
          hasMore: boolean;
          nextOffset: number;
        }>(
          connection,
          `/cars/${data.car.id}/${kind}?days=${days}&offset=${pageParam}&limit=30`,
          signal,
        );
      const since = summarize(data, days).since;
      const items = data[kind].filter((d) => new Date(d.date) >= since);
      return {
        items: items.slice(pageParam, pageParam + 30),
        hasMore: items.length > pageParam + 30,
        nextOffset: pageParam + 30,
      };
    },
    getNextPageParam: (page) => (page.hasMore ? page.nextOffset : undefined),
    retry: false,
    staleTime: 60000,
  });

  const rawItems = useMemo(
    () => query.data?.pages.flatMap((page) => page.items) ?? [],
    [query.data],
  );

  const visibleDrives = useMemo(() => {
    if (kind !== 'drives') return [] as Drive[];
    const list = [...(rawItems as Drive[])];
    if (driveSort === 'distance')
      return list.sort((a, b) => b.distance - a.distance);
    if (driveSort === 'consumption')
      return list.sort(
        (a, b) => (driveConsumption(b) ?? -1) - (driveConsumption(a) ?? -1),
      );
    return list;
  }, [kind, rawItems, driveSort]);

  const driveGroups = useMemo(() => {
    const groups: { day: string; totalKm: number; items: Drive[] }[] = [];
    if (driveSort !== 'recent') return groups;
    const byDay = new Map<
      string,
      { day: string; totalKm: number; items: Drive[] }
    >();
    for (const item of visibleDrives) {
      const day = chinaDayKey(item.date);
      let entry = byDay.get(day);
      if (!entry) {
        entry = { day, totalKm: 0, items: [] };
        byDay.set(day, entry);
        groups.push(entry);
      }
      entry.totalKm += item.distance;
      entry.items.push(item);
    }
    return groups;
  }, [visibleDrives, driveSort]);

  const visibleCharges = useMemo(() => {
    if (kind !== 'charges') return [] as Charge[];
    const list = rawItems as Charge[];
    if (chargeFilter === 'fast') return list.filter(isFastCharge);
    if (chargeFilter === 'ac') return list.filter((c) => !isFastCharge(c));
    return list;
  }, [kind, rawItems, chargeFilter]);

  const chargeGroups = useMemo(() => {
    const groups: { day: string; totalKwh: number; items: Charge[] }[] = [];
    const byDay = new Map<
      string,
      { day: string; totalKwh: number; items: Charge[] }
    >();
    for (const item of visibleCharges) {
      const day = chinaDayKey(item.date);
      let entry = byDay.get(day);
      if (!entry) {
        entry = { day, totalKwh: 0, items: [] };
        byDay.set(day, entry);
        groups.push(entry);
      }
      entry.totalKwh += item.energy;
      entry.items.push(item);
    }
    return groups;
  }, [visibleCharges]);

  const activeSplitDetail: Detail | null = useMemo(() => {
    if (!splitDetail) return null;
    if (kind === 'drives') {
      if (selectedDetail?.type === 'drive') return selectedDetail;
      return visibleDrives[0]
        ? { type: 'drive', record: visibleDrives[0] }
        : null;
    }
    if (selectedDetail?.type === 'charge') return selectedDetail;
    return visibleCharges[0]
      ? { type: 'charge', record: visibleCharges[0] }
      : null;
  }, [splitDetail, kind, selectedDetail, visibleDrives, visibleCharges]);

  const activeId = activeSplitDetail?.record.id ?? null;
  const splitDetailRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (splitDetail && splitDetailRef.current) {
      splitDetailRef.current.scrollTop = 0;
    }
  }, [splitDetail, kind, activeId]);

  const listColumn = (
    <div className="records-stack">
      {/* Top 3-column full-period glass summary strip */}
      <section
        className="records-summary-strip panel"
        aria-label={kind === 'drives' ? t('行程统计汇总') : t('充电统计汇总')}
      >
        {kind === 'drives' ? (
          <>
            <div className="records-summary-cell">
              <span className="records-summary-label">
                <Route size={13} /> {t('近 {0} 天行程', days)}{' '}
              </span>
              <strong>
                {fmt(stats.driveCount, 0)}
              </strong>
            </div>
            <span className="records-summary-divider" aria-hidden="true" />
            <div className="records-summary-cell">
              <span className="records-summary-label">{t('总里程')}</span>
              <strong>
                {fmt(stats.distance)}
                <span>km</span>
              </strong>
            </div>
            <span className="records-summary-divider" aria-hidden="true" />
            <div className="records-summary-cell">
              <span className="records-summary-label">{t('平均能耗')}</span>
              <strong>
                {fmt(stats.consumption)}
                <span>kWh/100</span>
              </strong>
            </div>
          </>
        ) : (
          <>
            <div className="records-summary-cell">
              <span className="records-summary-label">
                <Zap size={13} /> {t('充入电量')}{' '}
              </span>
              <strong>
                {fmt(stats.energy)}
                <span>kWh</span>
              </strong>
              <small>{countLabel('charges', stats.chargeCount)}</small>
            </div>
            <span className="records-summary-divider" aria-hidden="true" />
            <div className="records-summary-cell">
              <span className="records-summary-label">{t('充电总费用')}</span>
              <strong>
                {chargeCosts.needsServerUpdate
                  ? '—'
                  : formatCurrency(chargeCosts.value, currency, formatLocale)}
              </strong>
              <small>
                {chargeCosts.needsServerUpdate
                  ? t('需升级服务')
                  : chargeCosts.estimated
                    ? t('含 {0} 次估算', chargeCosts.estimated)
                    : t('已记录合计')}
              </small>
            </div>
            <span className="records-summary-divider" aria-hidden="true" />
            <div className="records-summary-cell">
              <span className="records-summary-label">{t('综合均价')}</span>
              <strong>
                {avgChargePrice == null
                  ? '—'
                  : formatCurrency(avgChargePrice, currency, formatLocale)}
                {avgChargePrice != null && <span>{t('/度')}</span>}
              </strong>
              <small>{t('按充入电量折算')}</small>
            </div>
          </>
        )}
      </section>

      {/* Filter / sort toolbar */}
      <div className="records-toolbar">
        <div
          className="records-filter-pills"
          role="tablist"
          aria-label={kind === 'drives' ? t('行程排序方式') : t('充电类型筛选')}
        >
          {kind === 'drives'
            ? (
                [
                  ['recent', t('按时间')],
                  ['distance', t('最长里程')],
                  ['consumption', t('最高能耗')],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={driveSort === id}
                  className={driveSort === id ? 'is-active' : ''}
                  onClick={() => setDriveSort(id)}
                >
                  {label}
                </button>
              ))
            : (
                [
                  ['all', t('全部充电')],
                  ['fast', t('直流快充')],
                  ['ac', t('交流慢充')],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={chargeFilter === id}
                  className={chargeFilter === id ? 'is-active' : ''}
                  onClick={() => setChargeFilter(id)}
                >
                  {label}
                </button>
              ))}
        </div>
        <span className="records-count-hint">
          {splitDetail
            ? t(
                '已载入 {0} 条',
                kind === 'drives'
                  ? visibleDrives.length
                  : visibleCharges.length,
              )
            : kind === 'drives'
              ? t('已载入 {0} 条 · 点击看地图与曲线', visibleDrives.length)
              : t('已载入 {0} 条 · 点击看充电曲线', visibleCharges.length)}
        </span>
      </div>

      {/* Main list content */}
      {query.isPending ? (
        <div className="records-skeleton-stack">
          <Skeleton className="h-24 w-full rounded-3xl" />
          <Skeleton className="h-24 w-full rounded-3xl" />
          <Skeleton className="h-24 w-full rounded-3xl" />
        </div>
      ) : query.isError ? (
        <p role="alert" className="error-message">
          {translateDisplayError(query.error, language, t)}
          <Button variant="outline" onClick={() => query.refetch()}>
            {' '}
            {t('重试')}{' '}
          </Button>
        </p>
      ) : kind === 'drives' ? (
        visibleDrives.length ? (
          driveSort === 'recent' ? (
            <div className="record-groups">
              {driveGroups.map((group) => (
                <section key={group.day} className="record-day-group">
                  <header className="record-day-header">
                    <h3>
                      {chinaDayHeading(group.day, formatLocale, t('未知日期'))}
                    </h3>
                    <span>
                      {countLabel('trips', group.items.length)} · {fmt(group.totalKm)} km
                    </span>
                  </header>
                  <div className="record-card-list">
                    {group.items.map((record) => (
                      <DriveCard
                        demo={!connection}
                        key={record.id}
                        drive={record}
                        selected={splitDetail && activeId === record.id}
                        onClick={() => onDetail({ type: 'drive', record })}
                      />
                    ))}
                  </div>
                </section>
              ))}
            </div>
          ) : (
            <div className="record-card-list">
              {visibleDrives.map((record) => (
                <DriveCard
                  demo={!connection}
                  key={record.id}
                  drive={record}
                  selected={splitDetail && activeId === record.id}
                  onClick={() => onDetail({ type: 'drive', record })}
                />
              ))}
            </div>
          )
        ) : (
          <section className="panel">
            <NoData />
          </section>
        )
      ) : visibleCharges.length ? (
        <div className="record-groups">
          {chargeGroups.map((group) => (
            <section key={group.day} className="record-day-group">
              <header className="record-day-header">
                <h3>{chinaDayHeading(group.day, formatLocale, t('未知日期'))}</h3>
                <span>
                  {countLabel('charges', group.items.length)} · +
                  {fmt(group.totalKwh)} kWh
                </span>
              </header>
              <div className="record-card-list">
                {group.items.map((record) => (
                  <ChargeCard
                    demo={!connection}
                    key={record.id}
                    charge={record}
                    currency={currency}
                    electricityPrice={electricityPrice}
                    selected={splitDetail && activeId === record.id}
                    onClick={() => onDetail({ type: 'charge', record })}
                  />
                ))}
              </div>
            </section>
          ))}
        </div>
      ) : (
        <section className="panel">
          <NoData
            title={
              chargeFilter === 'all'
                ? t('暂无充电记录')
                : t('当前筛选下没有充电记录')
            }
            note={
              chargeFilter === 'all'
                ? t('这个时间范围内还没有已完成的充电。')
                : t('可以切换回「全部充电」或加载更多历史记录。')
            }
          />
        </section>
      )}

      {query.hasNextPage && (
        <Button
          className="load-more"
          variant="outline"
          disabled={query.isFetchingNextPage}
          onClick={() => query.fetchNextPage()}
        >
          {query.isFetchingNextPage ? t('正在加载…') : t('加载更多记录')}
        </Button>
      )}
    </div>
  );

  if (!splitDetail || !renderDetailPane) {
    return listColumn;
  }

  return (
    <div className="records-split-layout">
      <div className="records-split-master">{listColumn}</div>
      <aside
        ref={splitDetailRef}
        className="records-split-detail panel"
        aria-label={kind === 'drives' ? t('行程详情分栏') : t('充电详情分栏')}
      >
        {renderDetailPane(activeSplitDetail)}
      </aside>
    </div>
  );
}
