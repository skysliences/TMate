'use client';
import { useI18n } from '@/lib/i18n';
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent,
} from 'react';
import {
  BarChart3,
  Battery,
  ChevronLeft,
  Home,
  Route,
  Settings2,
  Zap,
} from 'lucide-react';
import { TabsList, TabsTrigger } from '@/components/ui/tabs';
import { createTabGesture } from '@/lib/tab-gesture';

const items = [
  { id: 'overview', label: '概览', icon: Home },
  { id: 'drives', label: '行程', icon: Route },
  { id: 'charges', label: '充电', icon: Zap },
  { id: 'battery', label: '电池', icon: Battery },
  { id: 'stats', label: '统计', icon: BarChart3 },
];

export function GlassNavigation({
  value,
  onNavigate,
  disabled = false,
  orientation = 'horizontal',
  canGoBack = false,
  onBack,
}: {
  value: string;
  onNavigate: (value: string) => void;
  disabled?: boolean;
  orientation?: 'horizontal' | 'vertical';
  canGoBack?: boolean;
  onBack?: () => void;
}) {
  const { t } = useI18n();
  const index = Math.max(
    0,
    items.findIndex((item) => item.id === value),
  );
  const [moving, setMoving] = useState(false);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [direction, setDirection] = useState(1);
  const previous = useRef(value);
  const previousIndex = useRef(index);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const [gesture] = useState(createTabGesture);

  const settle = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setMoving(false), 460);
  }, []);

  useEffect(() => {
    if (previous.current === value) return;
    const nextIdx = items.findIndex((item) => item.id === value);
    if (nextIdx >= 0) {
      setDirection(nextIdx >= previousIndex.current ? 1 : -1);
      previousIndex.current = nextIdx;
    }
    previous.current = value;
    setMoving(value !== 'settings');
    settle();
  }, [value, settle]);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  function start(event: PointerEvent<HTMLDivElement>) {
    if (disabled) return;
    const bounds = event.currentTarget.getBoundingClientRect();
    gesture.start(event, {
      left: bounds.left + 6,
      width: bounds.width - 12,
      top: bounds.top + 6,
      height: bounds.height - 12,
      axis: orientation,
      count: items.length,
    });
  }

  function move(event: PointerEvent<HTMLDivElement>) {
    const update = gesture.move(event);
    if (!update) return;
    if (update.capture) event.currentTarget.setPointerCapture(event.pointerId);
    event.preventDefault();
    if (timer.current) clearTimeout(timer.current);
    if (dragIndex !== null && Math.abs(update.position - dragIndex) > 0.01) {
      setDirection(update.position >= dragIndex ? 1 : -1);
    }
    setDragIndex(update.position);
    setMoving(true);
  }

  function finish(
    event: PointerEvent<HTMLDivElement>,
    result: { index: number | null } | null,
  ) {
    if (!result) return;
    if (event.currentTarget.hasPointerCapture(event.pointerId))
      event.currentTarget.releasePointerCapture(event.pointerId);
    setDragIndex(null);
    if (result.index === null) {
      setMoving(false);
      return;
    }
    const destination = result.index;
    onNavigate(items[destination].id);
    if (event.pointerType !== 'touch')
      buttons.current[destination]?.focus({ preventScroll: true });
    settle();
  }

  const lensVisible = !disabled && (dragIndex !== null || value !== 'settings');
  const lensFlowing = moving || dragIndex !== null;

  return (
    <TabsList
      className="glass-nav"
      data-orientation={orientation}
      data-can-go-back={
        orientation === 'vertical' && canGoBack ? 'true' : 'false'
      }
      aria-orientation={orientation}
      aria-label={t('主要导航')}
    >
      {orientation === 'vertical' && canGoBack && onBack && (
        <button
          type="button"
          className="glass-nav-back"
          onClick={onBack}
          aria-label={t('返回主页面')}
          title={t('返回')}
        >
          <ChevronLeft strokeWidth={2.2} />
        </button>
      )}
      <div
        className="glass-nav-capsule"
        data-dragging={dragIndex !== null}
        data-flowing={lensFlowing}
        style={
          {
            '--active-index': dragIndex ?? index,
            '--lens-dir': direction,
          } as CSSProperties
        }
        onPointerDownCapture={start}
        onPointerMoveCapture={move}
        onPointerUpCapture={(event) => finish(event, gesture.end(event))}
        onPointerCancelCapture={(event) =>
          finish(event, gesture.end(event, true))
        }
        onLostPointerCapture={(event) =>
          finish(event, gesture.captureLost(event))
        }
        onPointerLeave={(event) => gesture.leave(event.pointerId)}
        onClickCapture={(event) => {
          if (gesture.consumeClick(event.detail)) {
            event.preventDefault();
            event.stopPropagation();
          }
        }}
      >
        <span
          className="glass-nav-trail"
          data-visible={lensVisible}
          data-moving={lensFlowing}
          aria-hidden="true"
        />
        <span
          className="glass-nav-lens"
          data-visible={
            !disabled && (dragIndex !== null || value !== 'settings')
          }
          data-moving={lensFlowing}
          aria-hidden="true"
        >
          <span className="glass-nav-lens-core" />
        </span>
        <span
          className="glass-nav-sheen"
          data-visible={lensVisible}
          data-moving={lensFlowing}
          aria-hidden="true"
        >
          <span className="glass-nav-sheen-core" />
        </span>
        {items.map((item, i) => (
          <TabsTrigger
            key={item.id}
            value={item.id}
            className="glass-nav-tab"
            aria-label={t(item.label)}
            title={t(item.label)}
            data-drag-over={dragIndex !== null && Math.round(dragIndex) === i}
            disabled={disabled}
            ref={(element) => {
              buttons.current[i] = element;
            }}
          >
            <item.icon strokeWidth={1.85} />
            <span>{t(item.label)}</span>
          </TabsTrigger>
        ))}
      </div>
      <TabsTrigger
        value="settings"
        className="glass-nav-utility"
        aria-label={t('设置')}
        title={t('设置')}
      >
        <Settings2 strokeWidth={1.85} />
      </TabsTrigger>
    </TabsList>
  );
}
