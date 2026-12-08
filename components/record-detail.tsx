'use client';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Line,
  LineChart,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from '@/components/ui/chart';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import { NoData } from './data-views';
import { TripMap } from './trip-map';
import { BatteryChart } from './drive-telemetry';
import { DetailHelp } from './detail-help';
import { ChartErrorBoundary } from './chart-error-boundary';
import { chargeCost } from '@/lib/electricity';
import { api, connectionMode, type Connection } from '@/lib/api';
import {
  dateLabel,
  fmt,
  type Drive,
  type Charge,
  type TrackPoint,
} from '@/lib/data';
import {
  demoDriveDetail,
  type DriveDetailData,
} from '@/lib/drive-detail';
import {
  isValidAmapKey,
  reverseGeocodeAmap,
  type MapProvider,
  type OsmStyle,
} from '@/lib/map-client';

export type Detail =
  | { type: 'drive'; record: Drive }
  | { type: 'charge'; record: Charge };

type CurvePoint = {
  date: string;
  power: number | null;
  battery: number | null;
};

type DriveChartTab = 'speed' | 'soc' | 'range' | 'heater';
type ChargeChartTab = 'power' | 'battery';

function demoTrack(record: Drive): TrackPoint[] {
  return Array.from({ length: 70 }, (_, i) => ({
    latitude: 31.205 + i * 0.0005 + Math.sin(i * 0.12) * 0.001,
    longitude: 121.45 + i * 0.0007 + Math.cos(i * 0.13) * 0.002,
    speed:
      i === 0 || i === 69
        ? 0
        : Math.round(Math.max(0, Math.sin(i * 0.13) * 30 + 38)),
    battery: 84 - i * 0.08,
    date: new Date(
      new Date(record.date).getTime() + (i * record.duration * 60000) / 69,
    ).toISOString(),
  }));
}

function demoCurve(record: Charge): CurvePoint[] {
  return Array.from({ length: 40 }, (_, i) => ({
    date: new Date(
      new Date(record.date).getTime() + (i * record.duration * 60000) / 39,
    ).toISOString(),
    power:
      record.duration > 100 ? (i === 39 ? 0 : 7) : Math.round(110 - i * 2.1),
    battery:
      (record.startBattery ?? 20) +
      (((record.endBattery ?? 80) - (record.startBattery ?? 20)) * i) / 39,
  }));
}

function timeRangeLabel(startIso: string, durationMin: number): string {
  const startLabel = dateLabel(startIso, true);
  const startMs = Date.parse(startIso);
  if (!Number.isFinite(startMs) || !Number.isFinite(durationMin) || durationMin <= 0) {
    return startLabel;
  }
  const endLabel = dateLabel(
    new Date(startMs + durationMin * 60000).toISOString(),
    true,
  );
  const endTime = endLabel.split(' ')[1] || endLabel;
  return `${startLabel} – ${endTime}`;
}

export type RecordDetailSharedProps = {
  detail: Detail | null;
  connection: Connection | null;
  carId: number;
  currency: string;
  electricityPrice: number | null;
  mapProvider?: MapProvider;
  osmStyle?: OsmStyle;
  amapKey?: string;
};

function RecordDetailBody({
  detail,
  connection,
  carId,
  currency,
  electricityPrice,
  mapProvider = 'osm',
  osmStyle = 'osm',
  amapKey = '',
}: RecordDetailSharedProps & { detail: Detail }) {
  const [driveChartTab, setDriveChartTab] = useState<DriveChartTab>('speed');
  const [chargeChartTab, setChargeChartTab] = useState<ChargeChartTab>('power');

  const isDrive = detail.type === 'drive';
  const driveRecord = isDrive ? detail.record : null;
  const chargeRecord = detail.type === 'charge' ? detail.record : null;

  const cost = chargeRecord ? chargeCost(chargeRecord, electricityPrice) : null;

  const query = useQuery({
    queryKey: [
      'detail',
      connection?.session,
      carId,
      detail.type,
      detail.record.id,
    ],
    queryFn: async ({ signal }): Promise<(TrackPoint | CurvePoint)[]> => {
      if (!connection)
        return detail.type === 'drive'
          ? demoTrack(detail.record)
          : demoCurve(detail.record);
      const path =
        detail.type === 'drive'
          ? `/cars/${carId}/drives/${detail.record.id}/track`
          : `/cars/${carId}/charges/${detail.record.id}/curve`;
      return (
        await api<{ points: (TrackPoint | CurvePoint)[] }>(
          connection,
          path,
          signal,
        )
      ).points;
    },
    staleTime: 60000,
    retry: false,
  });

  const driveTelemetryQuery = useQuery({
    queryKey: [
      'drive-telemetry',
      connection?.session,
      carId,
      driveRecord?.id,
    ],
    enabled: !!driveRecord,
    queryFn: ({ signal }) => {
      if (!driveRecord) return Promise.resolve(null);
      return connection
        ? api<DriveDetailData>(
            connection,
            `/cars/${carId}/drives/${driveRecord.id}/detail`,
            signal,
          )
        : Promise.resolve(demoDriveDetail(driveRecord));
    },
    staleTime: 60000,
    retry: false,
  });

  const drivePoints =
    isDrive && query.data ? (query.data as TrackPoint[]) : [];
  const shouldEnrichEndpoints =
    isDrive &&
    connectionMode(connection) === 'grafana' &&
    isValidAmapKey(amapKey) &&
    drivePoints.length >= 2;

  const amapEndpointsQuery = useQuery({
    queryKey: [
      'amap-endpoints',
      carId,
      driveRecord?.id,
      amapKey,
      drivePoints[0]?.latitude,
      drivePoints[0]?.longitude,
      drivePoints.at(-1)?.latitude,
      drivePoints.at(-1)?.longitude,
    ],
    enabled: shouldEnrichEndpoints,
    queryFn: async ({ signal }) => {
      const startPt = drivePoints[0];
      const endPt = drivePoints[drivePoints.length - 1];
      const [startLabel, endLabel] = await Promise.all([
        reverseGeocodeAmap(startPt, amapKey, signal),
        reverseGeocodeAmap(endPt, amapKey, signal),
      ]);
      return { startLabel, endLabel };
    },
    staleTime: 3600000,
    retry: false,
  });

  const telemetry = driveTelemetryQuery.data ?? null;
  const energy = telemetry?.energy ?? null;
  const battery = telemetry?.battery ?? null;

  // Derived drive metrics for the compact 3x2 telemetry bento grid
  const avgSpeed =
    driveRecord && driveRecord.duration > 0 && driveRecord.distance > 0
      ? driveRecord.distance / (driveRecord.duration / 60)
      : null;

  const netKwh = energy?.netKwh ?? driveRecord?.energy ?? null;
  const consumption =
    energy?.consumptionKwh100Km ??
    (driveRecord && driveRecord.energy !== null && driveRecord.distance > 0
      ? (driveRecord.energy / driveRecord.distance) * 100
      : null);
  const whPerKm = consumption !== null ? consumption * 10 : null;

  const socSeries = battery?.series.battery ?? [];
  const socStart =
    socSeries.length > 0
      ? socSeries[0].value
      : drivePoints.length > 0
        ? drivePoints[0].battery
        : null;
  const socEnd =
    socSeries.length > 0
      ? socSeries.at(-1)!.value
      : drivePoints.length > 0
        ? drivePoints.at(-1)!.battery
        : null;
  const socDelta =
    socStart !== null && socEnd !== null ? Math.round(socEnd - socStart) : null;

  const rangeSeries = battery?.series.ratedRange ?? [];
  const rangeStart = rangeSeries.length > 0 ? rangeSeries[0].value : null;
  const rangeEnd = rangeSeries.length > 0 ? rangeSeries.at(-1)!.value : null;
  const rangeDelta =
    rangeStart !== null && rangeEnd !== null ? rangeEnd - rangeStart : null;

  const coverageLabel =
    energy?.recoveryCoverage == null
      ? ''
      : energy.recoveryCoverage > 0 && energy.recoveryCoverage < 0.001
        ? '<0.1%'
        : `${fmt(energy.recoveryCoverage * 100, 0)}%`;

  // Derived charge metrics
  const chargeAvgPower =
    chargeRecord && chargeRecord.duration > 0 && chargeRecord.energy > 0
      ? chargeRecord.energy / (chargeRecord.duration / 60)
      : null;
  const chargeEff =
    chargeRecord &&
    chargeRecord.used !== null &&
    chargeRecord.used > 0 &&
    chargeRecord.energy > 0
      ? Math.min(100, Math.round((chargeRecord.energy / chargeRecord.used) * 100))
      : null;
  const chargeFast = chargeAvgPower !== null && chargeAvgPower >= 22;
  const chargeStartSoc = chargeRecord?.startBattery ?? null;
  const chargeEndSoc = chargeRecord?.endBattery ?? null;
  const chargeDeltaSoc =
    chargeStartSoc !== null && chargeEndSoc !== null
      ? chargeEndSoc - chargeStartSoc
      : null;

  return (
    <div className="sheet-body">
            {driveRecord ? (
              <>
                {/* 1. Compact Route Hero Strip */}
                <div className="detail-route-card">
                  <div className="detail-route-stops">
                    <div className="detail-stop">
                      <span className="detail-stop-dot is-start" />
                      <span className="detail-stop-text">{driveRecord.start}</span>
                    </div>
                    <div className="detail-stop">
                      <span className="detail-stop-dot is-end" />
                      <span className="detail-stop-text">{driveRecord.end}</span>
                    </div>
                  </div>
                  <div className="detail-route-hero-metric">
                    <strong>
                      {fmt(driveRecord.distance, 1)}
                      <em>km</em>
                    </strong>
                    <span>{fmt(driveRecord.duration, 0)} 分钟</span>
                  </div>
                </div>

                {amapEndpointsQuery.data &&
                  (amapEndpointsQuery.data.startLabel ||
                    amapEndpointsQuery.data.endLabel) && (
                    <p className="detail-amap-route">
                      高德道路：
                      {amapEndpointsQuery.data.startLabel || driveRecord.start}
                      <span> → </span>
                      {amapEndpointsQuery.data.endLabel || driveRecord.end}
                    </p>
                  )}

                {/* 2. Hero Interactive Map Right on First Screen */}
                {query.isPending ? (
                  <Skeleton className="h-52 w-full rounded-2xl mb-3" />
                ) : query.isError ? (
                  <div role="alert" className="error-message detail-alert">
                    {query.error.message}
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => query.refetch()}
                    >
                      重试
                    </Button>
                  </div>
                ) : drivePoints.length > 0 ? (
                  <TripMap
                    key={`${carId}-${driveRecord.id}-${mapProvider}-${osmStyle}`}
                    connection={connection}
                    carId={carId}
                    driveId={driveRecord.id}
                    points={drivePoints}
                    mapProvider={mapProvider}
                    osmStyle={osmStyle}
                    amapKey={amapKey}
                  />
                ) : null}

                {/* 3. Compact 3x2 Core Telemetry Bento Grid */}
                <div className="detail-kpi-grid" aria-label="核心行程数据">
                  <div className="detail-kpi-cell">
                    <small>平均能耗</small>
                    <strong>
                      {fmt(consumption, 1)}
                      <em>kWh/100</em>
                    </strong>
                    <span>
                      {whPerKm !== null ? `${fmt(whPerKm, 0)} Wh/km` : '暂无估算'}
                    </span>
                  </div>
                  <div className="detail-kpi-cell">
                    <small>
                      {energy?.netScope === 'partial' ? '片段净耗电' : '净耗电量'}
                    </small>
                    <strong>
                      {fmt(netKwh, 2)}
                      <em>kWh</em>
                    </strong>
                    <span>
                      {netKwh === null
                        ? '缺少采样'
                        : energy?.netMethod === 'power'
                          ? `功率积分${coverageLabel ? ` ${coverageLabel}` : ''}`
                          : '含动能回收'}
                    </span>
                  </div>
                  <div className="detail-kpi-cell">
                    <small>动能回收</small>
                    <strong className="is-good">
                      {energy?.recoveredKwh != null
                        ? `+${fmt(energy.recoveredKwh, 2)}`
                        : '—'}
                      <em>kWh</em>
                    </strong>
                    <span>
                      {energy?.recoveredKwh != null
                        ? `覆盖 ${coverageLabel || '完整'}`
                        : '未记录功率'}
                    </span>
                  </div>
                  <div className="detail-kpi-cell">
                    <small>电量变化</small>
                    <strong>
                      {socStart !== null && socEnd !== null
                        ? `${fmt(socStart, 0)}→${fmt(socEnd, 0)}%`
                        : '—'}
                    </strong>
                    <span>
                      {socDelta !== null
                        ? socDelta <= 0
                          ? `消耗 ${Math.abs(socDelta)}%`
                          : `增加 +${socDelta}%`
                        : '未记录 SOC'}
                    </span>
                  </div>
                  <div className="detail-kpi-cell">
                    <small>续航变化</small>
                    <strong>
                      {rangeDelta !== null
                        ? `${rangeDelta > 0 ? '+' : ''}${fmt(rangeDelta, 0)}`
                        : '—'}
                      <em>km</em>
                    </strong>
                    <span>
                      {rangeStart !== null && rangeEnd !== null
                        ? `${fmt(rangeStart, 0)} → ${fmt(rangeEnd, 0)} km`
                        : '未记录续航'}
                    </span>
                  </div>
                  <div className="detail-kpi-cell">
                    <small>最高车速</small>
                    <strong>
                      {fmt(driveRecord.speedMax, 0)}
                      <em>km/h</em>
                    </strong>
                    <span>
                      {avgSpeed !== null
                        ? `均速 ${fmt(avgSpeed, 0)} km/h`
                        : '—'}
                    </span>
                  </div>
                </div>

                {/* 4. Unified Tabbed Telemetry Curves Card */}
                <section className="detail-chart-card" aria-label="行程曲线分析">
                  <div className="detail-chart-card-head">
                    <div
                      className="detail-chart-tabs"
                      role="tablist"
                      aria-label="选择行程曲线"
                    >
                      {(
                        [
                          ['speed', '车速'],
                          ['soc', '电量'],
                          ['range', '续航'],
                          ['heater', '加热'],
                        ] as const
                      ).map(([id, label]) => (
                        <button
                          key={id}
                          type="button"
                          role="tab"
                          aria-selected={driveChartTab === id}
                          className={driveChartTab === id ? 'is-active' : ''}
                          onClick={() => setDriveChartTab(id)}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                    <DetailHelp title="行程指标口径">
                      净耗电优先按起止额定续航差 × 车辆能耗系数估算，缺失时回退原始功率时间积分；动能回收统计有效负功率片段。电池曲线按历史采样绘制，超过 3 分钟无记录区间留空。
                    </DetailHelp>
                  </div>

                  {driveChartTab === 'speed' && (
                    query.isPending ? (
                      <Skeleton className="h-44 w-full rounded-xl" />
                    ) : drivePoints.length > 0 ? (
                      <ChartContainer
                        className="detail-chart detail-chart-compact"
                        config={{
                          speed: {
                            label: '车速 km/h',
                            color: 'var(--chart-color)',
                          },
                        }}
                      >
                        <AreaChart
                          data={drivePoints}
                          margin={{ top: 8, right: 10, bottom: 0, left: 0 }}
                        >
                          <CartesianGrid vertical={false} strokeDasharray="3 6" />
                          <XAxis
                            dataKey="date"
                            tickFormatter={(v) =>
                              dateLabel(v, true).split(' ')[1] || dateLabel(v, true)
                            }
                            minTickGap={40}
                            axisLine={false}
                            tickLine={false}
                          />
                          <YAxis axisLine={false} tickLine={false} width={34} />
                          <ChartTooltip
                            labelFormatter={(v) => dateLabel(String(v), true)}
                            content={<ChartTooltipContent />}
                          />
                          <Area
                            dataKey="speed"
                            stroke="var(--chart-color)"
                            fill="var(--chart-color)"
                            fillOpacity={0.14}
                            strokeWidth={2}
                            isAnimationActive={false}
                          />
                        </AreaChart>
                      </ChartContainer>
                    ) : (
                      <NoData title="该行程没有车速采样数据" />
                    )
                  )}

                  {driveChartTab !== 'speed' &&
                    (driveTelemetryQuery.isPending ? (
                      <Skeleton className="h-44 w-full rounded-xl" />
                    ) : driveTelemetryQuery.isError ? (
                      <div role="alert" className="error-message detail-alert">
                        电池曲线加载失败：{driveTelemetryQuery.error.message}
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => driveTelemetryQuery.refetch()}
                        >
                          重试
                        </Button>
                      </div>
                    ) : battery ? (
                      <ChartErrorBoundary
                        key={`${carId}-${driveRecord.id}-${driveChartTab}`}
                        title={
                          driveChartTab === 'soc'
                            ? '电量变化（%）'
                            : driveChartTab === 'range'
                              ? '续航变化（km）'
                              : '电池加热状态'
                        }
                      >
                        <BatteryChart
                          title={
                            driveChartTab === 'soc'
                              ? '电量变化（%）'
                              : driveChartTab === 'range'
                                ? '续航变化（km）'
                                : '电池加热状态'
                          }
                          fields={
                            driveChartTab === 'soc'
                              ? ['battery', 'usableBattery']
                              : driveChartTab === 'range'
                                ? ['ratedRange', 'estimatedRange']
                                : ['heater']
                          }
                          data={battery}
                          unit={
                            driveChartTab === 'soc'
                              ? '%'
                              : driveChartTab === 'range'
                                ? 'km'
                                : 'state'
                          }
                        />
                      </ChartErrorBoundary>
                    ) : (
                      <NoData title="该行程没有电池采样数据" />
                    ))}
                </section>
              </>
            ) : chargeRecord ? (
              <>
                {/* Charge Hero Card + Visual SOC Progress */}
                <div className="detail-route-card is-charge">
                  <div className="detail-charge-head">
                    <div>
                      <strong className="detail-charge-loc">
                        {chargeRecord.location}
                      </strong>
                      <span
                        className={`detail-charge-type ${chargeFast ? 'is-fast' : ''}`}
                      >
                        {chargeFast ? '直流快充' : '交流慢充'}
                      </span>
                    </div>
                    <div className="detail-route-hero-metric">
                      <strong className="is-good">
                        +{fmt(chargeRecord.energy, 1)}
                        <em>kWh</em>
                      </strong>
                      <span>
                        {cost?.value == null
                          ? '费用未记录'
                          : `${currency}${fmt(cost.value, 2)}${cost.estimated ? ' · 估' : ''}`}
                      </span>
                    </div>
                  </div>
                  {chargeStartSoc !== null && chargeEndSoc !== null && (
                    <div className="detail-charge-soc-bar">
                      <div className="detail-charge-soc-meta">
                        <span>{fmt(chargeStartSoc, 0)}%</span>
                        <strong>
                          {fmt(chargeEndSoc, 0)}%
                          {chargeDeltaSoc !== null && chargeDeltaSoc >= 0
                            ? ` (+${fmt(chargeDeltaSoc, 0)}%)`
                            : ''}
                        </strong>
                      </div>
                      <div className="detail-soc-track">
                        <div
                          className="detail-soc-fill"
                          style={{
                            left: `${Math.max(0, Math.min(100, chargeStartSoc))}%`,
                            width: `${Math.max(3, Math.min(100 - chargeStartSoc, (chargeEndSoc ?? 0) - chargeStartSoc))}%`,
                          }}
                        />
                      </div>
                    </div>
                  )}
                </div>

                {/* 3x2 Charge Bento Grid */}
                <div className="detail-kpi-grid" aria-label="核心充电数据">
                  <div className="detail-kpi-cell">
                    <small>充入电量</small>
                    <strong className="is-good">
                      +{fmt(chargeRecord.energy, 1)}
                      <em>kWh</em>
                    </strong>
                    <span>电池实收</span>
                  </div>
                  <div className="detail-kpi-cell">
                    <small>电网用电</small>
                    <strong>
                      {fmt(chargeRecord.used, 1)}
                      <em>kWh</em>
                    </strong>
                    <span>
                      {chargeEff !== null ? `效率 ${chargeEff}%` : '含损耗'}
                    </span>
                  </div>
                  <div className="detail-kpi-cell">
                    <small>平均功率</small>
                    <strong>
                      {fmt(chargeAvgPower, 1)}
                      <em>kW</em>
                    </strong>
                    <span>{chargeFast ? '直流快充' : '交流慢充'}</span>
                  </div>
                  <div className="detail-kpi-cell">
                    <small>充电时长</small>
                    <strong>
                      {fmt(chargeRecord.duration, 0)}
                      <em>分钟</em>
                    </strong>
                    <span>{fmt(chargeRecord.duration / 60, 1)} 小时</span>
                  </div>
                  <div className="detail-kpi-cell">
                    <small>充电费用</small>
                    <strong>
                      {cost?.value == null
                        ? '—'
                        : `${currency}${fmt(cost.value, 2)}`}
                    </strong>
                    <span>
                      {cost?.estimated
                        ? `估算 · ${currency}${electricityPrice}/度`
                        : '已记录'}
                    </span>
                  </div>
                  <div className="detail-kpi-cell">
                    <small>折合单价</small>
                    <strong>
                      {cost?.value != null && chargeRecord.energy > 0
                        ? `${currency}${fmt(cost.value / chargeRecord.energy, 2)}`
                        : '—'}
                      <em>/度</em>
                    </strong>
                    <span>按充入折算</span>
                  </div>
                </div>

                {/* Unified Tabbed Charge Curves Card */}
                <section className="detail-chart-card" aria-label="充电曲线">
                  <div className="detail-chart-card-head">
                    <div
                      className="detail-chart-tabs"
                      role="tablist"
                      aria-label="选择充电曲线"
                    >
                      {(
                        [
                          ['power', '充电功率'],
                          ['battery', '电量变化'],
                        ] as const
                      ).map(([id, label]) => (
                        <button
                          key={id}
                          type="button"
                          role="tab"
                          aria-selected={chargeChartTab === id}
                          className={chargeChartTab === id ? 'is-active' : ''}
                          onClick={() => setChargeChartTab(id)}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>
                  {query.isPending ? (
                    <Skeleton className="h-44 w-full rounded-xl" />
                  ) : query.isError ? (
                    <div role="alert" className="error-message detail-alert">
                      {query.error.message}
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => query.refetch()}
                      >
                        重试
                      </Button>
                    </div>
                  ) : query.data?.length ? (
                    chargeChartTab === 'power' ? (
                      <ChartContainer
                        className="detail-chart detail-chart-compact"
                        config={{
                          power: {
                            label: '功率 kW',
                            color: 'var(--chart-color)',
                          },
                        }}
                      >
                        <AreaChart
                          data={query.data}
                          margin={{ top: 8, right: 10, bottom: 0, left: 0 }}
                        >
                          <CartesianGrid vertical={false} strokeDasharray="3 6" />
                          <XAxis
                            dataKey="date"
                            tickFormatter={(v) =>
                              dateLabel(v, true).split(' ')[1] || dateLabel(v, true)
                            }
                            minTickGap={40}
                            axisLine={false}
                            tickLine={false}
                          />
                          <YAxis axisLine={false} tickLine={false} width={34} />
                          <ChartTooltip
                            labelFormatter={(v) => dateLabel(String(v), true)}
                            content={<ChartTooltipContent />}
                          />
                          <Area
                            dataKey="power"
                            stroke="var(--chart-color)"
                            fill="var(--chart-color)"
                            fillOpacity={0.14}
                            strokeWidth={2}
                            isAnimationActive={false}
                          />
                        </AreaChart>
                      </ChartContainer>
                    ) : (
                      <ChartContainer
                        className="detail-chart detail-chart-compact"
                        config={{
                          battery: {
                            label: '电量 %',
                            color: 'var(--battery-color)',
                          },
                        }}
                      >
                        <LineChart
                          data={query.data}
                          margin={{ top: 8, right: 10, bottom: 0, left: 0 }}
                        >
                          <CartesianGrid vertical={false} strokeDasharray="3 6" />
                          <XAxis
                            dataKey="date"
                            tickFormatter={(v) =>
                              dateLabel(v, true).split(' ')[1] || dateLabel(v, true)
                            }
                            minTickGap={40}
                            axisLine={false}
                            tickLine={false}
                          />
                          <YAxis
                            domain={[0, 100]}
                            axisLine={false}
                            tickLine={false}
                            width={34}
                          />
                          <ChartTooltip
                            labelFormatter={(v) => dateLabel(String(v), true)}
                            content={<ChartTooltipContent />}
                          />
                          <Line
                            dataKey="battery"
                            stroke="var(--battery-color)"
                            dot={false}
                            strokeWidth={2.5}
                            isAnimationActive={false}
                          />
                        </LineChart>
                      </ChartContainer>
                    )
                  ) : (
                    <NoData title="该记录没有详细采样数据" />
                  )}
                </section>
              </>
            ) : null}
    </div>
  );
}

export function RecordDetail({
  detail,
  onClose,
  ...rest
}: RecordDetailSharedProps & {
  onClose: () => void;
}) {
  const isDrive = detail?.type === 'drive';
  const r = detail?.record;

  return (
    <Sheet open={!!detail} onOpenChange={(v) => !v && onClose()}>
      <SheetContent className="record-sheet">
        <SheetHeader>
          <SheetTitle>
            {isDrive ? '行程详情' : '充电详情'}
            {!rest.connection && (
              <span className="demo-pill detail-demo">演示</span>
            )}
          </SheetTitle>
          <SheetDescription>
            {r ? timeRangeLabel(r.date, r.duration) : ''}
          </SheetDescription>
        </SheetHeader>

        {detail && (
          <RecordDetailBody
            key={`${detail.type}-${detail.record.id}`}
            detail={detail}
            {...rest}
          />
        )}
      </SheetContent>
    </Sheet>
  );
}

export function RecordDetailPane({
  detail,
  kind,
  ...rest
}: RecordDetailSharedProps & {
  kind: 'drives' | 'charges';
}) {
  if (!detail) {
    return (
      <div className="split-detail-empty">
        <NoData
          title={kind === 'drives' ? '选择一段行程查看详情' : '选择一次充电查看详情'}
          note={
            kind === 'drives'
              ? '点击左侧行程卡片，在此处并排展示轨迹地图、能耗卡片与实时曲线。'
              : '点击左侧充电卡片，在此处并排展示功率与电量变化曲线。'
          }
        />
      </div>
    );
  }

  const isDrive = detail.type === 'drive';
  const r = detail.record;

  return (
    <div className="split-detail-pane">
      <header className="split-detail-header">
        <div className="split-detail-title-row">
          <h2>{isDrive ? '行程详情' : '充电详情'}</h2>
          {!rest.connection && (
            <span className="demo-pill detail-demo">演示</span>
          )}
        </div>
        <p className="split-detail-time">
          {timeRangeLabel(r.date, r.duration)}
        </p>
      </header>
      <RecordDetailBody
        key={`${detail.type}-${detail.record.id}`}
        detail={detail}
        {...rest}
      />
    </div>
  );
}
