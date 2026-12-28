'use client';
import { useEffect, useId, useRef, useState } from 'react';
import { registerPlugin } from '@capacitor/core';
import { useI18n } from '@/lib/i18n';
import { vivo, vivoAmapTest } from '@/lib/distribution';
import { Minus, Plus, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { TrackPoint } from '@/lib/data';
import {
  buildAmapStaticFrame,
  buildAmapGeometry,
  panAmapCenter,
  isValidAmapKey,
  type GeoPoint,
  type AmapStaticFrame,
} from '@/lib/map-client';
import { RouteSvgOverlay } from './trip-map';

const nativeMap =
  vivo && !vivoAmapTest
    ? registerPlugin<{
        image(request: GeoPoint & { zoom: number }): Promise<{ image: string }>;
      }>('VivoMap')
    : null;

// Internal build only. Discard on process restart, never store in preferences.
let sessionKey = '';
const views = [
  ['藏南全览', 94.3, 28.3, 5],
  ['西段', 91.9, 27.5, 7],
  ['中段', 94.3, 28.3, 6],
  ['东段', 96.8, 28.4, 7],
] as const;

type Viewport = { center: GeoPoint; zoom: number; label: string };
type Focus = 'route' | 'start' | 'end';

export function VivoTripMap({ points }: { points: TrackPoint[] }) {
  const { t, language } = useI18n();
  const [key, setKey] = useState(sessionKey);
  const [invalid, setInvalid] = useState(false);
  const [focus, setFocus] = useState<Focus>('route');
  const [view, setView] = useState<Viewport | null>(null);
  const [attempt, setAttempt] = useState(0);
  function reset(next: Focus) {
    setFocus(next);
    setView(null);
    setAttempt((n) => n + 1);
  }
  if (!points.length) return null;
  if (vivoAmapTest && !key)
    return (
      <form
        className="connect-form"
        onSubmit={(event) => {
          event.preventDefault();
          const value = new FormData(event.currentTarget).get('webKey');
          const input = typeof value === 'string' ? value.trim() : '';
          if (!isValidAmapKey(input)) {
            setInvalid(true);
            return;
          }
          sessionKey = input;
          setKey(input);
          setInvalid(false);
        }}
      >
        <label htmlFor="test-web-key">高德地图 · 内部测试</label>
        <Input
          name="webKey"
          id="test-web-key"
          type="password"
          autoComplete="off"
          placeholder="粘贴高德 Web 服务 Key"
          required
        />
        {invalid && (
          <p className="error-message" role="alert">
            请检查 32 位 Web 服务 Key
          </p>
        )}
        <p className="field-help">
          仅本次运行有效。加载时向高德发送
          Key、地图中心坐标、缩放级别和图片尺寸。
        </p>
        <Button type="submit">加载高德地图</Button>
      </form>
    );

  const frame = vivoAmapTest
    ? buildAmapStaticFrame(points, key, focus, 0, view ?? undefined)
    : buildAmapGeometry(points, focus, 0, view ?? undefined);
  if (!frame) return null;
  const label =
    view?.label ?? { route: '全程', start: '起点', end: '终点' }[focus];
  const { center, zoom } = frame;
  const sample = vivoAmapTest && views.some(([name]) => name === label);
  return (
    <section className="trip-map" aria-label={t('高德行程地图')}>
      <div className="trip-map-toolbar">
        <strong>
          {t('高德地图')}
          {vivoAmapTest && ` · ${zoom} 级`}
        </strong>
        <div>
          <Button
            size="icon"
            variant="outline"
            aria-label={t('缩小地图')}
            disabled={zoom <= 3}
            onClick={() => setView({ center, zoom: zoom - 1, label })}
          >
            <Minus />
          </Button>
          <Button
            size="icon"
            variant="outline"
            aria-label={t('放大地图')}
            disabled={zoom >= 17}
            onClick={() => setView({ center, zoom: zoom + 1, label })}
          >
            <Plus />
          </Button>
          {vivoAmapTest && (
            <Button
              size="icon"
              variant="outline"
              aria-label={t('显示完整行程')}
              onClick={() => reset('route')}
            >
              <RotateCcw />
            </Button>
          )}
        </div>
      </div>
      <MapImage
        key={[label, center.longitude, center.latitude, zoom, attempt].join(
          ':',
        )}
        frame={frame}
        sample={sample}
        onPan={(next) => setView({ center: next, zoom, label })}
        retry={() => setAttempt((n) => n + 1)}
      />
      <div className="trip-map-locations">
        {(
          [
            ['route', '全程'],
            ['start', '起点'],
            ['end', '终点'],
          ] as const
        ).map(([id, text]) => (
          <Button
            key={id}
            variant={label === text ? 'default' : 'outline'}
            onClick={() => reset(id)}
          >
            {vivoAmapTest || language === 'zh-CN'
              ? text
              : t(
                  id === 'route'
                    ? '显示完整行程'
                    : id === 'start'
                      ? '查看起点'
                      : '查看终点',
                )}
          </Button>
        ))}
      </div>
      {vivoAmapTest && (
        <>
          <div className="grid grid-cols-4 gap-1">
            {views.map(([name, longitude, latitude, level]) => (
              <Button
                key={name}
                className="min-h-11 px-1 text-xs"
                variant={label === name ? 'default' : 'outline'}
                onClick={() =>
                  setView({
                    center: { longitude, latitude },
                    zoom: level,
                    label: name,
                  })
                }
              >
                {name}
              </Button>
            ))}
          </div>
          <div className="flex items-center justify-between mt-2">
            <small>
              {sample ? '边界测试 · 无轨迹叠加' : '行程轨迹'} · 可拖动平移
            </small>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                sessionKey = '';
                setKey('');
                reset('route');
              }}
            >
              清除 Key
            </Button>
          </div>
        </>
      )}
    </section>
  );
}

function MapImage({
  frame,
  sample,
  onPan,
  retry,
}: {
  frame: Omit<AmapStaticFrame, 'imageUrl'> & { imageUrl?: string };
  sample: boolean;
  onPan: (next: GeoPoint) => void;
  retry: () => void;
}) {
  const { t } = useI18n();
  const clipId = useId();
  const [image, setImage] = useState(frame.imageUrl);
  const { latitude, longitude } = frame.center;
  const { zoom } = frame;
  const [state, setState] = useState<'pending' | 'ready' | 'failed'>('pending');
  const drag = useRef<{ x: number; y: number; id: number } | null>(null);
  useEffect(() => {
    if (state !== 'pending') return;
    let active = true;
    if (nativeMap) {
      void nativeMap.image({ latitude, longitude, zoom }).then(
        (result) => {
          if (active) setImage(result.image);
        },
        () => {
          if (active) setState('failed');
        },
      );
    }
    const timer = window.setTimeout(() => setState('failed'), 15000);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [state, latitude, longitude, zoom]);
  return (
    <div
      className={'trip-map-canvas' + (state === 'ready' ? ' is-pannable' : '')}
      style={{ borderRadius: 0, border: 0 }}
      aria-busy={state === 'pending'}
      onPointerDown={(e) => {
        if (state !== 'ready' || !e.isPrimary || e.button !== 0) return;
        drag.current = { x: e.clientX, y: e.clientY, id: e.pointerId };
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerCancel={() => {
        drag.current = null;
      }}
      onPointerUp={(e) => {
        const start = drag.current;
        if (!start || start.id !== e.pointerId) return;
        drag.current = null;
        const rect = e.currentTarget.getBoundingClientRect();
        const dx = e.clientX - start.x,
          dy = e.clientY - start.y;
        if (Math.hypot(dx, dy) < 6 || !rect.width || !rect.height) return;
        onPan(
          panAmapCenter(
            frame.center,
            frame.zoom,
            (dx * frame.width) / rect.width,
            (dy * frame.height) / rect.height,
          ),
        );
      }}
    >
      {state === 'failed' ? (
        <div className="trip-map-error" role="alert">
          <p>{t('地图暂时加载失败，请重试')}</p>
          <Button variant="outline" onClick={retry}>
            {t('重试高德')}
          </Button>
        </div>
      ) : (
        <>
          {state === 'pending' && (
            <div className="trip-map-error">{t('高德地图')}…</div>
          )}
          {image && (
            /* oxlint-disable-next-line next/no-img-element -- Render the unmodified provider image and its attribution. */
            <img
              alt={t('高德街道地图底图')}
              draggable={false}
              referrerPolicy="no-referrer"
              src={image}
              width={frame.width}
              height={frame.height}
              style={{ visibility: state === 'ready' ? 'visible' : 'hidden' }}
              onLoad={(event) =>
                setState(
                  event.currentTarget.naturalWidth === frame.width &&
                    event.currentTarget.naturalHeight === frame.height
                    ? 'ready'
                    : 'failed',
                )
              }
              onError={() => setState('failed')}
            />
          )}
          {state === 'ready' && !sample && (
            <RouteSvgOverlay
              clipId={clipId}
              width={frame.width}
              height={frame.height}
              clipBottom={36}
              path={frame.path}
              start={frame.start}
              end={frame.end}
            />
          )}
        </>
      )}
    </div>
  );
}
