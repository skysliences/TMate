'use client';
import { chargeCost } from '@/lib/electricity';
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
import { DriveTelemetry } from './drive-telemetry';
import { DetailHelp } from './detail-help';
import { api, connectionMode, type Connection } from '@/lib/api';
import {
  dateLabel,
  fmt,
  type Drive,
  type Charge,
  type TrackPoint,
} from '@/lib/data';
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

export function RecordDetail({
  detail,
  onClose,
  connection,
  carId,
  currency,
  electricityPrice,
  mapProvider = 'osm',
  osmStyle = 'voyager',
  amapKey = '',
}: {
  detail: Detail | null;
  onClose: () => void;
  connection: Connection | null;
  carId: number;
  currency: string;
  electricityPrice: number | null;
  mapProvider?: MapProvider;
  osmStyle?: OsmStyle;
  amapKey?: string;
}) {
  const cost =
    detail?.type === 'charge'
      ? chargeCost(detail.record, electricityPrice)
      : null;
  const query = useQuery({
    queryKey: [
      'detail',
      connection?.session,
      carId,
      detail?.type,
      detail?.record.id,
    ],
    enabled: !!detail,
    queryFn: async ({ signal }): Promise<(TrackPoint | CurvePoint)[]> => {
      if (!detail) return [];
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

  const drivePoints =
    detail?.type === 'drive' && query.data
      ? (query.data as TrackPoint[])
      : [];
  const shouldEnrichEndpoints =
    detail?.type === 'drive' &&
    connectionMode(connection) === 'grafana' &&
    isValidAmapKey(amapKey) &&
    drivePoints.length >= 2;

  const amapEndpointsQuery = useQuery({
    queryKey: [
      'amap-endpoints',
      carId,
      detail?.record.id,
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

  const r = detail?.record;
  return (
    <Sheet open={!!detail} onOpenChange={(v) => !v && onClose()}>
      <SheetContent className="record-sheet">
        <SheetHeader>
          <SheetTitle>
            {detail?.type === 'drive' ? '行程详情' : '充电详情'}
            {!connection && (
              <span className="demo-pill detail-demo">演示数据</span>
            )}
          </SheetTitle>
          <SheetDescription>
            {r ? dateLabel(r.date, true) : ''}
          </SheetDescription>
        </SheetHeader>
        {detail && (
          <div className="sheet-body">
            {detail.type === 'drive' ? (
              <>
                <h2 className="detail-route">
                  {detail.record.start}
                  <span>→</span>
                  {detail.record.end}
                </h2>
                {amapEndpointsQuery.data &&
                  (amapEndpointsQuery.data.startLabel ||
                    amapEndpointsQuery.data.endLabel) && (
                    <p className="detail-amap-route">
                      高德道路：{amapEndpointsQuery.data.startLabel || detail.record.start}
                      <span> → </span>
                      {amapEndpointsQuery.data.endLabel || detail.record.end}
                    </p>
                  )}
                <div className="detail-stats drive-summary-stats">
                  <div>
                    <small>里程</small>
                    <strong>
                      {fmt(detail.record.distance)}
                      <em>km</em>
                    </strong>
                  </div>
                  <div>
                    <small>时长</small>
                    <strong>
                      {fmt(detail.record.duration, 0)}
                      <em>分钟</em>
                    </strong>
                  </div>
                  <div>
                    <small>最高车速</small>
                    <strong>
                      {fmt(detail.record.speedMax, 0)}
                      <em>km/h</em>
                    </strong>
                  </div>
                </div>
                <DriveTelemetry
                  key={`${carId}-${detail.record.id}`}
                  record={detail.record}
                  connection={connection}
                  carId={carId}
                />
              </>
            ) : (
              <>
                <h2 className="detail-route">{detail.record.location}</h2>
                <div className="detail-stats">
                  <div>
                    <small>充入电量</small>
                    <strong>
                      {fmt(detail.record.energy)}
                      <em>kWh</em>
                    </strong>
                  </div>
                  <div>
                    <small>电网用电量</small>
                    <strong>
                      {fmt(detail.record.used)}
                      <em>kWh</em>
                    </strong>
                  </div>
                  <div>
                    <small>充电费用{cost?.estimated ? ' · 估算' : ''}</small>
                    <strong>
                      {cost?.value == null
                        ? '未记录'
                        : `${currency} ${fmt(cost.value, 2)}`}
                    </strong>
                    {cost?.estimated && (
                      <small>
                        按{cost.basis === 'grid' ? '电网用电量' : '充入电量'} ×{' '}
                        {currency} {electricityPrice} / kWh
                      </small>
                    )}
                  </div>
                  <div>
                    <small>充电时长</small>
                    <strong>
                      {fmt(detail.record.duration, 0)}
                      <em>分钟</em>
                    </strong>
                  </div>
                </div>
                <p className="charge-summary">
                  电量 {fmt(detail.record.startBattery, 0)}% →{' '}
                  {fmt(detail.record.endBattery, 0)}%
                </p>
              </>
            )}
            {query.isPending ? (
              <Skeleton className="h-60 w-full" />
            ) : query.isError ? (
              <div role="alert" className="error-message">
                {query.error.message}
                <Button variant="outline" onClick={() => query.refetch()}>
                  重试
                </Button>
              </div>
            ) : query.data?.length ? (
              <>
                {detail.type === 'drive' && (
                  <TripMap
                    key={`${carId}-${detail.record.id}-${mapProvider}-${osmStyle}`}
                    connection={connection}
                    carId={carId}
                    driveId={detail.record.id}
                    points={drivePoints}
                    mapProvider={mapProvider}
                    osmStyle={osmStyle}
                    amapKey={amapKey}
                  />
                )}
                <h3 className="detail-chart-title detail-module-title">
                  {detail.type === 'drive' ? '车速变化' : '充电功率'}
                  {detail.type === 'drive' && (
                    <DetailHelp title="车速变化">
                      按本次行程有效定位采样中的车速绘制，不代表当前车速。长行程会抽样以控制数据量。
                    </DetailHelp>
                  )}
                </h3>
                <ChartContainer
                  className="detail-chart"
                  config={
                    detail.type === 'drive'
                      ? {
                          speed: {
                            label: '车速 km/h',
                            color: 'var(--chart-color)',
                          },
                        }
                      : {
                          power: {
                            label: '功率 kW',
                            color: 'var(--chart-color)',
                          },
                        }
                  }
                >
                  <AreaChart data={query.data}>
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
                    <YAxis axisLine={false} tickLine={false} width={35} />
                    <ChartTooltip
                      labelFormatter={(v) => dateLabel(String(v), true)}
                      content={<ChartTooltipContent />}
                    />
                    <Area
                      dataKey={detail.type === 'drive' ? 'speed' : 'power'}
                      stroke="var(--chart-color)"
                      fill="var(--chart-color)"
                      fillOpacity={0.12}
                      strokeWidth={2}
                    />
                  </AreaChart>
                </ChartContainer>
                {detail.type === 'charge' && (
                  <>
                    <h3 className="detail-chart-title">电量变化</h3>
                    <ChartContainer
                      className="detail-chart"
                      config={{
                        battery: {
                          label: '电量 %',
                          color: 'var(--battery-color)',
                        },
                      }}
                    >
                      <LineChart data={query.data}>
                        <CartesianGrid vertical={false} strokeDasharray="3 6" />
                        <XAxis dataKey="date" hide />
                        <YAxis domain={[0, 100]} width={35} />
                        <ChartTooltip
                          labelFormatter={(v) => dateLabel(String(v), true)}
                          content={<ChartTooltipContent />}
                        />
                        <Line
                          dataKey="battery"
                          stroke="var(--battery-color)"
                          dot={false}
                          strokeWidth={2}
                        />
                      </LineChart>
                    </ChartContainer>
                  </>
                )}
              </>
            ) : (
              <NoData title="该记录没有详细采样数据" />
            )}
            {detail.type === 'charge' && (
              <p className="note">
                电网用电与充入电量可能不同，差额包括充电过程中的损耗。
              </p>
            )}
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
