'use client';
import { useI18n, useLocaleFormat } from '@/lib/i18n';
import { formatPlaceName } from '@/lib/map-i18n';
import type { ReactNode } from 'react';
import { DetailHelp } from '@/components/detail-help';
import { chargeCost, chargingCostSummary } from '@/lib/electricity';
import {
  formatCurrency,
  formatPercent,
  formatPercentParts,
} from '@/lib/locale-number';
import {
  ArrowUpRight,
  Battery,
  Car,
  ChartNoAxesCombined,
  Gauge,
  MapPin,
  Moon,
  Route,
  ShieldCheck,
  Thermometer,
  Zap,
  ChevronRight,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from '@/components/ui/chart';
import { Progress } from '@/components/ui/progress';
import { Empty, EmptyDescription, EmptyTitle } from '@/components/ui/empty';
import {
  summarize,
  recentDrivingSummary,
  stateLabels,
  type Dashboard,
  type Drive,
  type Charge,
} from '@/lib/data';
import { telemetryLabel } from '@/lib/telemetry-label';

function PercentReadout({
  points,
  locale,
  symbol: Symbol = 'span',
}: {
  points: number | null;
  locale: string;
  symbol?: 'span' | 'em';
}) {
  if (points == null || !Number.isFinite(points)) return '—';
  return formatPercentParts(points, locale).map((part, index) =>
    part.type === 'percentSign' ? <Symbol key={index}>{part.value}</Symbol> : part.value,
  );
}

export function SectionTitle({
  title,
  action,
  onClick,
}: {
  title: string;
  action?: string;
  onClick?: () => void;
}) {
  return (
    <div className="section-title">
      <h2>{title}</h2>
      {action && (
        <button className="text-action" onClick={onClick}>
          {action}
          <ArrowUpRight size={15} />
        </button>
      )}
    </div>
  );
}
export function Metric({
  icon: Icon,
  label,
  value,
  unit,
  note,
  help,
}: {
  icon: typeof Car;
  label: string;
  value: string;
  unit?: string;
  note: string;
  help?: ReactNode;
}) {
  return (
    <section className="metric panel">
      <div className="metric-label">
        <span className="metric-title">
          {label}
          {help && <DetailHelp title={label}>{help}</DetailHelp>}
        </span>
        <Icon size={18} />
      </div>
      <p>
        {value}
        <span>{unit}</span>
      </p>
      <small>{note}</small>
    </section>
  );
}
export function NoData({ title, note }: { title?: string; note?: string }) {
  const { t } = useI18n();
  return (
    <Empty className="empty-state">
      <Route className="faint" />
      <EmptyTitle>{title ?? t('暂无记录')}</EmptyTitle>
      <EmptyDescription>
        {note ?? t('这个时间范围内还没有数据。')}
      </EmptyDescription>
    </Empty>
  );
}
export function MileageChart({
  rows,
}: {
  rows: { date: string; distance: number }[];
}) {
  const { t } = useI18n();
  const { dateLabel, fmt } = useLocaleFormat();
  return (
    <ChartContainer
      config={{
        distance: { label: t('里程 km'), color: 'var(--chart-color)' },
      }}
      className="mileage-chart"
    >
      <BarChart
        data={rows}
        margin={{ left: -24, right: 0, top: 12, bottom: 0 }}
      >
        <CartesianGrid
          vertical={false}
          strokeDasharray="3 6"
          stroke="var(--border)"
        />
        <XAxis
          dataKey="date"
          tickFormatter={(date: string) => dateLabel(date)}
          minTickGap={30}
          axisLine={false}
          tickLine={false}
          tickMargin={12}
        />
        <YAxis
          axisLine={false}
          tickLine={false}
          tickMargin={12}
          tickFormatter={(value: number) => fmt(value, 0)}
        />
        <ChartTooltip
          cursor={{ fill: 'var(--accent)' }}
          content={<ChartTooltipContent labelFormatter={(label) => dateLabel(String(label))} />}
        />
        <Bar
          dataKey="distance"
          fill="var(--chart-color)"
          radius={[5, 5, 0, 0]}
          maxBarSize={16}
        />
      </BarChart>
    </ChartContainer>
  );
}
export function DriveRow({
  drive: d,
  onClick,
  demo = false,
}: {
  drive: Drive;
  onClick: () => void;
  demo?: boolean;
}) {
  const { t, language, formatLocale } = useI18n();
  const { fmt, dateLabel } = useLocaleFormat();
  const translateDemo = demo ? t : undefined;
  return (
    <button className="drive-row interactive-row" onClick={onClick}>
      <span className="record-icon">
        <Route size={18} />
      </span>
      <div className="record-main">
        <strong>
          {formatPlaceName(d.start, language, {
            info: d.startAddressInfo,
            formatLocale,
            translateDemo,
          })}
          <span className="route-arrow">→</span>
          {formatPlaceName(d.end, language, {
            info: d.endAddressInfo,
            formatLocale,
            translateDemo,
          })}
        </strong>
        <small>
          {dateLabel(d.date, true)} · {fmt(d.duration, 0)} {t('分钟')}{' '}
        </small>
      </div>
      <div className="record-number">
        {fmt(d.distance)}
        <small>km</small>
      </div>
      <ChevronRight className="faint" size={16} />
    </button>
  );
}
export function ChargeRow({
  charge: c,
  onClick,
  currency,
  electricityPrice,
  demo = false,
}: {
  charge: Charge;
  onClick: () => void;
  currency: string;
  electricityPrice: number | null;
  demo?: boolean;
}) {
  const { t, language, formatLocale } = useI18n();
  const { fmt, dateLabel } = useLocaleFormat();
  const cost = chargeCost(c, electricityPrice);
  return (
    <button className="drive-row interactive-row" onClick={onClick}>
      <span className="charge-icon">
        <Zap size={18} />
      </span>
      <div className="record-main">
        <strong>
          {formatPlaceName(c.location, language, {
            info: c.locationAddressInfo,
            formatLocale,
            translateDemo: demo ? t : undefined,
          })}
        </strong>
        <small>
          {dateLabel(c.date)} · {formatPercent(c.startBattery, formatLocale)} →{' '}
          {formatPercent(c.endBattery, formatLocale)} · {fmt(c.duration, 0)}{' '}
          {t('分钟')}
        </small>
      </div>
      <div className="record-number">
        {fmt(c.energy)}
        <small>
          kWh ·{' '}
          {cost.value == null
            ? t('费用未记录')
            : `${cost.estimated ? t('估算 ') : ''}${formatCurrency(cost.value, currency, formatLocale)}`}
        </small>
      </div>
      <ChevronRight className="faint" size={16} />
    </button>
  );
}
export function Overview({
  data,
  days,
  currency,
  electricityPrice,
  onNavigate,
  onDrive,
  onCharge,
}: {
  data: Dashboard;
  days: number;
  currency: string;
  electricityPrice: number | null;
  onNavigate: (tab: string) => void;
  onDrive: (d: Drive) => void;
  onCharge: (c: Charge) => void;
}) {
  const { t, language, formatLocale } = useI18n();
  const { fmt, dateLabel, countLabel } = useLocaleFormat();
  const stats = summarize(data, days);
  const demo = data.status.locationSource === 'demo';
  const translateDemo = demo ? t : undefined;
  const recent = recentDrivingSummary(data, days);
  const consumptionNote =
    stats.consumption === null
      ? stats.driveCount
        ? t('暂无完整能耗记录')
        : t('所选时段无已完成行程')
      : stats.consumptionDriveCount === undefined
        ? t('按可用记录加权估算')
        : t(
            '按 {0} 条完整记录计算{1}{2}',
            stats.consumptionDriveCount,
            stats.consumptionExcludedDriveCount
              ? t(' · {0} 条暂未计入', stats.consumptionExcludedDriveCount)
              : '',
            stats.powerEstimatedDriveCount ? t(' · 含功率估算') : '',
          );
  const s = data.status;
  const last = data.charges[0];
  const costs = chargingCostSummary(data, days, electricityPrice);
  const lastCost = last ? chargeCost(last, electricityPrice) : null;
  const StatusIcon =
    s.state === 'asleep' ? Moon : s.state === 'charging' ? Zap : Car;
  const hasTires = s.tires.some((value) => value !== null);
  return (
    <div className="overview-stack">
      {/* 1. Compact fixed 30-day summary glass strip */}
      <section
        className="overview-monthly-strip panel"
        aria-label={t('近30天驾驶统计')}
      >
        <div className="monthly-strip-cell">
          <span className="monthly-strip-label">
            <Route size={14} /> {t('近 30 天行程总数')}{' '}
          </span>
          <strong className="monthly-strip-value">
            {fmt(recent?.driveCount, 0)}
          </strong>
          {!recent && (
            <small className="monthly-strip-warn">
              {t('服务需升级以读取合计')}
            </small>
          )}
        </div>
        <span className="monthly-strip-divider" aria-hidden="true" />
        <div className="monthly-strip-cell">
          <span className="monthly-strip-label">
            <Gauge size={14} /> {t('近 30 天总里程')}{' '}
          </span>
          <strong className="monthly-strip-value">
            {fmt(recent?.distance)}
            <span>km</span>
          </strong>
          {!recent && (
            <small className="monthly-strip-warn">
              {t('服务需升级以读取合计')}
            </small>
          )}
        </div>
      </section>

      {/* 2. Primary row: Compact All-in-one Vehicle Status Card + 2x2 Key Metrics */}
      <div className="overview-grid">
        <section className="vehicle-panel vehicle-panel-compact">
          <div className="vehicle-hero-row">
            <div>
              <span className="section-kicker">{t('已记录电量')}</span>
              <div className="vehicle-power-line">
                <div className="battery-number">
                  <PercentReadout points={s.battery} locale={formatLocale} />
                </div>
                <div className="vehicle-range-inline">
                  <strong>{fmt(s.range, 0)}</strong>
                  <span>{t('km 续航')}</span>
                </div>
              </div>
            </div>
            <div className="vehicle-badges">
              <span className="status-pill">
                <StatusIcon size={13} />
                {t(stateLabels[s.state] ?? s.state)}
              </span>
              <span className="status-pill is-subtle">
                <ShieldCheck size={13} />
                {s.locked == null
                  ? t('锁车 —')
                  : s.locked
                    ? t('已锁车')
                    : t('未锁车')}
              </span>
            </div>
          </div>

          <Progress
            value={s.battery ?? 0}
            aria-label={t('车辆电量')}
            className="battery-progress"
          />

          <div className="vehicle-quick-facts">
            <div className="vehicle-fact-item is-wide">
              <MapPin size={14} />
              <span className="vehicle-fact-text">
                <strong>
                  {(s.location &&
                    formatPlaceName(s.location, language, { translateDemo })) ||
                    (s.coordinates
                      ? `${s.coordinates.latitude.toFixed(4)}°, ${s.coordinates.longitude.toFixed(4)}°`
                      : t('暂无位置'))}
                </strong>
                <small>
                  {telemetryLabel(
                    s.locationSource,
                    s.locationRecordedAt,
                    t,
                    formatLocale,
                  )}
                </small>
              </span>
            </div>
            <div className="vehicle-fact-item">
              <Thermometer size={14} />
              <span className="vehicle-fact-text">
                <strong>
                  {' '}
                  {t('内')} {fmt(s.insideTemp, 0)}
                  {t('° · 外')} {fmt(s.outsideTemp, 0)}°
                </strong>
                <small>{t('车内外温度')}</small>
              </span>
            </div>
            <div className="vehicle-fact-item">
              <Battery size={14} />
              <span className="vehicle-fact-text">
                <strong>{s.version || t('版本 —')}</strong>
                <small>
                  {hasTires
                    ? t('胎压 {0}', s.tires.map((v) => fmt(v, 1)).join('/'))
                    : s.sentry == null
                      ? t('哨兵 未上报')
                      : s.sentry
                        ? t('哨兵 开启')
                        : t('哨兵 关闭')}
                </small>
              </span>
            </div>
          </div>
        </section>

        {/* 3. Four core metrics immediately visible on first screen */}
        <div className="metrics-grid metrics-grid-compact">
          <Metric
            icon={Gauge}
            label={t('近 {0} 天平均能耗', days)}
            value={fmt(stats.consumption)}
            unit="kWh/100km"
            note={consumptionNote}
            help={
              <>
                {' '}
                {t(
                  '按能耗估算完整的行程计算：净耗电合计 ÷ 对应行程里程合计 × 100，不是各次能耗的简单平均。 优先使用 TeslaMate 的额定续航与能耗系数；缺少时采用与行程详情相同的功率积分。存在功率缺口的片段不参与全程平均，0 和负净耗电保留。 顶部行程数和总里程始终统计近 30 天的全部已完成行程，不受这里的时间筛选或列表分页影响。',
                )}{' '}
              </>
            }
          />
          <Metric
            icon={Zap}
            label={t('充入电量')}
            value={fmt(stats.energy)}
            unit="kWh"
            note={countLabel('charges', stats.chargeCount)}
          />
          <Metric
            icon={ChartNoAxesCombined}
            label={t('充电费用')}
            value={formatCurrency(costs.value, currency, formatLocale)}
            note={
              costs.needsServerUpdate
                ? t('需升级服务以合计估算')
                : [
                    costs.estimated
                      ? t('含 {0} 次估算', costs.estimated)
                      : t('已记录合计'),
                    costs.missing ? t('{0} 次缺失', costs.missing) : '',
                  ]
                    .filter(Boolean)
                    .join(' · ')
            }
          />
          <Metric
            icon={Route}
            label={t('累计里程')}
            value={fmt(s.odometer, 0)}
            unit="km"
            note={t('里程表读数')}
          />
        </div>
      </div>

      {/* 4. Compact daily mileage trend chart */}
      <section className="journey-panel journey-panel-compact panel">
        <div className="panel-top">
          <div className="journey-head-inline">
            <span className="section-kicker">{t('驾驶里程')}</span>
            <div className="chart-headline">
              {fmt(stats.distance)}
              <span>km</span>
            </div>
          </div>
          <div className="journey-top-actions">
            <span className="muted-badge">
              {countLabel('trips', stats.driveCount)} · {t('近 {0} 天', fmt(days, 0))}
            </span>
            <button
              type="button"
              className="text-action"
              onClick={() => onNavigate('stats')}
            >
              {t('每周报告')}
              <ArrowUpRight size={14} />
            </button>
          </div>
        </div>
        {stats.driveCount ? <MileageChart rows={stats.daily} /> : <NoData />}
      </section>

      {/* 5. Recent drives & latest charge */}
      <div className="lower-grid">
        <section className="panel">
          <SectionTitle
            title={t('最近行程')}
            action={t('全部行程')}
            onClick={() => onNavigate('drives')}
          />
          {data.drives.length ? (
            data.drives
              .slice(0, 3)
              .map((d) => (
                <DriveRow
                  key={d.id}
                  drive={d}
                  demo={demo}
                  onClick={() => onDrive(d)}
                />
              ))
          ) : (
            <NoData />
          )}
        </section>
        <section className="panel last-charge">
          <SectionTitle
            title={t('最近充电')}
            action={last ? t('查看详情') : undefined}
            onClick={() => last && onCharge(last)}
          />
          {last ? (
            <>
              <div className="charge-place">
                <span className="charge-icon">
                  <Zap size={23} />
                </span>
                <div>
                  <strong>
                    {formatPlaceName(last.location, language, {
                      info: last.locationAddressInfo,
                      formatLocale,
                      translateDemo,
                    })}
                  </strong>
                  <p className="subtle">
                    {fmt(last.duration, 0)} {t('分钟 ·')} {dateLabel(last.date)}
                  </p>
                </div>
              </div>
              <div className="charge-level">
                <span>{formatPercent(last.startBattery, formatLocale)}</span>
                <Progress
                  value={last.endBattery ?? 0}
                  aria-label={t('充电结束电量')}
                  className="charge-meter"
                />
                <strong>{formatPercent(last.endBattery, formatLocale)}</strong>
              </div>
              <div className="charge-bottom">
                <div>
                  <small>{t('充入电量')}</small>
                  <strong>
                    {fmt(last.energy)} <span>kWh</span>
                  </strong>
                </div>
                <div>
                  <small>
                    {t('本次费用')}
                    {lastCost?.estimated ? t(' · 估算') : ''}
                  </small>
                  <strong>
                    {lastCost?.value == null
                      ? t('未记录')
                      : formatCurrency(lastCost.value, currency, formatLocale)}
                  </strong>
                </div>
              </div>
            </>
          ) : (
            <NoData />
          )}
        </section>
      </div>
    </div>
  );
}
export function BatteryView({ data, days }: { data: Dashboard; days: number }) {
  const { t, formatLocale } = useI18n();
  const { fmt, dateLabel, countLabel } = useLocaleFormat();
  const stats = summarize(data, days);
  const history = data.battery.filter(
    (b) => new Date(b.date + 'T23:59:59+08:00') >= stats.since,
  );
  const allFullRanges = data.battery
    .map((b) => b.range)
    .filter((n) => Number.isFinite(n) && n > 0);
  const latestFull =
    history.at(-1)?.range ?? data.battery.at(-1)?.range ?? null;
  const peakFull = allFullRanges.length ? Math.max(...allFullRanges) : null;
  const retentionPct =
    latestFull !== null && peakFull !== null && peakFull > 0
      ? Math.min(100, (latestFull / peakFull) * 100)
      : null;
  const periodRanges = history.map((b) => b.range).filter(Number.isFinite);
  const periodMin = periodRanges.length ? Math.min(...periodRanges) : null;
  const periodMax = periodRanges.length ? Math.max(...periodRanges) : null;

  // Charging habits & efficiency derived from real charge sessions in selected window
  const windowCharges = data.charges.filter(
    (c) => new Date(c.date) >= stats.since,
  );
  let acCount = 0;
  let dcCount = 0;
  let acEnergy = 0;
  let dcEnergy = 0;
  let addedSum = 0;
  let usedSum = 0;
  let socPairCount = 0;
  let startSocSum = 0;
  let endSocSum = 0;
  for (const c of windowCharges) {
    const avgKw =
      c.duration > 0 && c.energy > 0 ? c.energy / (c.duration / 60) : 0;
    if (avgKw >= 22) {
      dcCount += 1;
      dcEnergy += c.energy;
    } else {
      acCount += 1;
      acEnergy += c.energy;
    }
    if (c.energy > 0 && c.used !== null && c.used > 0) {
      addedSum += c.energy;
      usedSum += c.used;
    }
    if (c.startBattery !== null && c.endBattery !== null) {
      startSocSum += c.startBattery;
      endSocSum += c.endBattery;
      socPairCount += 1;
    }
  }
  const totalChargeCount = acCount + dcCount;
  const totalChargeEnergy = acEnergy + dcEnergy;
  const acPct =
    totalChargeEnergy > 0
      ? Math.round((acEnergy / totalChargeEnergy) * 100)
      : totalChargeCount > 0
        ? Math.round((acCount / totalChargeCount) * 100)
        : 0;
  const dcPct = totalChargeCount > 0 ? 100 - acPct : 0;
  const chargeEfficiency =
    usedSum > 0 && addedSum > 0
      ? Math.min(100, Math.round((addedSum / usedSum) * 100))
      : null;
  const avgStartSoc = socPairCount
    ? Math.round(startSocSum / socPairCount)
    : null;
  const avgEndSoc = socPairCount ? Math.round(endSocSum / socPairCount) : null;

  const socVal = Math.max(0, Math.min(100, data.status.battery ?? 0));
  const tireLabels = [
    { pos: t('左前'), code: 'FL' },
    { pos: t('右前'), code: 'FR' },
    { pos: t('左后'), code: 'RL' },
    { pos: t('右后'), code: 'RR' },
  ];

  return (
    <div className="battery-stack">
      {/* 1. Hero Battery Status & Capacity Card */}
      <section className="panel battery-hero-card">
        <div className="battery-hero-top">
          <div className="battery-hero-soc">
            <span className="section-kicker">
              <Battery size={14} /> {t('电池状态')}{' '}
            </span>
            <div className="battery-hero-readout">
              <strong>
                <PercentReadout
                  points={data.status.battery}
                  locale={formatLocale}
                  symbol="em"
                />
              </strong>
              <span className="battery-hero-range">
                {fmt(data.status.range, 0)} {t('km 额定')}{' '}
              </span>
            </div>
          </div>
          <div className="battery-hero-full">
            <span className="status-pill">
              <Moon size={12} />
              <span>
                {t(stateLabels[data.status.state] ?? data.status.state)}
              </span>
            </span>
            <div className="battery-full-meta">
              <small>{t('满电估算')}</small>
              <strong>
                {fmt(latestFull, 0)} <em>km</em>
              </strong>
              {retentionPct !== null && (
                <span className="battery-retention-pill">
                  {' '}
                  {t('峰值比')} {formatPercent(retentionPct, formatLocale, 1)}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="battery-gauge-wrap">
          <div
            className="battery-gauge-track"
            aria-label={t(
              '当前电量 {0}',
              formatPercent(data.status.battery, formatLocale),
            )}
          >
            <div
              className="battery-gauge-fill"
              style={{ width: `${socVal}%` }}
            />
            <span className="battery-gauge-tick" style={{ left: '20%' }} />
            <span className="battery-gauge-tick" style={{ left: '80%' }} />
          </div>
          <div className="battery-gauge-scale">
            <span>{formatPercent(0, formatLocale)}</span>
            <span>{formatPercent(20, formatLocale)}</span>
            <span>{t('{0} 推荐', formatPercent(80, formatLocale))}</span>
            <span>{formatPercent(100, formatLocale)}</span>
          </div>
        </div>

        <div className="battery-hero-strip">
          <div>
            <small>{t('历史峰值')}</small>
            <strong>
              {fmt(peakFull, 0)} <em>km</em>
            </strong>
          </div>
          <div>
            <small>{t('充电效率')}</small>
            <strong>
              {formatPercent(chargeEfficiency, formatLocale)}
            </strong>
          </div>
          <div>
            <small>{t('近 {0} 天充电', days)}</small>
            <strong>
              {fmt(totalChargeCount, 0)}
            </strong>
          </div>
          <div>
            <small>{t('累计里程')}</small>
            <strong>
              {fmt(data.status.odometer, 0)} <em>km</em>
            </strong>
          </div>
        </div>
      </section>

      {/* 2. Compact 2-Column Insights: AC/DC Ratio + Charging Efficiency */}
      <div className="battery-insights-grid">
        <section className="panel battery-insight-card">
          <div className="battery-card-head">
            <span className="section-kicker">
              <Zap size={13} /> {t('快慢充结构')}{' '}
            </span>
            <span className="muted-badge">
              {t('近 {0} 天', days)} ·{' '}
              {countLabel('charges', totalChargeCount)}
            </span>
          </div>
          {totalChargeCount > 0 ? (
            <>
              <div
                className="battery-ratio-bar"
                aria-label={t('交流慢充与直流快充比例')}
              >
                {acPct > 0 && (
                  <span
                    className="battery-ratio-ac"
                    style={{ width: `${acPct}%` }}
                  />
                )}
                {dcPct > 0 && (
                  <span
                    className="battery-ratio-dc"
                    style={{ width: `${dcPct}%` }}
                  />
                )}
              </div>
              <div className="battery-ratio-legend">
                <div>
                  <span className="legend-dot is-ac" />
                  <span>{t('交流慢充')}</span>
                  <strong>{formatPercent(acPct, formatLocale)}</strong>
                  <small>
                    {countLabel('charges', acCount)} · {fmt(acEnergy, 0)} kWh
                  </small>
                </div>
                <div>
                  <span className="legend-dot is-dc" />
                  <span>{t('直流快充')}</span>
                  <strong>{formatPercent(dcPct, formatLocale)}</strong>
                  <small>
                    {countLabel('charges', dcCount)} · {fmt(dcEnergy, 0)} kWh
                  </small>
                </div>
              </div>
            </>
          ) : (
            <p
              className="subtle"
              style={{ margin: '10px 0 0', fontSize: '0.82rem' }}
            >
              {' '}
              {t('近 {0} 天暂无充电记录', days)}{' '}
            </p>
          )}
        </section>

        <section className="panel battery-insight-card">
          <div className="battery-card-head">
            <span className="section-kicker">
              <Gauge size={13} /> {t('充放电能效')}{' '}
            </span>
            <span className="muted-badge">{t('近 {0} 天', days)}</span>
          </div>
          <div className="battery-eff-list">
            <div className="battery-eff-row">
              <span>{t('常用充电区间')}</span>
              <strong>
                {avgStartSoc !== null && avgEndSoc !== null
                  ? `${formatPercent(avgStartSoc, formatLocale)} → ${formatPercent(avgEndSoc, formatLocale)}`
                  : '—'}
              </strong>
            </div>
            <div className="battery-eff-row">
              <span>{t('充入 / 电网用电')}</span>
              <strong>
                {addedSum > 0
                  ? `${fmt(addedSum, 0)} / ${fmt(usedSum, 0)} kWh`
                  : `${fmt(stats.energy, 0)} kWh`}
              </strong>
            </div>
            <div className="battery-eff-row">
              <span>{t('平均驾驶能耗')}</span>
              <strong>
                {stats.consumption !== null
                  ? `${fmt(stats.consumption, 1)} kWh/100`
                  : '—'}
              </strong>
            </div>
          </div>
        </section>
      </div>

      {/* 3. Full-Range Trend Chart (compact, BMS note tucked inside DetailHelp) */}
      <section className="panel battery-trend-card">
        <div className="battery-card-head">
          <div className="detail-module-title">
            <span className="section-kicker" style={{ margin: 0 }}>
              {' '}
              {t('满电额定续航趋势')}{' '}
            </span>
            <DetailHelp title={t('满电额定续航估算')}>
              {' '}
              {t(
                '使用充电结束电量 ≥ 50% 的记录按比例换算。这不是电池健康检测结果，温度、BMS 校准和充电结束电量都会影响估算，短期波动不能直接判断衰减。',
              )}{' '}
            </DetailHelp>
          </div>
          {periodMin !== null && periodMax !== null && (
            <span className="muted-badge">
              {fmt(periodMin, 0)} – {fmt(periodMax, 0)} km
            </span>
          )}
        </div>
        {history.length ? (
          <ChartContainer
            config={{
              range: {
                label: t('满电额定续航 km'),
                color: 'var(--chart-color)',
              },
            }}
            className="battery-chart battery-chart-compact"
          >
            <AreaChart
              data={history}
              margin={{ top: 8, right: 8, bottom: 0, left: -12 }}
            >
              <CartesianGrid vertical={false} strokeDasharray="3 6" />
              <XAxis
                dataKey="date"
                tickFormatter={(date: string) => dateLabel(date)}
                minTickGap={30}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                domain={['dataMin - 6', 'dataMax + 6']}
                axisLine={false}
                tickLine={false}
                tickFormatter={(value: number) => fmt(value, 0)}
              />
              <ChartTooltip
                content={<ChartTooltipContent labelFormatter={(label) => dateLabel(String(label))} />}
              />
              <Area
                dataKey="range"
                stroke="var(--chart-color)"
                fill="var(--chart-color)"
                fillOpacity={0.14}
                strokeWidth={2.2}
                dot={history.length === 1}
              />
            </AreaChart>
          </ChartContainer>
        ) : (
          <NoData title={t('还没有足够的充电记录')} />
        )}
      </section>

      {/* 4. Visual 2x2 TPMS + Hardware Status Strip */}
      <section className="panel battery-vehicle-card">
        <div className="battery-card-head">
          <span className="section-kicker">
            <Car size={14} /> {t('四轮胎压与车辆硬件')}{' '}
          </span>
          <span className="muted-badge">
            {data.status.version || t('版本未记录')}
          </span>
        </div>

        <div className="battery-tpms-grid">
          {tireLabels.map(({ pos, code }, i) => {
            const val = data.status.tires[i];
            const warn = val !== null && (val < 2.5 || val > 3.3);
            return (
              <div
                key={code}
                className={`battery-tpms-cell${warn ? ' is-warn' : ''}`}
              >
                <div className="battery-tpms-head">
                  <span>{pos}</span>
                  <small>{code}</small>
                </div>
                <strong>
                  {fmt(val, 1)} <em>bar</em>
                </strong>
                <span className="battery-tpms-time">
                  {telemetryLabel(
                    data.status.tireSources?.[i],
                    data.status.tiresRecordedAt?.[i],
                    t,
                    formatLocale,
                  )}
                </span>
              </div>
            );
          })}
        </div>

        <div className="battery-hw-strip">
          <div className="battery-hw-item">
            <small>
              <ShieldCheck size={12} /> {t('哨兵 / 锁车')}{' '}
            </small>
            <strong>
              {data.status.sentry == null
                ? t('哨兵未知')
                : data.status.sentry
                  ? t('哨兵已开')
                  : t('哨兵关闭')}
              {' · '}
              {data.status.locked == null
                ? t('锁车未知')
                : data.status.locked
                  ? t('已锁车')
                  : t('未锁车')}
            </strong>
          </div>
          <div className="battery-hw-item">
            <small>
              <Thermometer size={12} /> {t('车内 / 车外温度')}{' '}
            </small>
            <strong>
              {fmt(data.status.insideTemp, 0)}°C /{' '}
              {fmt(data.status.outsideTemp, 0)}°C
            </strong>
          </div>
        </div>
      </section>
    </div>
  );
}
