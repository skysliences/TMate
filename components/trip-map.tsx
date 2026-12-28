'use client';
import { harmonyRoute, huaweiMapName } from '@/lib/harmony-map';
import { useEffect } from 'react';
import { harmonyNotify } from '@/lib/harmony-bridge';
import { harmony } from '@/lib/harmony-distribution';
import { useI18n } from '@/lib/i18n';
import { translateDisplayError } from '@/lib/localized-errors';
import {
  formatAmapAddress,
  CloudMapUnavailableError,
  cloudMapUnavailableMessage,
} from '@/lib/map-i18n';
import {
  useId,
  useMemo,
  useRef,
  useState,
  type PointerEvent,
} from 'react';
import { useQuery } from '@tanstack/react-query';
import { Minus, Plus, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { DetailHelp } from '@/components/detail-help';
import {
  api,
  connectionMode,
  isTmateCloudConnection,
  type Connection,
} from '@/lib/api';
import type { TrackPoint } from '@/lib/data';
import {
  MAP_HEIGHT,
  MAP_WIDTH,
  buildAmapStaticFrame,
  buildAmapGeometry,
  buildOsmMapFrame,
  isValidAmapKey,
  reverseGeocodeAmap,
  type MapProvider,
  type OsmStyle,
} from '@/lib/map-client';

type ServerMapFrame = {
  image: string;
  width: number;
  height: number;
  path: string;
  start: [number, number];
  end: [number, number];
  zoom: number;
  pointCount: number;
};

type TripBasemapProps = {
  connection: Connection | null;
  carId: number;
  driveId: number;
  points: TrackPoint[];
  mapProvider?: MapProvider;
  osmStyle?: OsmStyle;
  amapKey?: string;
};

export function TripMap({
  startLabel,
  endLabel,
  ...props
}: TripBasemapProps & { startLabel: string; endLabel: string }) {
  const { connection, carId, driveId, points, amapKey = '' } = props;
  const { language, formatLocale, t } = useI18n();
  const shouldEnrichEndpoints =
    connectionMode(connection) === 'grafana' &&
    isValidAmapKey(amapKey) &&
    points.length >= 2;

  const amapEndpointsQuery = useQuery({
    queryKey: [
      'amap-endpoints',
      carId,
      driveId,
      amapKey,
      points[0]?.latitude,
      points[0]?.longitude,
      points.at(-1)?.latitude,
      points.at(-1)?.longitude,
    ],
    enabled: shouldEnrichEndpoints,
    queryFn: async ({ signal }) => {
      const startPt = points[0];
      const endPt = points[points.length - 1];
      const [startAddress, endAddress] = await Promise.all([
        reverseGeocodeAmap(startPt, amapKey, signal),
        reverseGeocodeAmap(endPt, amapKey, signal),
      ]);
      return { startAddress, endAddress };
    },
    staleTime: 3600000,
    retry: false,
  });

  const startAddress = amapEndpointsQuery.data?.startAddress;
  const endAddress = amapEndpointsQuery.data?.endAddress;

  return (
    <>
      {(startAddress || endAddress) && (
        <p className="detail-amap-route">
          {t('高德道路：')}{' '}
          {startAddress
            ? formatAmapAddress(startAddress, language, formatLocale)
            : startLabel}
          <span> → </span>
          {endAddress
            ? formatAmapAddress(endAddress, language, formatLocale)
            : endLabel}
        </p>
      )}

      <TripBasemap {...props} />
    </>
  );
}

function TripBasemap({
  connection,
  carId,
  driveId,
  points,
  mapProvider = 'osm',
  osmStyle = 'voyager',
  amapKey = '',
}: TripBasemapProps) {
  const { language, t } = useI18n();
  const clipId = useId();
  const canvasRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    baseDx: number;
    baseDy: number;
  } | null>(null);

  const [focus, setFocus] = useState<'route' | 'start' | 'end'>('route');
  const [zoomDelta, setZoomDelta] = useState(0);
  const [pan, setPan] = useState({ dx: 0, dy: 0 });
  const [dragging, setDragging] = useState(false);
  const [fallbackToDefault, setFallbackToDefault] = useState(false);
  const [failedTiles, setFailedTiles] = useState<Record<string, boolean>>({});
  const [amapImageFailed, setAmapImageFailed] = useState(false);

  const mode = connectionMode(connection);
  const usingTmateCloud = isTmateCloudConnection(connection);
  const hasUserAmap = isValidAmapKey(amapKey);
  const canUseServerMap = !!connection && mode !== 'grafana';

  // Priority:
  // 1) Connected to tmate.cloud -> always use server-amap backed by the cloud server's configured AMap key.
  // 2) If user explicitly chose AMap and provided their own key -> client-side AMap staticmap.
  // 3) If user explicitly chose AMap without local key and connected to server/SaaS -> server /map endpoint.
  // 4) Default -> native Huawei Map Kit on HarmonyOS, open tiles elsewhere.
  const defaultEngine = harmony ? 'huawei' : 'osm';
  const activeEngine =
    !fallbackToDefault && (usingTmateCloud || mapProvider === 'amap')
      ? usingTmateCloud
        ? 'server-amap'
        : hasUserAmap
          ? 'client-amap'
          : canUseServerMap
            ? 'server-amap'
            : defaultEngine
      : defaultEngine;

  const serverQuery = useQuery({
    queryKey: [
      'trip-map',
      connection?.base,
      connection?.session,
      carId,
      driveId,
      focus,
      zoomDelta,
    ],
    enabled: activeEngine === 'server-amap' && !!connection,
    queryFn: ({ signal }) =>
      api<ServerMapFrame>(
        connection!,
        `/cars/${carId}/drives/${driveId}/map?focus=${focus}&zoom=${zoomDelta}`,
        signal,
      ),
    retry: false,
    staleTime: 300000,
    gcTime: 300000,
  });

  const osmFrame = useMemo(
    () =>
      !harmony && activeEngine === 'osm'
        ? buildOsmMapFrame(points, focus, zoomDelta, osmStyle, pan)
        : null,
    [activeEngine, points, focus, zoomDelta, osmStyle, pan],
  );

  const clientAmapFrame = useMemo(
    () =>
      activeEngine === 'client-amap'
        ? buildAmapStaticFrame(points, amapKey, focus, zoomDelta)
        : null,
    [activeEngine, points, amapKey, focus, zoomDelta],
  );

  function resetView(nextFocus: 'route' | 'start' | 'end' = 'route') {
    setFocus(nextFocus);
    setZoomDelta(0);
    setPan({ dx: 0, dy: 0 });
    setAmapImageFailed(false);
  }

  function handlePointerDown(event: PointerEvent<HTMLDivElement>) {
    if (activeEngine !== 'osm' || event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      baseDx: pan.dx,
      baseDy: pan.dy,
    };
    setDragging(true);
  }

  function handlePointerMove(event: PointerEvent<HTMLDivElement>) {
    const drag = dragRef.current;
    const canvas = canvasRef.current;
    if (!drag || drag.pointerId !== event.pointerId || !canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const scaleX = MAP_WIDTH / rect.width;
    const scaleY = MAP_HEIGHT / rect.height;
    setPan({
      dx: drag.baseDx + (event.clientX - drag.startX) * scaleX,
      dy: drag.baseDy + (event.clientY - drag.startY) * scaleY,
    });
  }

  function handlePointerUp(event: PointerEvent<HTMLDivElement>) {
    if (dragRef.current?.pointerId === event.pointerId) {
      dragRef.current = null;
      setDragging(false);
    }
  }

  const currentZoom =
    activeEngine === 'osm'
      ? (osmFrame?.zoom ?? 14)
      : activeEngine === 'client-amap'
        ? (clientAmapFrame?.zoom ?? 14)
        : (serverQuery.data?.zoom ?? 14);
  const maxZoom = activeEngine === 'osm' ? 18 : 17;
  const maxDelta = activeEngine === 'osm' ? 6 : 4;
  const minDelta = activeEngine === 'osm' ? -5 : -2;
  const busy = activeEngine === 'server-amap' && serverQuery.isFetching;

  if (activeEngine === 'huawei') {
    return (
      <HarmonyTripMap
        points={points}
        needsKey={
          mapProvider === 'amap' &&
          !fallbackToDefault &&
          !hasUserAmap &&
          !canUseServerMap
        }
        onAmap={
          fallbackToDefault
            ? () => {
                setFallbackToDefault(false);
                setAmapImageFailed(false);
                if (usingTmateCloud || !hasUserAmap) void serverQuery.refetch();
              }
            : undefined
        }
      />
    );
  }
  const isAmap = activeEngine !== 'osm';
  const badgeText =
    activeEngine === 'osm'
      ? osmStyle === 'osm'
        ? 'OpenStreetMap'
        : t('开源底图')
      : activeEngine === 'client-amap'
        ? t('高德 · 自填 Key')
        : usingTmateCloud
          ? t('高德 · 云托管')
          : t('高德 · 服务端');

  return (
    <section
      className="trip-map"
      aria-label={isAmap ? t('高德行程地图') : t('开源底图行程地图')}
    >
      <div className="trip-map-toolbar">
        <h3 className="detail-module-title">
          {' '}
          {t('行程地图')}{' '}
          <DetailHelp title={t('行程地图')}>
            {isAmap
              ? t(
                  '高德地图底图，蓝点为起点、深色点为终点，北向上。轨迹在本地从 WGS-84 转换到高德 GCJ-02 坐标系后叠加，不修改原始坐标，也不是导航规划路线。',
                )
              : t(
                  '开源街道底图（WGS-84 原始坐标直接对齐，免 Key），蓝点为起点、深色点为终点，北向上。支持拖动平移、缩放以及起终点定位；你也可在设置中填写高德 Web Key 切换高德中文底图。',
                )}
          </DetailHelp>
          <span className="detail-module-badge">{badgeText}</span>
        </h3>
        <div>
          <Button
            variant="outline"
            size="icon"
            aria-label={t('缩小地图')}
            disabled={busy || zoomDelta <= minDelta || currentZoom <= 3}
            onClick={() => {
              setZoomDelta((z) => z - 1);
              setAmapImageFailed(false);
            }}
          >
            <Minus size={18} />
          </Button>
          <Button
            variant="outline"
            size="icon"
            aria-label={t('放大地图')}
            disabled={busy || zoomDelta >= maxDelta || currentZoom >= maxZoom}
            onClick={() => {
              setZoomDelta((z) => z + 1);
              setAmapImageFailed(false);
            }}
          >
            <Plus size={18} />
          </Button>
          <Button
            variant="outline"
            size="icon"
            aria-label={t('显示完整行程')}
            disabled={busy}
            onClick={() => resetView('route')}
          >
            <RotateCcw size={17} />
          </Button>
        </div>
      </div>

      <div
        ref={canvasRef}
        className={`trip-map-canvas${activeEngine === 'osm' ? ' is-pannable' : ''}${dragging ? ' is-dragging' : ''}`}
        aria-busy={busy}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
      >
        {activeEngine === 'server-amap' ? (
          serverQuery.isPending ? (
            <Skeleton className="h-full w-full" />
          ) : serverQuery.isError ? (
            <div className="trip-map-error" role="alert">
              <p>
                {serverQuery.error instanceof CloudMapUnavailableError
                  ? cloudMapUnavailableMessage(language)
                  : translateDisplayError(serverQuery.error, language, t)}
              </p>
              <div className="trip-map-error-actions">
                <Button variant="outline" onClick={() => serverQuery.refetch()}>
                  {' '}
                  {t('重试高德')}{' '}
                </Button>
                <Button
                  variant="outline"
                  onClick={() => setFallbackToDefault(true)}
                >
                  {' '}
                  {harmony ? huaweiMapName(language) : t('使用开源底图')}{' '}
                </Button>
              </div>
            </div>
          ) : (
            serverQuery.data && (
              <>
                {/* oxlint-disable-next-line next/no-img-element -- Private data URL; no public image optimizer or Next server exists in the native build. */}
                <img
                  src={serverQuery.data.image}
                  alt={t('高德街道地图底图')}
                  width={serverQuery.data.width}
                  height={serverQuery.data.height}
                  draggable={false}
                />
                <RouteSvgOverlay
                  clipId={clipId}
                  width={serverQuery.data.width}
                  height={serverQuery.data.height}
                  clipBottom={32}
                  path={serverQuery.data.path}
                  start={serverQuery.data.start}
                  end={serverQuery.data.end}
                />
              </>
            )
          )
        ) : activeEngine === 'client-amap' ? (
          !clientAmapFrame ? (
            <div className="trip-map-error">
              <p>{t('这段行程没有有效的定位记录')}</p>
            </div>
          ) : amapImageFailed ? (
            <div className="trip-map-error" role="alert">
              <p>
                {t('高德底图加载失败，请检查设置中的高德 Web Key 权限或配额。')}
              </p>
              <div className="trip-map-error-actions">
                <Button
                  variant="outline"
                  onClick={() => setAmapImageFailed(false)}
                >
                  {' '}
                  {t('重试')}{' '}
                </Button>
                <Button
                  variant="outline"
                  onClick={() => setFallbackToDefault(true)}
                >
                  {' '}
                  {harmony ? huaweiMapName(language) : t('改用开源底图')}{' '}
                </Button>
              </div>
            </div>
          ) : (
            <>
              {/* oxlint-disable-next-line next/no-img-element -- Direct AMap staticmap image with user's local key. */}
              <img
                src={clientAmapFrame.imageUrl}
                alt={t('高德街道地图底图')}
                width={clientAmapFrame.width}
                height={clientAmapFrame.height}
                draggable={false}
                referrerPolicy="no-referrer"
                onError={() => setAmapImageFailed(true)}
              />
              <RouteSvgOverlay
                clipId={clipId}
                width={clientAmapFrame.width}
                height={clientAmapFrame.height}
                clipBottom={32}
                path={clientAmapFrame.path}
                start={clientAmapFrame.start}
                end={clientAmapFrame.end}
              />
            </>
          )
        ) : !osmFrame ? (
          <div className="trip-map-error">
            <p>{t('这段行程没有有效的定位记录')}</p>
          </div>
        ) : (
          <>
            <div className="trip-map-tiles" aria-hidden="true">
              {osmFrame.tiles.map((tile) =>
                failedTiles[tile.key] ? null : (
                  /* oxlint-disable-next-line next/no-img-element -- Open-source raster map tile. */
                  <img
                    key={tile.key}
                    src={tile.url}
                    alt=""
                    draggable={false}
                    loading="eager"
                    referrerPolicy="origin"
                    style={{
                      left: `${tile.leftPct}%`,
                      top: `${tile.topPct}%`,
                      width: `${tile.widthPct}%`,
                      height: `${tile.heightPct}%`,
                    }}
                    onError={() =>
                      setFailedTiles((prev) => ({ ...prev, [tile.key]: true }))
                    }
                  />
                ),
              )}
            </div>
            <RouteSvgOverlay
              clipId={clipId}
              width={osmFrame.width}
              height={osmFrame.height}
              clipBottom={0}
              path={osmFrame.path}
              start={osmFrame.start}
              end={osmFrame.end}
            />
            <span className="trip-map-attribution">{osmFrame.attribution}</span>
          </>
        )}
      </div>

      <div className="trip-map-locations">
        <Button
          variant="outline"
          disabled={busy}
          onClick={() => resetView('start')}
        >
          {' '}
          {t('查看起点')}{' '}
        </Button>
        <Button
          variant="outline"
          disabled={busy}
          onClick={() => resetView('end')}
        >
          {' '}
          {t('查看终点')}{' '}
        </Button>
        {fallbackToDefault && (usingTmateCloud || mapProvider === 'amap') && (
          <Button
            variant="outline"
            onClick={() => {
              setFallbackToDefault(false);
              setAmapImageFailed(false);
            }}
          >
            {' '}
            {t('切回高德')}{' '}
          </Button>
        )}
      </div>
    </section>
  );
}

export function RouteSvgOverlay({
  clipId,
  width,
  height,
  clipBottom,
  path,
  start,
  end,
}: {
  clipId: string;
  width: number;
  height: number;
  clipBottom: number;
  path: string;
  start: [number, number];
  end: [number, number];
}) {
  const { t } = useI18n();
  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      aria-label={t('实际行程轨迹，蓝色为起点，深色为终点')}
    >
      <defs>
        <clipPath id={clipId}>
          <rect x="0" y="0" width={width} height={height - clipBottom} />
        </clipPath>
      </defs>
      <g clipPath={`url(#${clipId})`}>
        <polyline
          points={path}
          fill="none"
          stroke="white"
          strokeWidth="7"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <polyline
          points={path}
          fill="none"
          stroke="#006fe6"
          strokeWidth="4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle
          cx={start[0]}
          cy={start[1]}
          r="7"
          fill="#006fe6"
          stroke="white"
          strokeWidth="3"
        />
        <circle
          cx={end[0]}
          cy={end[1]}
          r="7"
          fill="#172c42"
          stroke="white"
          strokeWidth="3"
        />
      </g>
    </svg>
  );
}

let mapSequence = 0;

function HarmonyTripMap({
  points,
  onAmap,
  needsKey,
}: {
  points: TrackPoint[];
  onAmap?: () => void;
  needsKey: boolean;
}) {
  const { language, t } = useI18n();
  const canvas = useRef<HTMLDivElement>(null);
  const id = useRef(0);
  const clipId = useId();
  const [failed, setFailed] = useState(false);
  const route = useMemo(() => harmonyRoute(points), [points]);
  const preview = useMemo(() => buildAmapGeometry(route), [route]);
  const title = huaweiMapName(language);
  useEffect(() => {
    const el = canvas.current;
    if (!el || !route.length || failed) return;
    if (!window.tmateHarmony) {
      const timer = window.setTimeout(() => setFailed(true), 0);
      return () => window.clearTimeout(timer);
    }
    const mapId = ++mapSequence;
    id.current = mapId;
    const fail = (e: Event) => {
      if ((e as CustomEvent<number>).detail === mapId) setFailed(true);
    };
    window.addEventListener('tmate:map-error', fail);
    harmonyNotify('mapOpen', { mapId, points: route });

    // CSS pixels in ArkWeb and ArkUI vp can differ. Track the sheet animation,
    // layout shifts and scroll without re-sending the route or resetting zoom.
    let frame = 0;
    let last = '';
    function layout() {
      if (!el) return;
      const r = el.getBoundingClientRect();
      const scale = window.devicePixelRatio;
      const rect =
        r.bottom > 0 && r.top < innerHeight && r.width && r.height
          ? {
              x: Math.round(r.left * scale),
              y: Math.round(r.top * scale),
              width: Math.round(r.width * scale),
              height: Math.round(r.height * scale),
            }
          : null;
      const key = JSON.stringify(rect);
      if (key !== last) {
        harmonyNotify('mapRect', { mapId, rect });
        last = key;
      }
    }
    function schedule() {
      if (!frame)
        frame = requestAnimationFrame(() => {
          frame = 0;
          layout();
        });
    }
    const observer = new ResizeObserver(schedule);
    observer.observe(el);
    const sheet = el.closest('.sheet-body');
    if (sheet) observer.observe(sheet);
    window.addEventListener('scroll', schedule, true);
    window.addEventListener('resize', schedule);
    window.addEventListener('transitionend', schedule, true);
    window.addEventListener('animationend', schedule, true);
    layout();
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', schedule, true);
      window.removeEventListener('resize', schedule);
      window.removeEventListener('transitionend', schedule, true);
      window.removeEventListener('animationend', schedule, true);
      window.removeEventListener('tmate:map-error', fail);
      harmonyNotify('mapClose', { mapId });
    };
  }, [route, failed]);
  const view = (command: string) =>
    harmonyNotify('mapView', { mapId: id.current, command });
  if (!preview) return null;
  return (
    <section className="trip-map" aria-label={title}>
      <div className="trip-map-toolbar">
        <h3 className="detail-module-title">
          {t('行程地图')} <span className="detail-module-badge">{title}</span>
        </h3>
        {!failed && (
          <div>
            <Button
              variant="outline"
              size="icon"
              aria-label={t('缩小地图')}
              onClick={() => view('minus')}
            >
              <Minus size={17} />
            </Button>
            <Button
              variant="outline"
              size="icon"
              aria-label={t('放大地图')}
              onClick={() => view('plus')}
            >
              <Plus size={17} />
            </Button>
            <Button
              variant="outline"
              size="icon"
              aria-label={t('显示完整行程')}
              onClick={() => view('route')}
            >
              <RotateCcw size={17} />
            </Button>
          </div>
        )}
      </div>
      <div className="trip-map-canvas" ref={canvas}>
        <RouteSvgOverlay
          clipId={clipId}
          width={preview.width}
          height={preview.height}
          clipBottom={0}
          path={preview.path}
          start={preview.start}
          end={preview.end}
        />
      </div>
      {needsKey && (
        <p className="field-help">
          {t('仅存本机 · 需高德「Web 服务」类型 Key')}
        </p>
      )}
      {failed && (
        <output className="field-help">{t('地图暂时加载失败，请重试')}</output>
      )}
      <div className="trip-map-locations">
        {failed ? (
          <Button variant="outline" onClick={() => setFailed(false)}>
            {t('重试')}
          </Button>
        ) : (
          <>
            <Button variant="outline" onClick={() => view('start')}>
              {t('查看起点')}
            </Button>
            <Button variant="outline" onClick={() => view('end')}>
              {t('查看终点')}
            </Button>
          </>
        )}
        {onAmap && (
          <Button variant="outline" onClick={onAmap}>
            {t('切回高德')}
          </Button>
        )}
      </div>
    </section>
  );
}
